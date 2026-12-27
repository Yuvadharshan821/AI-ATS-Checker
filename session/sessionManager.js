/**
 * Session Manager
 * In-memory state and data storage per Telegram User with optional file persistence.
 */
const fs = require('fs');
const path = require('path');
const { states } = require('../config/atsConfig');

const DATA_DIR = path.join(__dirname, '..', 'data');
const SESSIONS_FILE = path.join(DATA_DIR, 'sessions_store.json');

class SessionManager {
  constructor() {
    this.sessions = new Map();
    this._loadFromDisk();
  }

  /**
   * Load saved sessions from disk if available
   */
  _loadFromDisk() {
    try {
      if (fs.existsSync(SESSIONS_FILE)) {
        const raw = fs.readFileSync(SESSIONS_FILE, 'utf8');
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          for (const item of parsed) {
            if (item && item.userId) {
              this.sessions.set(String(item.userId), item);
            }
          }
        }
      }
    } catch (err) {
      console.warn('?? [SessionManager] Could not load persisted sessions:', err.message);
    }
  }

  /**
   * Save active sessions to disk
   */
  _saveToDisk() {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      const data = Array.from(this.sessions.values());
      fs.writeFileSync(SESSIONS_FILE, JSON.stringify(data, null, 2), 'utf8');
    } catch (err) {
      console.warn('?? [SessionManager] Could not persist sessions:', err.message);
    }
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
    this._saveToDisk();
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
    this._saveToDisk();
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
    this._saveToDisk();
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
    this._saveToDisk();
    return session;
  }

  /**
   * Add message to conversation history for contextual follow-up
   */
  addChatMessage(userId, role, content) {
    const session = this.getSession(userId);
    session.conversationHistory.push({ role, content, timestamp: new Date() });
    if (session.conversationHistory.length > 16) {
      session.conversationHistory.shift();
    }
    this._saveToDisk();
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
    this._saveToDisk();
    return freshSession;
  }

  /**
   * Get all active job sessions with structured candidate comparisons for the dashboard
   * @returns {Array<Object>}
   */
  getAllJobSessions() {
    const list = [];
    for (const [userId, session] of this.sessions.entries()) {
      if (session.jobDescription && session.jobDescription.trim().length > 0) {
        const analyses = session.analyses || [];
        const resumes = session.resumes || [];
        
        const candidates = analyses.map((a, i) => {
          const resume = resumes[i] || {};
          return {
            id: resume.id || `candidate_${i + 1}`,
            candidateName: a.candidateName || `Candidate #${i + 1}`,
            fileName: a.fileName || resume.fileName || `resume_${i + 1}.pdf`,
            overallScore: typeof a.overallScore === 'number' ? a.overallScore : 0,
            skillsMatch: typeof a.skillsMatch === 'number' ? a.skillsMatch : 0,
            keywordMatch: typeof a.keywordMatch === 'number' ? a.keywordMatch : 0,
            experienceMatch: typeof a.experienceMatch === 'number' ? a.experienceMatch : 0,
            educationMatch: typeof a.educationMatch === 'number' ? a.educationMatch : 0,
            matchedSkills: Array.isArray(a.matchedSkills) ? a.matchedSkills : [],
            missingSkills: Array.isArray(a.missingSkills) ? a.missingSkills : [],
            matchedKeywords: Array.isArray(a.matchedKeywords) ? a.matchedKeywords : [],
            missingKeywords: Array.isArray(a.missingKeywords) ? a.missingKeywords : [],
            strengths: Array.isArray(a.strengths) ? a.strengths : [],
            weaknesses: Array.isArray(a.weaknesses) ? a.weaknesses : [],
            suggestions: Array.isArray(a.suggestions) ? a.suggestions : [],
            courseCorrections: Array.isArray(a.courseCorrections) ? a.courseCorrections : [],
            jobSuggestions: Array.isArray(a.jobSuggestions) ? a.jobSuggestions : [],
            uploadedAt: resume.uploadedAt || session.updatedAt
          };
        });

        const candidateCount = candidates.length;
        const scores = candidates.map(c => c.overallScore);
        const avgScore = candidateCount > 0 ? Math.round(scores.reduce((sum, val) => sum + val, 0) / candidateCount) : 0;
        const highestScore = candidateCount > 0 ? Math.max(...scores) : 0;

        list.push({
          sessionId: userId,
          jobDescription: session.jobDescription,
          state: session.state,
          candidateCount,
          avgScore,
          highestScore,
          candidates,
          createdAt: session.createdAt,
          updatedAt: session.updatedAt
        });
      }
    }

    // Sort by latest updated first
    return list.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
  }

  /**
   * Delete a session by sessionId
   */
  deleteSession(userId) {
    const key = String(userId);
    const deleted = this.sessions.delete(key);
    if (deleted) {
      this._saveToDisk();
    }
    return deleted;
  }
}

module.exports = new SessionManager();
