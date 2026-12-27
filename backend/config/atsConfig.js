/**
 * ATS Configuration & Scoring Weights
 */
module.exports = {
  // Deterministic Scoring Weights (must sum to 1.0)
  weights: {
    skillsMatch: 0.40,     // 40%
    keywordMatch: 0.25,    // 25%
    experienceMatch: 0.20, // 20%
    educationMatch: 0.15   // 15%
  },

  // Maximum allowed resume file size in MB
  maxFileSizeMB: 15,

  // Allowed file extensions
  supportedExtensions: ['.pdf', '.docx'],

  // Allowed MIME types
  supportedMimeTypes: [
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/msword',
    'application/octet-stream'
  ],

  // Session lifecycle states
  states: {
    WAITING_FOR_JD: 'WAITING_FOR_JD',
    WAITING_FOR_RESUME: 'WAITING_FOR_RESUME',
    ANALYZING: 'ANALYZING',
    RESULTS: 'RESULTS'
  },

  // Default LLM configuration
  ai: {
    defaultBaseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4o-mini',
    timeoutMs: 90000
  }
};
