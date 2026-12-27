import React, { useState, useEffect, useMemo } from 'react';

// Sample mock data for instant preview when no Telegram sessions exist yet
const DEMO_JOBS = [
  {
    sessionId: 'demo_session_1',
    jobDescription: 'Senior Backend Engineer (Node.js & Cloud Architecture)\n\nRequirements:\n- 5+ years of experience with Node.js, Express, and microservices architecture.\n- Strong expertise in AWS (Lambda, ECS, S3, DynamoDB) and Docker/Kubernetes containerization.\n- Solid understanding of PostgreSQL, MongoDB, Redis caching, and REST/GraphQL APIs.\n- Experience with CI/CD pipelines (GitHub Actions), automated testing, and scalable backend design.\n- B.S. or M.S. in Computer Science or equivalent practical experience.',
    candidateCount: 3,
    avgScore: 78,
    highestScore: 89,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    candidates: [
      {
        id: 'c1',
        candidateName: 'Alex Mercer',
        fileName: 'alex_mercer_senior_backend.pdf',
        overallScore: 89,
        skillsMatch: 92,
        keywordMatch: 88,
        experienceMatch: 90,
        educationMatch: 85,
        matchedSkills: ['Node.js', 'Express', 'PostgreSQL', 'AWS', 'Docker', 'Redis', 'REST APIs', 'CI/CD'],
        missingSkills: ['Kubernetes', 'GraphQL'],
        matchedKeywords: ['Microservices', 'Scalability', 'High Throughput', 'Automated Testing'],
        missingKeywords: ['DynamoDB'],
        strengths: ['6+ years of specialized Node.js enterprise backend experience', 'Demonstrated production experience with AWS cloud deployments', 'High code coverage and testing background'],
        weaknesses: ['Limited mention of Kubernetes orchestration in production', 'No GraphQL experience listed'],
        suggestions: ['Highlight any container orchestration projects', 'Add metrics for database performance optimizations'],
        courseCorrections: [
          'Certified Kubernetes Administrator (CKA)',
          'Advanced GraphQL with Apollo Server'
        ],
        jobSuggestions: ['Lead Backend Engineer', 'Senior Node.js Developer', 'Cloud Backend Architect']
      },
      {
        id: 'c2',
        candidateName: 'Sarah Lin',
        fileName: 'sarah_lin_fullstack.docx',
        overallScore: 79,
        skillsMatch: 80,
        keywordMatch: 76,
        experienceMatch: 80,
        educationMatch: 80,
        matchedSkills: ['JavaScript', 'Node.js', 'Express', 'MongoDB', 'Docker', 'REST APIs'],
        missingSkills: ['PostgreSQL', 'Kubernetes', 'AWS DynamoDB', 'Redis'],
        matchedKeywords: ['API Design', 'Backend Development', 'Agile'],
        missingKeywords: ['Microservices Architecture', 'CI/CD', 'Caching'],
        strengths: ['Strong full-stack and Node.js fundamentals', 'Clean code practices and active open-source contributions'],
        weaknesses: ['Moderate cloud architecture depth', 'Primarily MongoDB focused with limited SQL exposure'],
        suggestions: ['Emphasize relational database projects', 'Detail any AWS cloud infrastructure work'],
        courseCorrections: [
          'AWS Solutions Architect Associate',
          'PostgreSQL Performance Tuning Masterclass'
        ],
        jobSuggestions: ['Mid/Senior Full Stack Engineer', 'Node.js Developer']
      },
      {
        id: 'c3',
        candidateName: 'David Kumar',
        fileName: 'david_kumar_resume.pdf',
        overallScore: 66,
        skillsMatch: 65,
        keywordMatch: 68,
        experienceMatch: 65,
        educationMatch: 70,
        matchedSkills: ['JavaScript', 'Node.js', 'REST APIs', 'Git'],
        missingSkills: ['AWS', 'Docker', 'Kubernetes', 'PostgreSQL', 'Redis', 'CI/CD'],
        matchedKeywords: ['Web Development', 'Express.js'],
        missingKeywords: ['Microservices', 'Cloud Infrastructure', 'Containerization'],
        strengths: ['Good foundation in JavaScript and Express API development', 'Quick learner with junior-to-mid experience'],
        weaknesses: ['Lack of senior-level cloud and containerization skills required by JD', 'No experience with distributed caching or message brokers'],
        suggestions: ['Build and deploy a containerized microservice on AWS', 'Expand on system architecture and scalability achievements'],
        courseCorrections: [
          'Docker & Kubernetes: The Practical Guide',
          'AWS Cloud Practitioner Essentials'
        ],
        jobSuggestions: ['Backend Developer', 'Junior Node.js Engineer', 'API Developer']
      }
    ]
  }
];

export default function App() {
  const [jobs, setJobs] = useState([]);
  const [selectedJobId, setSelectedJobId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [selectedCandidate, setSelectedCandidate] = useState(null);
  const [useDemoData, setUseDemoData] = useState(false);
  const [isJdExpanded, setIsJdExpanded] = useState(false);

  // Filters & Sorting state
  const [searchTerm, setSearchTerm] = useState('');
  const [scoreFilter, setScoreFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('SCORE_DESC');

  // Fetch dashboard data from backend API
  const fetchDashboardData = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const response = await fetch('/api/dashboard');
      if (!response.ok) throw new Error(`HTTP ${response.status}: Failed to fetch dashboard data`);
      const data = await response.json();

      if (data.jobs && data.jobs.length > 0) {
        setJobs(data.jobs);
        setSelectedJobId(prev => (prev && data.jobs.some(j => j.sessionId === prev) ? prev : data.jobs[0].sessionId));
        setUseDemoData(false);
      } else {
        setJobs([]);
      }
      setError(null);
    } catch (err) {
      console.warn('Dashboard API error:', err.message);
      setError(err.message);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  // Live polling for real-time Telegram updates
  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(() => {
      fetchDashboardData(true);
    }, 4000);
    return () => clearInterval(interval);
  }, [autoRefresh]);

  // Active Job data selection (either from real Telegram data or Demo mode)
  const activeJobsList = useDemoData ? DEMO_JOBS : (jobs.length > 0 ? jobs : []);
  const activeJob = activeJobsList.find(j => j.sessionId === selectedJobId) || activeJobsList[0] || null;

  // Filtered & Sorted Candidate list
  const filteredCandidates = useMemo(() => {
    if (!activeJob || !activeJob.candidates) return [];

    let list = [...activeJob.candidates];

    // 1. Search filter
    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase();
      list = list.filter(c => 
        c.candidateName.toLowerCase().includes(term) ||
        c.fileName.toLowerCase().includes(term) ||
        c.matchedSkills.some(s => s.toLowerCase().includes(term)) ||
        c.missingSkills.some(s => s.toLowerCase().includes(term))
      );
    }

    // 2. Score tier filter
    if (scoreFilter === 'HIGH') list = list.filter(c => c.overallScore >= 75);
    else if (scoreFilter === 'MID') list = list.filter(c => c.overallScore >= 50 && c.overallScore < 75);
    else if (scoreFilter === 'LOW') list = list.filter(c => c.overallScore < 50);

    // 3. Sorting
    list.sort((a, b) => {
      if (sortBy === 'SCORE_DESC') return b.overallScore - a.overallScore;
      if (sortBy === 'SCORE_ASC') return a.overallScore - b.overallScore;
      if (sortBy === 'NAME_ASC') return a.candidateName.localeCompare(b.candidateName);
      if (sortBy === 'SKILLS_DESC') return b.skillsMatch - a.skillsMatch;
      return 0;
    });

    return list;
  }, [activeJob, searchTerm, scoreFilter, sortBy]);

  // Helper for score badge styles
  const getScoreBadgeClass = (score) => {
    if (score >= 75) return 'score-badge score-high';
    if (score >= 50) return 'score-badge score-mid';
    return 'score-badge score-low';
  };

  // Helper to build real search course links for dashboard items
  const buildCourseLink = (courseTitle) => {
    const clean = courseTitle.replace(/^[*\s\d.-]+/, '').trim();
    return `https://www.coursera.org/search?query=${encodeURIComponent(clean)}`;
  };

  return (
    <div className="dashboard-container">
      {/* Top Header */}
      <header className="dashboard-header">
        <div className="brand-section">
          <div className="brand-icon">📊</div>
          <div>
            <h1 className="brand-title">AI ATS Analytics Dashboard</h1>
            <p className="brand-subtitle">Candidate Comparison & Multi-Resume Evaluation Platform</p>
          </div>
        </div>

        <div className="header-controls">
          <div className="status-badge">
            <span className="status-dot"></span>
            <span>Live Sync {autoRefresh ? 'Active' : 'Paused'}</span>
          </div>

          <button 
            className={`btn ${autoRefresh ? 'btn-secondary' : 'btn-primary'} btn-sm`}
            onClick={() => setAutoRefresh(!autoRefresh)}
          >
            {autoRefresh ? '⏸️ Pause Polling' : '▶️ Resume Auto-Sync'}
          </button>

          <button 
            className="btn btn-secondary btn-sm"
            onClick={() => fetchDashboardData(false)}
          >
            🔄 Refresh
          </button>

          <button 
            className={`btn ${useDemoData ? 'btn-primary' : 'btn-secondary'} btn-sm`}
            onClick={() => {
              setUseDemoData(!useDemoData);
              if (!useDemoData) setSelectedJobId(DEMO_JOBS[0].sessionId);
            }}
          >
            {useDemoData ? '⚡ Using Demo Preview' : '✨ Preview Demo Data'}
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      {activeJob ? (
        <>
          {/* Job Selection & Job Description Card */}
          <div className="job-selector-card">
            <div className="job-selector-header">
              <span className="section-label">Target Job Description ({activeJobsList.length} Active JD{activeJobsList.length > 1 ? 's' : ''})</span>
              <span style={{ fontSize: '12px', color: '#94a3b8' }}>Session ID: <code>{activeJob.sessionId}</code></span>
            </div>

            {/* If multiple JDs exist, render selector tabs */}
            {activeJobsList.length > 1 && (
              <div className="job-pills">
                {activeJobsList.map((jobItem, idx) => (
                  <button
                    key={jobItem.sessionId}
                    className={`job-pill ${activeJob.sessionId === jobItem.sessionId ? 'active' : ''}`}
                    onClick={() => setSelectedJobId(jobItem.sessionId)}
                  >
                    💼 Job #{idx + 1} ({jobItem.candidateCount} Resumes)
                  </button>
                ))}
              </div>
            )}

            <div className={`jd-preview-box ${isJdExpanded ? 'expanded' : ''}`}>
              {activeJob.jobDescription}
            </div>

            <button 
              className="jd-toggle-btn"
              onClick={() => setIsJdExpanded(!isJdExpanded)}
            >
              {isJdExpanded ? '▲ Collapse Job Description' : '▼ Expand Full Job Description'}
            </button>
          </div>

          {/* Key Metrics Summary Cards */}
          <div className="metrics-grid">
            <div className="metric-card">
              <div className="metric-icon icon-blue">👥</div>
              <div className="metric-data">
                <div className="metric-value">{activeJob.candidateCount}</div>
                <div className="metric-label">Total Candidates Evaluated</div>
              </div>
            </div>

            <div className="metric-card">
              <div className="metric-icon icon-cyan">📈</div>
              <div className="metric-data">
                <div className="metric-value">{activeJob.avgScore}%</div>
                <div className="metric-label">Average ATS Score</div>
              </div>
            </div>

            <div className="metric-card">
              <div className="metric-icon icon-gold">🏆</div>
              <div className="metric-data">
                <div className="metric-value">{activeJob.highestScore}%</div>
                <div className="metric-label">Highest Candidate Score</div>
              </div>
            </div>

            <div className="metric-card">
              <div className="metric-icon icon-green">🎯</div>
              <div className="metric-data">
                <div className="metric-value">
                  {filteredCandidates.filter(c => c.overallScore >= 75).length}
                </div>
                <div className="metric-label">High-Fit Candidates (≥75%)</div>
              </div>
            </div>
          </div>

          {/* ATS Score Comparison Chart Card */}
          {activeJob.candidates && activeJob.candidates.length > 0 && (
            <div className="chart-card">
              <div className="chart-header">
                <h2 className="chart-title">📊 Multi-Candidate ATS Metric Comparison Chart</h2>
                <div className="chart-legend">
                  <div className="legend-item"><div className="legend-dot" style={{ background: '#6366f1' }}></div> Overall Score</div>
                  <div className="legend-item"><div className="legend-dot" style={{ background: '#3b82f6' }}></div> Skills (40%)</div>
                  <div className="legend-item"><div className="legend-dot" style={{ background: '#10b981' }}></div> Keywords (25%)</div>
                  <div className="legend-item"><div className="legend-dot" style={{ background: '#f59e0b' }}></div> Experience (20%)</div>
                  <div className="legend-item"><div className="legend-dot" style={{ background: '#06b6d4' }}></div> Education (15%)</div>
                </div>
              </div>

              <div className="chart-body">
                {activeJob.candidates.map((cand) => (
                  <div key={cand.id} className="candidate-chart-row">
                    <div className="chart-row-meta">
                      <span>👤 <strong>{cand.candidateName}</strong> <small style={{ color: '#64748b' }}>({cand.fileName})</small></span>
                      <span style={{ color: '#818cf8', fontWeight: 800 }}>Overall: {cand.overallScore}%</span>
                    </div>

                    <div className="chart-multi-bar">
                      <div className="metric-bar-group">
                        <div className="metric-bar-label"><span>Skills Match</span> <span>{cand.skillsMatch}%</span></div>
                        <div className="bar-track"><div className="bar-fill bar-skills" style={{ width: `${cand.skillsMatch}%` }}></div></div>
                      </div>

                      <div className="metric-bar-group">
                        <div className="metric-bar-label"><span>Keywords</span> <span>{cand.keywordMatch}%</span></div>
                        <div className="bar-track"><div className="bar-fill bar-keywords" style={{ width: `${cand.keywordMatch}%` }}></div></div>
                      </div>

                      <div className="metric-bar-group">
                        <div className="metric-bar-label"><span>Experience</span> <span>{cand.experienceMatch}%</span></div>
                        <div className="bar-track"><div className="bar-fill bar-experience" style={{ width: `${cand.experienceMatch}%` }}></div></div>
                      </div>

                      <div className="metric-bar-group">
                        <div className="metric-bar-label"><span>Education</span> <span>{cand.educationMatch}%</span></div>
                        <div className="bar-track"><div className="bar-fill bar-education" style={{ width: `${cand.educationMatch}%` }}></div></div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Search, Filter & Sorting Bar */}
          <div className="filter-bar">
            <div className="search-box">
              <span className="search-icon">🔍</span>
              <input
                type="text"
                className="search-input"
                placeholder="Search candidates by name, matched skills, or keywords..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>

            <div className="filter-actions">
              <select 
                className="select-control"
                value={scoreFilter}
                onChange={(e) => setScoreFilter(e.target.value)}
              >
                <option value="ALL">All Score Ranges</option>
                <option value="HIGH">High Match (≥ 75%)</option>
                <option value="MID">Medium Match (50% - 74%)</option>
                <option value="LOW">Low Match (&lt; 50%)</option>
              </select>

              <select 
                className="select-control"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
              >
                <option value="SCORE_DESC">Sort by ATS Score (High to Low)</option>
                <option value="SCORE_ASC">Sort by ATS Score (Low to High)</option>
                <option value="SKILLS_DESC">Sort by Skills Match %</option>
                <option value="NAME_ASC">Sort by Candidate Name (A-Z)</option>
              </select>
            </div>
          </div>

          {/* Candidate Comparison Table */}
          <div className="table-card">
            <div className="table-responsive">
              <table className="comparison-table">
                <thead>
                  <tr>
                    <th>Candidate</th>
                    <th>Overall ATS</th>
                    <th>Skills (40%)</th>
                    <th>Keywords (25%)</th>
                    <th>Experience (20%)</th>
                    <th>Education (15%)</th>
                    <th>Missing Skills Gaps</th>
                    <th style={{ textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCandidates.length > 0 ? (
                    filteredCandidates.map((c) => (
                      <tr key={c.id}>
                        <td>
                          <div className="candidate-cell">
                            <span className="candidate-name">{c.candidateName}</span>
                            <span className="candidate-file">📄 {c.fileName}</span>
                          </div>
                        </td>
                        <td>
                          <span className={getScoreBadgeClass(c.overallScore)}>
                            {c.overallScore}%
                          </span>
                        </td>
                        <td><strong>{c.skillsMatch}%</strong></td>
                        <td><strong>{c.keywordMatch}%</strong></td>
                        <td><strong>{c.experienceMatch}%</strong></td>
                        <td><strong>{c.educationMatch}%</strong></td>
                        <td>
                          <div className="pill-tag-container">
                            {c.missingSkills && c.missingSkills.length > 0 ? (
                              c.missingSkills.slice(0, 3).map((skill, idx) => (
                                <span key={idx} className="pill-tag">✕ {skill}</span>
                              ))
                            ) : (
                              <span className="pill-tag pill-tag-green">✓ All core skills present</span>
                            )}
                            {c.missingSkills && c.missingSkills.length > 3 && (
                              <span style={{ fontSize: '11px', color: '#94a3b8' }}>+{c.missingSkills.length - 3} more</span>
                            )}
                          </div>
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <button
                            className="btn btn-primary btn-sm"
                            onClick={() => setSelectedCandidate(c)}
                          >
                            👁️ View Details
                          </button>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="8" style={{ textAlign: 'center', padding: '36px', color: '#94a3b8' }}>
                        No candidates match your search or filter criteria.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        /* Empty State */
        <div className="empty-state">
          <div className="empty-icon">🤖</div>
          <h2 className="empty-title">No Resumes Analyzed Yet</h2>
          <p className="empty-desc">
            Your Telegram bot is ready! Follow the steps below to upload Job Descriptions and resumes on Telegram, and they will automatically synchronize and appear in this dashboard.
          </p>

          <button 
            className="btn btn-primary"
            onClick={() => {
              setUseDemoData(true);
              setSelectedJobId(DEMO_JOBS[0].sessionId);
            }}
          >
            ✨ Click to Load Sample Preview Data
          </button>

          <div className="step-guide">
            <div className="step-card">
              <div className="step-num">Step 1</div>
              <strong>Start Bot</strong>
              <p style={{ color: '#94a3b8', marginTop: '4px' }}>Open Telegram bot and send <code>/start</code>.</p>
            </div>
            <div className="step-card">
              <div className="step-num">Step 2</div>
              <strong>Send JD</strong>
              <p style={{ color: '#94a3b8', marginTop: '4px' }}>Paste text or upload JD document (.pdf / .docx / .txt).</p>
            </div>
            <div className="step-card">
              <div className="step-num">Step 3</div>
              <strong>Upload Resumes</strong>
              <p style={{ color: '#94a3b8', marginTop: '4px' }}>Send multiple .pdf or .docx resumes to compare.</p>
            </div>
          </div>
        </div>
      )}

      {/* Candidate Details Modal */}
      {selectedCandidate && (
        <div className="modal-overlay" onClick={() => setSelectedCandidate(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2 style={{ fontSize: '20px', fontWeight: 800 }}>👤 {selectedCandidate.candidateName}</h2>
                <p style={{ fontSize: '12px', color: '#94a3b8', fontFamily: 'var(--font-mono)' }}>
                  File: {selectedCandidate.fileName}
                </p>
              </div>
              <button 
                className="modal-close-btn"
                onClick={() => setSelectedCandidate(null)}
              >
                ✕
              </button>
            </div>

            {/* Score Breakdown Cards */}
            <div className="modal-scores-grid">
              <div className="modal-score-box" style={{ borderTop: '3px solid #6366f1' }}>
                <span style={{ fontSize: '11px', color: '#94a3b8' }}>OVERALL ATS</span>
                <div className="modal-score-val" style={{ color: '#818cf8' }}>{selectedCandidate.overallScore}%</div>
              </div>
              <div className="modal-score-box" style={{ borderTop: '3px solid #3b82f6' }}>
                <span style={{ fontSize: '11px', color: '#94a3b8' }}>SKILLS (40%)</span>
                <div className="modal-score-val" style={{ color: '#60a5fa' }}>{selectedCandidate.skillsMatch}%</div>
              </div>
              <div className="modal-score-box" style={{ borderTop: '3px solid #10b981' }}>
                <span style={{ fontSize: '11px', color: '#94a3b8' }}>KEYWORDS (25%)</span>
                <div className="modal-score-val" style={{ color: '#34d399' }}>{selectedCandidate.keywordMatch}%</div>
              </div>
              <div className="modal-score-box" style={{ borderTop: '3px solid #f59e0b' }}>
                <span style={{ fontSize: '11px', color: '#94a3b8' }}>EXPERIENCE (20%)</span>
                <div className="modal-score-val" style={{ color: '#fbbf24' }}>{selectedCandidate.experienceMatch}%</div>
              </div>
              <div className="modal-score-box" style={{ borderTop: '3px solid #06b6d4' }}>
                <span style={{ fontSize: '11px', color: '#94a3b8' }}>EDUCATION (15%)</span>
                <div className="modal-score-val" style={{ color: '#22d3ee' }}>{selectedCandidate.educationMatch}%</div>
              </div>
            </div>

            {/* Skills & Keywords Section */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '20px', marginBottom: '24px' }}>
              <div className="modal-section" style={{ background: 'rgba(15, 23, 42, 0.5)', padding: '16px', borderRadius: '12px', border: '1px solid rgba(148, 163, 184, 0.1)' }}>
                <h3 className="modal-section-title">🎯 Matched Skills</h3>
                <div className="pill-tag-container">
                  {selectedCandidate.matchedSkills && selectedCandidate.matchedSkills.length > 0 ? (
                    selectedCandidate.matchedSkills.map((s, idx) => (
                      <span key={idx} className="pill-tag pill-tag-green">✓ {s}</span>
                    ))
                  ) : (
                    <span style={{ fontSize: '12px', color: '#94a3b8' }}>None identified</span>
                  )}
                </div>
              </div>

              <div className="modal-section" style={{ background: 'rgba(15, 23, 42, 0.5)', padding: '16px', borderRadius: '12px', border: '1px solid rgba(148, 163, 184, 0.1)' }}>
                <h3 className="modal-section-title">❌ Missing / Gap Skills</h3>
                <div className="pill-tag-container">
                  {selectedCandidate.missingSkills && selectedCandidate.missingSkills.length > 0 ? (
                    selectedCandidate.missingSkills.map((s, idx) => (
                      <span key={idx} className="pill-tag">✕ {s}</span>
                    ))
                  ) : (
                    <span style={{ fontSize: '12px', color: '#94a3b8' }}>No major skill gaps</span>
                  )}
                </div>
              </div>
            </div>

            {/* Strengths */}
            <div className="modal-section">
              <h3 className="modal-section-title">💪 Key Strengths</h3>
              <ul className="bullet-list">
                {selectedCandidate.strengths && selectedCandidate.strengths.map((str, idx) => (
                  <li key={idx} className="bullet-item">
                    <span className="bullet-item-icon">✅</span>
                    <span>{str}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Weaknesses */}
            <div className="modal-section">
              <h3 className="modal-section-title">⚠️ Areas for Improvement / Gaps</h3>
              <ul className="bullet-list">
                {selectedCandidate.weaknesses && selectedCandidate.weaknesses.map((w, idx) => (
                  <li key={idx} className="bullet-item">
                    <span className="bullet-item-icon">⚠️</span>
                    <span>{w}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Suggestions */}
            <div className="modal-section">
              <h3 className="modal-section-title">💡 Resume Optimization Suggestions</h3>
              <ul className="bullet-list">
                {selectedCandidate.suggestions && selectedCandidate.suggestions.map((sug, idx) => (
                  <li key={idx} className="bullet-item">
                    <span className="bullet-item-icon">💡</span>
                    <span>{sug}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Course Corrections with Direct Clickable Hyperlinks */}
            <div className="modal-section">
              <h3 className="modal-section-title">🎓 Recommended Courses & Certifications</h3>
              <ul className="bullet-list">
                {selectedCandidate.courseCorrections && selectedCandidate.courseCorrections.map((course, idx) => {
                  const link = buildCourseLink(course);
                  return (
                    <li key={idx} className="bullet-item" style={{ alignItems: 'center' }}>
                      <span className="bullet-item-icon">🎓</span>
                      <span style={{ flex: 1 }}>{course}</span>
                      <a 
                        href={link}
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="btn btn-secondary btn-sm"
                        style={{ marginLeft: '12px', textDecoration: 'none', color: '#818cf8', fontSize: '11px' }}
                      >
                        🔗 View Course ↗
                      </a>
                    </li>
                  );
                })}
              </ul>
            </div>

            {/* Job Suggestions */}
            <div className="modal-section">
              <h3 className="modal-section-title">💼 Alternative Matching Roles</h3>
              <ul className="bullet-list">
                {selectedCandidate.jobSuggestions && selectedCandidate.jobSuggestions.map((role, idx) => (
                  <li key={idx} className="bullet-item">
                    <span className="bullet-item-icon">💼</span>
                    <span>{role}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
