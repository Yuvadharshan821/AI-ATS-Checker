/**
 * ATS Configuration & Scoring Weights
 */
module.exports = {
  // Deterministic scoring weights (must sum to 1.0)
  weights: {
    skillsMatch: 0.40,
    keywordMatch: 0.25,
    experienceMatch: 0.20,
    educationMatch: 0.15
  },

  // Maximum allowed file size
  maxFileSizeMB: 15,

  // Supported document extensions
  supportedExtensions: [
    '.pdf',
    '.docx',
    '.txt',
    '.md',
    '.text'
  ],

  // Supported MIME types
  supportedMimeTypes: [
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'text/plain',
    'text/markdown',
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
    defaultBaseUrl: 'https://api.groq.com/openai/v1',
    defaultModel: 'openai/gpt-oss-120b',
    timeoutMs: 90000
  }
};