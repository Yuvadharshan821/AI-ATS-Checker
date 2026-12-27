/**
 * Session Manager
 * In-memory state and data storage per Telegram User.
 */
const { states } = require('../config/atsConfig');

class SessionManager {
  constructor() {
    this.sessions = new Map();
  }

  /**
   * Get existing session or create a new one for a Telegram user ID
   * @param {number|string} userId
   * @returns {Object} session
   */
  getSession(userId) {
    const key = String(userId);
    if (!this.sessions.has(key)) {
      this.sessions.set(key, {
        userId: key,
        state: states.WAITING_FOR_JD,
        jobDescription: '',
        resumes: [], // Array of { id, fileName, rawText, uploadedAt }
        analyses: [], // Array of ATS analysis objects
        conversationHistory: [], // Follow-up Q&A history
        createdAt: new Date(),
        updatedAt: new Date()
      });
    }
    return this.sessions.get(key);
  }

  /**
   * Update session state
   */
  setState(userId, state) {
    const session = this.getSession(userId);
    session.state = state;
    session.updatedAt = new Date();
    return session;
  }

  /**
   * Set Job Description text
   */
  setJobDescription(userId, jdText) {
    const session = this.getSession(userId);
    session.jobDescription = jdText.trim();
    session.state = states.WAITING_FOR_RESUME;
    session.updatedAt = new Date();
    return session;
  }

  /**
   * Add a parsed resume to the session
   */
  addResume(userId, resumeData) {
    const session = this.getSession(userId);
    const newResume = {
      id: Date.now().toString() + '_' + Math.random().toString(36).substring(2, 7),
      fileName: resumeData.fileName || 'resume.pdf',
      rawText: resumeData.rawText || '',
      uploadedAt: new Date()
    };
    session.resumes.push(newResume);
    session.updatedAt = new Date();
    return newResume;
  }

  /**
   * Add ATS analysis result
   */
  addAnalysis(userId, analysis) {
    const session = this.getSession(userId);
    session.analyses.push(analysis);
    session.state = states.RESULTS;
    session.updatedAt = new Date();
    return session;
  }

  /**
   * Add message to conversation history for contextual follow-up
   */
  addChatMessage(userId, role, content) {
    const session = this.getSession(userId);
    session.conversationHistory.push({ role, content, timestamp: new Date() });
    // Keep last 16 messages to stay within prompt token bounds
    if (session.conversationHistory.length > 16) {
      session.conversationHistory.shift();
    }
  }

  /**
   * Clear session data and reset state
   */
  resetSession(userId) {
    const key = String(userId);
    const freshSession = {
      userId: key,
      state: states.WAITING_FOR_JD,
      jobDescription: '',
      resumes: [],
      analyses: [],
      conversationHistory: [],
      createdAt: new Date(),
      updatedAt: new Date()
    };
    this.sessions.set(key, freshSession);
    return freshSession;
  }
}

module.exports = new SessionManager();
