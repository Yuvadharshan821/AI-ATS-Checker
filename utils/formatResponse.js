/**
 * Global Response Formatter
 * Attractive, consolidated Telegram ATS reports.
 */

const { weights } = require('../config/atsConfig');

class FormatResponse {

  getScore(value) {
    return typeof value === 'number' && Number.isFinite(value)
      ? Math.max(0, Math.min(100, value))
      : 0;
  }

  getProgressBar(value) {
    const score = this.getScore(value);
    const total = 10;
    const filled = Math.round((score / 100) * total);

    return '█'.repeat(filled) +
      '░'.repeat(total - filled);
  }

  getScoreStatus(value) {
    const score = this.getScore(value);

    if (score >= 90) return '🟢 Excellent Match';
    if (score >= 75) return '🟢 Strong Match';
    if (score >= 60) return '🟡 Good Match';
    if (score >= 40) return '🟠 Needs Improvement';

    return '🔴 Low Match';
  }

  formatScoreLine(label, value) {
    const score = this.getScore(value);

    return [
      `${label}: ${score}%`,
      this.getProgressBar(score)
    ].join('\n');
  }

  getList(items, fallback = 'None detected') {
    if (!Array.isArray(items) || items.length === 0) {
      return `• ${fallback}`;
    }

    return items
      .map(item => `• ${String(item).trim()}`)
      .join('\n');
  }

  getRecommendations(analysis) {
    const suggestions = analysis.suggestions;

    if (Array.isArray(suggestions) && suggestions.length > 0) {
      return suggestions
        .map((item, index) => `${index + 1}. ${item}`)
        .join('\n');
    }

    return [
      '1. Add missing skills where genuinely applicable.',
      '2. Include measurable achievements.',
      '3. Use relevant job description keywords naturally.'
    ].join('\n');
  }

  /**
   * Keep a report within Telegram's message limit.
   * Long reports may be shortened.
   */
  fitTelegramMessage(text, maxLength = 3800) {
    if (text.length <= maxLength) {
      return text;
    }

    const suffix = [
      '',
      '',
      'ℹ️ Report shortened to fit Telegram.',
      'Ask a follow-up question for more details.'
    ].join('\n');

    const limit = maxLength - suffix.length;
    const cut = text.lastIndexOf('\n', limit);

    return text.slice(0, cut > 0 ? cut : limit) + suffix;
  }

  /**
   * Main ATS dashboard
   */
  formatATSResult(
    analysis,
    resumeIndex = 1,
    totalResumes = 1
  ) {
    const sections = this.splitIntoLogicalSections(
      analysis,
      resumeIndex,
      totalResumes
    );

    const report = [
      ...sections,
      this.getFollowUpHints()
    ].join('\n\n');

    return this.fitTelegramMessage(report);
  }

  /**
   * Build visual report sections
   */
  splitIntoLogicalSections(
    analysis,
    resumeIndex = 1,
    totalResumes = 1
  ) {
    const candidateName =
      analysis.candidateName || 'Candidate';

    const fileName =
      analysis.fileName || 'Unknown Resume';

    const score = this.getScore(analysis.overallScore);

    const divider = '━━━━━━━━━━━━━━━━━━━━';

    const title = totalResumes > 1
      ? `🎯 ATS ANALYSIS (${resumeIndex}/${totalResumes})`
      : '🎯 ATS ANALYSIS REPORT';

    const msg1 = [
      divider,
      title,
      divider,
      '',
      `👤 Candidate: ${candidateName}`,
      `📄 Resume: ${fileName}`,
      '',
      divider,
      '🏆 OVERALL ATS SCORE',
      divider,
      '',
      `${score} / 100`,
      this.getProgressBar(score),
      this.getScoreStatus(score),
      '',
      divider,
      '📊 SCORE BREAKDOWN',
      divider,
      '',
      this.formatScoreLine(
        '🛠 Skills Match',
        analysis.skillsMatch
      ),
      '',
      this.formatScoreLine(
        '🔑 Keyword Match',
        analysis.keywordMatch
      ),
      '',
      this.formatScoreLine(
        '💼 Experience Match',
        analysis.experienceMatch
      ),
      '',
      this.formatScoreLine(
        '🎓 Education Match',
        analysis.educationMatch
      )
    ].join('\n');

    const msg2 = [
      divider,
      '✅ MATCHED SKILLS',
      divider,
      this.getList(analysis.matchedSkills),
      '',
      divider,
      '❌ MISSING SKILLS',
      divider,
      this.getList(
        analysis.missingSkills,
        'No missing skills identified'
      )
    ].join('\n');

    const msg3 = [
      divider,
      '💪 STRENGTHS',
      divider,
      this.getList(analysis.strengths, 'None identified'),
      '',
      divider,
      '⚠️ AREAS TO IMPROVE',
      divider,
      this.getList(analysis.weaknesses, 'None identified'),
      '',
      divider,
      '🚀 RECOMMENDATIONS',
      divider,
      this.getRecommendations(analysis)
    ].join('\n');

    return [msg1, msg2, msg3];
  }

  /**
   * Compare multiple resumes
   */
  formatComparison(analyses, jobDescription = '') {
    if (!Array.isArray(analyses) || analyses.length === 0) {
      return 'No resumes have been analyzed yet.';
    }

    if (analyses.length === 1) {
      return this.formatATSResult(analyses[0]);
    }

    const jdTitle = (jobDescription || '')
      .split('\n')[0]
      .replace(/^[#-*\s]+/, '')
      .trim() || 'Job Position';

    const sorted = [...analyses].sort(
      (a, b) =>
        this.getScore(b.overallScore) -
        this.getScore(a.overallScore)
    );

    const divider = '━━━━━━━━━━━━━━━━━━━━';

    const lines = [
      divider,
      '🏆 RESUME COMPARISON',
      divider,
      '',
      `💼 Job: ${jdTitle}`,
      `👥 Candidates: ${analyses.length}`,
      '',
      divider,
      '📊 CANDIDATE RANKING',
      divider,
      ''
    ];

    sorted.forEach((candidate, index) => {
      const score = this.getScore(candidate.overallScore);

      const medal = ['🥇', '🥈', '🥉'][index] ||
        `#${index + 1}`;

      lines.push(
        `${medal} ${candidate.candidateName || 'Candidate'}`,
        `Score: ${score}/100`,
        this.getProgressBar(score),
        this.getScoreStatus(score),
        `📄 ${candidate.fileName || 'Unknown'}`,
        ''
      );
    });

    lines.push(
      divider,
      '📋 CANDIDATE DETAILS',
      divider,
      ''
    );

    sorted.forEach((candidate, index) => {
      lines.push(
        `${index + 1}. ${candidate.candidateName || 'Candidate'}`,
        '',
        this.formatScoreLine('🛠 Skills', candidate.skillsMatch),
        this.formatScoreLine('🔑 Keywords', candidate.keywordMatch),
        this.formatScoreLine('💼 Experience', candidate.experienceMatch),
        this.formatScoreLine('🎓 Education', candidate.educationMatch)
      );

      const matched = Array.isArray(candidate.matchedSkills)
        ? candidate.matchedSkills.slice(0, 5).join(', ')
        : '';

      const missing = Array.isArray(candidate.missingSkills)
        ? candidate.missingSkills.slice(0, 4).join(', ')
        : '';

      lines.push(
        `✅ Matched: ${matched || 'None detected'}`,
        `❌ Missing: ${missing || 'None identified'}`,
        '',
        divider,
        ''
      );
    });

    lines.push(
      'ℹ️ Ranking is based on ATS match scores, not a final hiring decision.'
    );

    return lines.join('\n').trim();
  }

  /**
   * Missing skills
   */
  formatMissingSkills(analysis) {
    if (!analysis) {
      return 'No analysis available. Upload a resume first.';
    }

    const missing = Array.isArray(analysis.missingSkills)
      ? analysis.missingSkills
      : [];

    if (missing.length === 0) {
      return [
        '❌ MISSING SKILLS',
        '',
        'No missing skills were identified in the analysis.',
        'This does not guarantee that every requirement is met.'
      ].join('\n');
    }

    return [
      '❌ MISSING SKILLS',
      '━━━━━━━━━━━━━━━━━━━━',
      '',
      ...missing.map((skill, index) =>
        `${index + 1}. ${skill}`
      ),
      '',
      '🎯 Suggested next step:',
      `Review ${missing.slice(0, 2).join(' and ')} first.`,
      '',
      'Only add skills to your resume if you genuinely possess them.'
    ].join('\n');
  }

  /**
   * Improvement recommendations
   */
  formatHowToImprove(analysis) {
    if (!analysis) {
      return 'No analysis available. Upload a resume first.';
    }

    return [
      '🚀 HOW TO IMPROVE YOUR ATS SCORE',
      '━━━━━━━━━━━━━━━━━━━━',
      '',
      `Current Score: ${this.getScore(analysis.overallScore)} / 100`,
      this.getProgressBar(analysis.overallScore),
      '',
      '📊 SCORE BREAKDOWN',
      '',
      this.formatScoreLine('🛠 Skills', analysis.skillsMatch),
      this.formatScoreLine('🔑 Keywords', analysis.keywordMatch),
      this.formatScoreLine('💼 Experience', analysis.experienceMatch),
      this.formatScoreLine('🎓 Education', analysis.educationMatch),
      '',
      '🚀 RECOMMENDATIONS',
      this.getRecommendations(analysis),
      '',
      '💡 GENERAL TIPS',
      '1. Use relevant JD terminology naturally.',
      '2. Include measurable project achievements.',
      '3. Keep your resume formatting simple.',
      '4. Avoid adding skills you do not possess.'
    ].join('\n');
  }

  /**
   * Course search recommendations
   */
  getStructuredCourseList(skill = 'Technical Skills') {
    const cleanSkill = String(skill)
      .replace(/^[*\s\d.-]+/, '')
      .trim() || 'Technical Skills';

    const query = encodeURIComponent(cleanSkill);

    return [
      {
        title: `${cleanSkill} Courses`,
        platform: 'Coursera',
        link: `https://www.coursera.org/search?query=${query}`,
        cost: 'Varies by course'
      },
      {
        title: `${cleanSkill} Courses`,
        platform: 'edX',
        link: `https://www.edx.org/search?q=${query}`,
        cost: 'Varies by course'
      },
      {
        title: `${cleanSkill} Courses`,
        platform: 'Class Central',
        link: `https://www.classcentral.com/search?q=${query}`,
        cost: 'Free and paid options'
      }
    ];
  }

  formatCourseRecommendations(analysis) {
    const missing = analysis &&
      Array.isArray(analysis.missingSkills)
      ? analysis.missingSkills
      : [];

    const targetSkill = missing[0] || 'Technical Skills';

    const courses = this.getStructuredCourseList(targetSkill);

    const lines = [
      '📚 COURSE RECOMMENDATIONS',
      '━━━━━━━━━━━━━━━━━━━━',
      '',
      `🎯 Target Skill: ${targetSkill}`,
      ''
    ];

    courses.forEach((course, index) => {
      lines.push(
        `${index + 1}. ${course.title}`,
        `🌐 Platform: ${course.platform}`,
        `💰 Cost: ${course.cost}`,
        `🔗 ${course.link}`,
        ''
      );
    });

    lines.push(
      'ℹ️ These are course search links. Check availability, pricing and certificate fees before enrolling.',
      '',
      'Prioritize free learning resources.'
    );

    return lines.join('\n').trim();
  }

  /**
   * Job role suggestions
   */
  formatJobSuggestions(analysis) {
    const jobs = analysis &&
      Array.isArray(analysis.jobSuggestions)
      ? analysis.jobSuggestions
      : [];

    if (jobs.length === 0) {
      return [
        '💼 JOB ROLE SUGGESTIONS',
        '',
        'No specific job roles were identified in this analysis.'
      ].join('\n');
    }

    const lines = [
      '💼 JOB ROLE SUGGESTIONS',
      '━━━━━━━━━━━━━━━━━━━━',
      ''
    ];

    jobs.forEach((job, index) => {
      lines.push(`${index + 1}. ${job}`);
    });

    lines.push(
      '',
      'These roles are suggestions based on the resume analysis.'
    );

    return lines.join('\n');
  }

  /**
   * Dynamic score explanation
   */
  formatScoreExplanation(analysis) {
    if (!analysis) {
      return 'No analysis available to explain.';
    }

    return [
      '🔍 WHY DID YOU GET THIS SCORE?',
      '━━━━━━━━━━━━━━━━━━━━',
      '',
      `🏆 Overall ATS Score: ${this.getScore(analysis.overallScore)} / 100`,
      this.getProgressBar(analysis.overallScore),
      this.getScoreStatus(analysis.overallScore),
      '',
      'The score uses four weighted components:',
      '',
      `1. Skills Match (${Math.round(weights.skillsMatch * 100)}% weight)`,
      this.formatScoreLine('Match', analysis.skillsMatch),
      '',
      `2. Keyword Match (${Math.round(weights.keywordMatch * 100)}% weight)`,
      this.formatScoreLine('Match', analysis.keywordMatch),
      '',
      `3. Experience Match (${Math.round(weights.experienceMatch * 100)}% weight)`,
      this.formatScoreLine('Match', analysis.experienceMatch),
      '',
      `4. Education Match (${Math.round(weights.educationMatch * 100)}% weight)`,
      this.formatScoreLine('Match', analysis.educationMatch),
      '',
      'The overall score is a weighted estimate of resume alignment with the job description.'
    ].join('\n');
  }

  /**
   * Welcome message
   */
  formatWelcome() {
    return [
      '🤖 WELCOME TO AI ATS',
      '━━━━━━━━━━━━━━━━━━━━',
      '',
      '🎯 I evaluate resumes against job descriptions.',
      '',
      '✨ FEATURES',
      '• ATS match scoring',
      '• Visual score breakdown',
      '• Matched and missing skills',
      '• Strengths and weaknesses',
      '• Improvement recommendations',
      '• Multiple resume comparison',
      '• AI-powered follow-up questions',
      '',
      '📌 STEP 1',
      'Send the Job Description as text or upload a supported document.',
      '',
      '📂 Supported formats:',
      'PDF, DOCX, TXT, MD, TEXT.',
      '',
      'Type /help to view all commands.'
    ].join('\n');
  }

  /**
   * Reset confirmation
   */
  formatReset() {
    return [
      '🔄 SESSION RESET',
      '━━━━━━━━━━━━━━━━━━━━',
      '',
      'Previous job descriptions, resumes and analyses have been cleared.',
      '',
      '📌 STEP 1',
      'Send a new Job Description to begin.'
    ].join('\n');
  }

  /**
   * Job description received
   */
  formatJdReceived() {
    return [
      '✅ JOB DESCRIPTION SAVED',
      '━━━━━━━━━━━━━━━━━━━━',
      '',
      '📌 STEP 2',
      'Upload one or more resumes.',
      '',
      '📂 Supported formats:',
      'PDF, DOCX, TXT, MD, TEXT.',
      '',
      '👥 You can upload multiple resumes for comparison.'
    ].join('\n');
  }

  /**
   * Job description received from file
   */
  formatJdReceivedFromFile(fileName) {
    return [
      '✅ JOB DESCRIPTION SAVED FROM FILE',
      '━━━━━━━━━━━━━━━━━━━━',
      '',
      `📄 File: ${fileName}`,
      '',
      '📌 STEP 2',
      'Upload one or more candidate resumes.',
      '',
      '📂 Supported formats:',
      'PDF, DOCX, TXT, MD, TEXT.'
    ].join('\n');
  }

  /**
   * Help message
   */
  formatHelp() {
    return [
      '📖 COMMANDS AND GUIDE',
      '━━━━━━━━━━━━━━━━━━━━',
      '',
      '🤖 COMMANDS',
      '',
      '/start - Start a new ATS session',
      '/reset - Clear the current session',
      '/results - View results or comparison',
      '/help - View this guide',
      '',
      '📌 HOW TO USE',
      '',
      '1. Send the Job Description.',
      '2. Upload one or more resumes.',
      '3. Review the ATS analysis.',
      '4. Ask follow-up questions.',
      '',
      '💬 FOLLOW-UP QUESTIONS',
      '',
      '• What skills am I missing?',
      '• How can I improve my ATS score?',
      '• Suggest courses',
      '• What jobs can I apply for?',
      '• Why did I get this score?',
      '• Compare my resumes'
    ].join('\n');
  }

  /**
   * Follow-up hints
   */
  getFollowUpHints() {
    return [
      '━━━━━━━━━━━━━━━━━━━━',
      '💬 ASK A FOLLOW-UP',
      '━━━━━━━━━━━━━━━━━━━━',
      '',
      '🔹 What skills am I missing?',
      '🔹 How can I improve my ATS score?',
      '🔹 Suggest courses',
      '🔹 What jobs can I apply for?',
      '🔹 Why did I get this score?',
      '',
      '📎 Upload another resume to compare.',
      '📊 Use /results to view the report again.'
    ].join('\n');
  }

  /**
   * Error response
   */
  formatError(title, error) {
    const message = error && error.message
      ? error.message
      : String(error || 'An error occurred.');

    return [
      `❌ ERROR: ${title}`,
      '',
      `Details: ${message}`,
      '',
      'Please verify your input and try again.',
      'Use /reset to restart the session.'
    ].join('\n');
  }
}

module.exports = new FormatResponse();