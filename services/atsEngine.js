/**
 * ATS Engine
 * Deterministic weighted scoring calculator and schema validator.
 */
const { weights } = require('../config/atsConfig');

class AtsEngine {
  /**
   * Calculates deterministic overall score from component scores using configured weights
   * @param {Object} rawAnalysis 
   * @param {string} fileName 
   * @returns {Object} normalized ATS analysis
   */
  calculateScore(rawAnalysis, fileName = 'resume.pdf') {
    const skillsMatch = this.clamp(Number(rawAnalysis.skillsMatch) || 0);
    const keywordMatch = this.clamp(Number(rawAnalysis.keywordMatch) || 0);
    const experienceMatch = this.clamp(Number(rawAnalysis.experienceMatch) || 0);
    const educationMatch = this.clamp(Number(rawAnalysis.educationMatch) || 0);

    // Calculate deterministic weighted score
    const weightedScore = Math.round(
      (skillsMatch * (weights.skillsMatch || 0.40)) +
      (keywordMatch * (weights.keywordMatch || 0.25)) +
      (experienceMatch * (weights.experienceMatch || 0.20)) +
      (educationMatch * (weights.educationMatch || 0.15))
    );

    const overallScore = this.clamp(weightedScore);

    return {
      candidateName: (rawAnalysis.candidateName && rawAnalysis.candidateName.trim()) || 'Candidate',
      fileName: fileName || rawAnalysis.fileName || 'resume.pdf',
      overallScore,
      skillsMatch,
      experienceMatch,
      keywordMatch,
      educationMatch,
      matchedSkills: Array.isArray(rawAnalysis.matchedSkills) ? rawAnalysis.matchedSkills : [],
      missingSkills: Array.isArray(rawAnalysis.missingSkills) ? rawAnalysis.missingSkills : [],
      matchedKeywords: Array.isArray(rawAnalysis.matchedKeywords) ? rawAnalysis.matchedKeywords : [],
      missingKeywords: Array.isArray(rawAnalysis.missingKeywords) ? rawAnalysis.missingKeywords : [],
      strengths: Array.isArray(rawAnalysis.strengths) ? rawAnalysis.strengths : [],
      weaknesses: Array.isArray(rawAnalysis.weaknesses) ? rawAnalysis.weaknesses : [],
      suggestions: Array.isArray(rawAnalysis.suggestions) ? rawAnalysis.suggestions : [],
      courseCorrections: Array.isArray(rawAnalysis.courseCorrections) ? rawAnalysis.courseCorrections : [],
      jobSuggestions: Array.isArray(rawAnalysis.jobSuggestions) ? rawAnalysis.jobSuggestions : []
    };
  }

  /**
   * Clamp number between 0 and 100
   */
  clamp(value) {
    if (isNaN(value)) return 0;
    return Math.max(0, Math.min(100, Math.round(value)));
  }
}

module.exports = new AtsEngine();
