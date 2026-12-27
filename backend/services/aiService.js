/**
 * AI Service
 * Communicates with OpenAI or any OpenAI-compatible LLM endpoint
 * to extract structured ATS analysis and provide conversational follow-up answers.
 */
const axios = require('axios');
const atsEngine = require('./atsEngine');
const { ai: aiConfig } = require('../config/atsConfig');

class AiService {
  constructor() {
    this.apiKey = process.env.AI_API_KEY;
    this.baseUrl = (process.env.AI_BASE_URL || aiConfig.defaultBaseUrl).replace(/\/+$/, '');
    this.model = process.env.AI_MODEL || aiConfig.defaultModel;
  }

  /**
   * Re-read environment variables in case they were updated
   */
  _refreshConfig() {
    this.apiKey = process.env.AI_API_KEY;
    this.baseUrl = (process.env.AI_BASE_URL || aiConfig.defaultBaseUrl).replace(/\/+$/, '');
    this.model = process.env.AI_MODEL || aiConfig.defaultModel;
  }

  /**
   * Analyze a resume against a Job Description
   * @param {string} jdText 
   * @param {string} resumeText 
   * @param {string} fileName 
   * @returns {Promise<Object>} complete ATS analysis JSON
   */
  async analyzeResume(jdText, resumeText, fileName = 'resume.pdf') {
    this._refreshConfig();

    if (!this.apiKey || this.apiKey === 'your_openai_or_compatible_api_key_here') {
      throw new Error('AI_API_KEY is not configured in .env file.');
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
      
      // Calculate deterministic weighted score
      return atsEngine.calculateScore(parsedJson, fileName);
    } catch (err) {
      if (err.response && err.response.data) {
        const errDetails = typeof err.response.data === 'object' ? JSON.stringify(err.response.data) : err.response.data;
        throw new Error(`AI API Error: ${err.response.status} - ${errDetails}`);
      }
      throw new Error(`Failed to generate ATS analysis: ${err.message}`);
    }
  }

  /**
   * Handle contextual follow-up questions from the user
   * @param {Object} session 
   * @param {string} userQuery 
   * @returns {Promise<string>} AI conversational response
   */
  async handleFollowUp(session, userQuery) {
    this._refreshConfig();

    if (!this.apiKey || this.apiKey === 'your_openai_or_compatible_api_key_here') {
      throw new Error('AI_API_KEY is not configured in .env file.');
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

    const systemPrompt = `You are an interactive ATS career coach and recruiter assistant on Telegram.
You have access to the user's Job Description, their uploaded resume(s), and their detailed ATS analysis results.

Context:
--- JOB DESCRIPTION ---
${jdSummary}

--- RESUMES & ANALYSES ---
${resumesSummary}

Detailed ATS Data:
${detailedAnalyses.slice(0, 3500)}

Guidelines:
1. Answer the user's follow-up questions accurately and helpfully using the context.
2. If the user asks "What skills am I missing?", detail the missing skills and explain why they matter for the role.
3. If the user asks "How can I improve my score?", provide tailored resume rewriting advice and metric formatting.
4. If the user asks "Suggest courses", suggest reputable courses (Coursera, Udemy, edX, certifications) matching missing skills.
5. If the user asks "What jobs can I apply for?", list realistic roles matching their current strengths.
6. If the user asks "Compare my resumes", provide a side-by-side comparison of scores, strengths, and fit.
7. Format your response cleanly for Telegram using emojis, bullet points, and bold text. Avoid giant walls of text.`;

    // Build message list with recent conversation history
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

      const reply = response.data.choices[0].message.content;
      return reply;
    } catch (err) {
      if (err.response && err.response.data) {
        const errDetails = typeof err.response.data === 'object' ? JSON.stringify(err.response.data) : err.response.data;
        throw new Error(`AI API Error: ${err.response.status} - ${errDetails}`);
      }
      throw new Error(`AI follow-up failed: ${err.message}`);
    }
  }

  /**
   * Safely extract and parse JSON from model responses
   */
  _cleanAndParseJson(rawText) {
    if (!rawText) throw new Error('Empty response from AI model.');

    let cleaned = rawText.trim();

    // Strip markdown code fences if present (e.g. ```json ... ```)
    cleaned = cleaned.replace(/^```json\s*/i, '');
    cleaned = cleaned.replace(/^```\s*/i, '');
    cleaned = cleaned.replace(/\s*```$/, '');

    try {
      return JSON.parse(cleaned);
    } catch (e) {
      // Attempt to extract the first { ... } block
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
