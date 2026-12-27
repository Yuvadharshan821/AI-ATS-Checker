/**
 * Response Formatter
 * Formats ATS analysis results, scorecards, and follow-up prompts for Telegram.
 */

class FormatResponse {
  /**
   * Generate visual progress bar for a percentage score
   * @param {number} score (0-100)
   * @returns {string} visual bar
   */
  getProgressBar(score) {
    const totalBlocks = 10;
    const filledBlocks = Math.round((score / 100) * totalBlocks);
    const emptyBlocks = Math.max(0, totalBlocks - filledBlocks);
    
    let emoji = '??';
    if (score < 50) emoji = '??';
    else if (score < 75) emoji = '??';

    return `${emoji} [${'¦'.repeat(filledBlocks)}${'¦'.repeat(emptyBlocks)}] ${score}%`;
  }

  /**
   * Format complete ATS Analysis into a Telegram Markdown message
   * @param {Object} analysis 
   * @param {number} resumeIndex 
   * @param {number} totalResumes 
   * @returns {string} formatted message
   */
  formatAnalysis(analysis, resumeIndex = 1, totalResumes = 1) {
    const headerPrefix = totalResumes > 1 ? `?? *RESUME #${resumeIndex} ANALYSIS*` : `?? *ATS RESUME ANALYSIS*`;
    
    const candidateName = analysis.candidateName || 'Candidate';
    const fileName = analysis.fileName || 'resume.pdf';

    const matchedSkillsList = analysis.matchedSkills && analysis.matchedSkills.length > 0
      ? analysis.matchedSkills.map(s => `  • ${s}`).join('\n')
      : '  _None detected_';

    const missingSkillsList = analysis.missingSkills && analysis.missingSkills.length > 0
      ? analysis.missingSkills.map(s => `  • ${s}`).join('\n')
      : '  _No major missing skills!_';

    const strengthsList = analysis.strengths && analysis.strengths.length > 0
      ? analysis.strengths.map(s => `  ? ${s}`).join('\n')
      : '  _Solid general match_';

    const weaknessesList = analysis.weaknesses && analysis.weaknesses.length > 0
      ? analysis.weaknesses.map(w => `  ?? ${w}`).join('\n')
      : '  _None noted_';

    const suggestionsList = analysis.suggestions && analysis.suggestions.length > 0
      ? analysis.suggestions.map(s => `  ?? ${s}`).join('\n')
      : '  _Resume is well aligned_';

    const coursesList = analysis.courseCorrections && analysis.courseCorrections.length > 0
      ? analysis.courseCorrections.map(c => `  ?? ${c}`).join('\n')
      : '  _No specific course recommendations_';

    const jobsList = analysis.jobSuggestions && analysis.jobSuggestions.length > 0
      ? analysis.jobSuggestions.map(j => `  ?? ${j}`).join('\n')
      : '  _Matching role in JD_';

    return `${headerPrefix}
?? *Candidate:* ${candidateName}
?? *File:* \`${fileName}\`

?? *Overall ATS Score:*
${this.getProgressBar(analysis.overallScore)}

--------------------
?? *Score Breakdown:*
• *Skills Match (40%):* ${this.getProgressBar(analysis.skillsMatch)}
• *Keywords Match (25%):* ${this.getProgressBar(analysis.keywordMatch)}
• *Experience Match (20%):* ${this.getProgressBar(analysis.experienceMatch)}
• *Education Match (15%):* ${this.getProgressBar(analysis.educationMatch)}

--------------------
?? *Matched Skills:*
${matchedSkillsList}

? *Missing / Gap Skills:*
${missingSkillsList}

?? *Key Strengths:*
${strengthsList}

?? *Areas for Improvement:*
${weaknessesList}

?? *Resume Suggestions:*
${suggestionsList}

?? *Course Corrections & Certifications:*
${coursesList}

?? *Alternative Matching Roles:*
${jobsList}
`;
  }

  /**
   * Format multi-resume summary and comparison
   * @param {Array<Object>} analyses 
   * @returns {string} comparison message
   */
  formatComparison(analyses) {
    if (!analyses || analyses.length === 0) {
      return 'No resume analyses available yet.';
    }

    if (analyses.length === 1) {
      return this.formatAnalysis(analyses[0], 1, 1);
    }

    // Sort by overallScore descending
    const sorted = [...analyses].sort((a, b) => b.overallScore - a.overallScore);

    let msg = `?? *RESUME COMPARISON RANKING*\n\n`;
    sorted.forEach((item, idx) => {
      const medal = idx === 0 ? '??' : idx === 1 ? '??' : idx === 2 ? '??' : '??';
      msg += `${medal} *Rank #${idx + 1}: ${item.candidateName}* (\`${item.fileName}\`)\n`;
      msg += `   Score: *${item.overallScore}%* | Skills: ${item.skillsMatch}% | Experience: ${item.experienceMatch}%\n\n`;
    });

    msg += `?? _Ask any follow-up question or upload another resume!_`;
    return msg;
  }

  /**
   * Format follow-up prompt hints
   */
  getFollowUpHints() {
    return `\n?? *You can ask follow-up questions:*
• _"What skills am I missing?"_
• _"How can I improve my ATS score?"_
• _"Suggest courses for missing skills"_
• _"What jobs can I apply for?"_
• _"Why did I get this score?"_
• _"Compare my resumes"_

? _Or upload another resume (PDF/DOCX) to compare!_`;
  }
}

module.exports = new FormatResponse();
