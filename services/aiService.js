/**
 * AI Service
 * Communicates with Groq / OpenAI compatible LLM endpoint to extract structured ATS analysis
 * and provide clean, professional conversational follow-up answers without broken characters or Markdown tables.
 */
const axios = require('axios');
const atsEngine = require('./atsEngine');
const { ai: aiConfig } = require('../config/atsConfig');

class AiService {
  constructor() {
    this._refreshConfig();
  }

  _refreshConfig() {
    this.apiKey = (process.env.AI_API_KEY || '').trim();
    this.baseUrl = (process.env.AI_BASE_URL || aiConfig.defaultBaseUrl).trim().replace(/\/+$/, '');
    this.model = (process.env.AI_MODEL || aiConfig.defaultModel).trim();
  }

  maskSecrets(text) {
    if (!text) return '';
    let sanitized = String(text);
    if (this.apiKey && this.apiKey.length > 4) {
      sanitized = sanitized.split(this.apiKey).join('[REDACTED_API_KEY]');
    }
    sanitized = sanitized
      .replace(/gsk_[a-zA-Z0-9_-]{10,}/g, 'gsk_***[REDACTED]***')
      .replace(/sk-[a-zA-Z0-9_-]{10,}/g, 'sk-***[REDACTED]***')
      .replace(/Bearer\s+[a-zA-Z0-9_\-\.]+/gi, 'Bearer [REDACTED]');
    return sanitized;
  }

  _formatApiError(err) {
    if (err.response) {
      const status = err.response.status;
      const data = err.response.data;
      
      let errMsg = '';
      if (typeof data === 'object' && data !== null) {
        if (data.error && data.error.message) {
          errMsg = data.error.message;
        } else if (data.message) {
          errMsg = data.message;
        } else {
          errMsg = JSON.stringify(data);
        }
      } else {
        errMsg = String(data);
      }

      errMsg = this.maskSecrets(errMsg);

      if (status === 401) {
        return new Error('AI API Authentication Failed (401 Unauthorized): Invalid API Key. Please verify your AI_API_KEY in .env.\nDetails: ' + errMsg);
      } else if (status === 429) {
        return new Error('AI API Rate Limit Reached (429): Rate limit exceeded or quota exhausted.\nDetails: ' + errMsg);
      } else if (status === 404) {
        return new Error('AI API Endpoint/Model Not Found (404): Please check AI_BASE_URL (' + this.baseUrl + ') and AI_MODEL (' + this.model + ').\nDetails: ' + errMsg);
      }

      return new Error('AI API Error (' + status + '): ' + errMsg);
    }

    if (err.code === 'ECONNABORTED' || (err.message && err.message.includes('timeout'))) {
      return new Error('AI API Request Timed Out after ' + (aiConfig.timeoutMs / 1000) + 's. Please retry shortly.');
    }

    return new Error(this.maskSecrets(err.message || 'Unknown error occurred while contacting AI service.'));
  }

  async analyzeResume(jdText, resumeText, fileName = 'resume.pdf') {
    this._refreshConfig();

    if (!this.apiKey || this.apiKey === 'your_openai_or_compatible_api_key_here' || this.apiKey === 'your_groq_or_openai_api_key_here') {
      throw new Error('AI_API_KEY is not configured or is using placeholder in .env file.');
    }

    const systemPrompt = `You are an expert AI Applicant Tracking System (ATS) and Technical Recruiter.
Analyze the provided Resume strictly against the provided Job Description (JD).
Your evaluation must be objective, analytical, and structured.

Provide individual percentage match scores (0 to 100) for:
- skillsMatch: Percentage of required technical and soft skills present in the resume.
- keywordMatch: Relevance and presence of industry/domain keywords from the JD.
- experienceMatch: Fit of years of experience, relevant roles, and scope of responsibilities.
- educationMatch: Fit of required degrees, certifications, or educational background.

Identify:
- candidateName: Extracted name of the candidate.
- matchedSkills: List of key skills from JD found in the resume.
- missingSkills: List of important skills in JD missing from the resume.
- matchedKeywords: Domain keywords, tools, or concepts matched.
- missingKeywords: Critical keywords from JD absent in the resume.
- strengths: 2-4 strong points of the resume for this position.
- weaknesses: 2-4 key gaps or areas of mismatch.
- suggestions: 2-4 actionable bullet points to optimize the resume for this JD.
- courseCorrections: 2-3 specific courses, certifications, or learning paths to bridge skill gaps.
- jobSuggestions: 2-4 alternative or adjacent job titles this candidate qualifies for.

OUTPUT REQUIREMENT:
You MUST return ONLY a valid, parseable JSON object matching this exact schema:
{
  "candidateName": "string",
  "fileName": "${fileName}",
  "skillsMatch": number,
  "experienceMatch": number,
  "keywordMatch": number,
  "educationMatch": number,
  "matchedSkills": ["string"],
  "missingSkills": ["string"],
  "matchedKeywords": ["string"],
  "missingKeywords": ["string"],
  "strengths": ["string"],
  "weaknesses": ["string"],
  "suggestions": ["string"],
  "courseCorrections": ["string"],
  "jobSuggestions": ["string"]
}`;

    const userPrompt = `--- JOB DESCRIPTION ---
${jdText.slice(0, 4000)}

--- RESUME TEXT (File: ${fileName}) ---
${resumeText.slice(0, 6000)}

Perform the ATS match evaluation and return the JSON object.`;

    try {
      const response = await axios.post(
        `${this.baseUrl}/chat/completions`,
        {
          model: this.model,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt }
          ],
          temperature: 0.2
        },
        {
          headers: {
            'Authorization': `Bearer ${this.apiKey}`,
            'Content-Type': 'application/json'
          },
          timeout: aiConfig.timeoutMs
        }
      );

      const content = response.data.choices[0].message.content;
      const parsedJson = this._cleanAndParseJson(content);
      return atsEngine.calculateScore(parsedJson, fileName);
    } catch (err) {
      throw this._formatApiError(err);
    }
  }

  async handleFollowUp(session, userQuery) {
    this._refreshConfig();

    if (!this.apiKey || this.apiKey === 'your_openai_or_compatible_api_key_here' || this.apiKey === 'your_groq_or_openai_api_key_here') {
      throw new Error('AI_API_KEY is not configured or is using placeholder in .env file.');
    }

    const jdSummary = session.jobDescription
      ? session.jobDescription.slice(0, 2000)
      : 'No Job Description provided.';

    const resumesSummary = session.resumes.map((r, i) => {
      const analysis = session.analyses[i];
      const scoreInfo = analysis
        ? `Overall Score: ${analysis.overallScore}%, Skills: ${analysis.skillsMatch}%, Missing Skills: ${(analysis.missingSkills || []).join(', ')}`
        : 'Analysis pending';
      return `Resume #${i + 1} (${r.fileName}): Candidate: ${analysis ? analysis.candidateName : 'Unknown'}. ${scoreInfo}`;
    }).join('\n');

    const detailedAnalyses = JSON.stringify(session.analyses, null, 2);

    const systemPrompt = `You are a professional AI ATS career assistant on Telegram.
You have access to the user's Job Description, their uploaded resume(s), and their detailed ATS analysis results.

Context:
--- JOB DESCRIPTION ---
${jdSummary}

--- RESUMES & ANALYSES ---
${resumesSummary}

Detailed ATS Data:
${detailedAnalyses.slice(0, 3500)}

Formatting Rules:
1. Use clean, professional plain text with uppercase section headers and bullet points (* or 1, 2, 3).
2. Do NOT use Markdown tables, \\|, <br>, decorative Unicode emojis, or complex markdown formatting.
3. Keep answers concise, clear, and structured with blank lines between sections.
4. If recommending courses, prioritize free or free-to-audit platforms (Coursera, edX, Udemy). Never invent fake URLs.
5. If suggesting jobs, explain why based on extracted resume skills.`;

    const messages = [
      { role: 'system', content: systemPrompt }
    ];

    if (session.conversationHistory && session.conversationHistory.length > 0) {
      for (const msg of session.conversationHistory.slice(-8)) {
        messages.push({ role: msg.role, content: msg.content });
      }
    }

    messages.push({ role: 'user', content: userQuery });

    try {
      const response = await axios.post(
        `${this.baseUrl}/chat/completions`,
        {
          model: this.model,
          messages,
          temperature: 0.4
        },
        {
          headers: {
            'Authorization': `Bearer ${this.apiKey}`,
            'Content-Type': 'application/json'
          },
          timeout: aiConfig.timeoutMs
        }
      );

      return response.data.choices[0].message.content;
    } catch (err) {
      throw this._formatApiError(err);
    }
  }

  _cleanAndParseJson(rawText) {
    if (!rawText) throw new Error('Empty response from AI model.');

    let cleaned = rawText.trim();
    cleaned = cleaned.replace(/^```json\s*/i, '');
    cleaned = cleaned.replace(/^```\s*/i, '');
    cleaned = cleaned.replace(/\s*```$/, '');

    try {
      return JSON.parse(cleaned);
    } catch (e) {
      const match = cleaned.match(/\{[\s\S]*\}/);
      if (match) {
        try {
          return JSON.parse(match[0]);
        } catch (innerErr) {
          throw new Error('Malformed JSON received from AI model: ' + innerErr.message);
        }
      }
      throw new Error('Could not parse valid JSON from AI model response.');
    }
  }
}

module.exports = new AiService();
