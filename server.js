/**
 * Express Server & Telegram ATS Bot Entry Point
 */
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const botController = require('./bot');
const sessionManager = require('./session/sessionManager');
const { weights, supportedExtensions, maxFileSizeMB } = require('./config/atsConfig');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// Serve static frontend dashboard if built
const frontendDistPath = path.join(__dirname, 'frontend', 'dist');
app.use(express.static(frontendDistPath));

// Health Check Endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    service: 'Telegram AI ATS Backend',
    telegramBotActive: !!botController.bot
  });
});

// System Status and Configuration Endpoint
app.get('/api/status', (req, res) => {
  res.json({
    status: 'running',
    configuration: {
      atsWeights: weights,
      supportedExtensions,
      maxFileSizeMB,
      aiModel: process.env.AI_MODEL || 'openai/gpt-oss-120b',
      aiBaseUrl: process.env.AI_BASE_URL || 'https://api.groq.com/openai/v1',
      telegramBotConfigured: !!(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_BOT_TOKEN !== 'your_telegram_bot_token_here'),
      aiKeyConfigured: !!(process.env.AI_API_KEY && process.env.AI_API_KEY !== 'your_groq_or_openai_api_key_here' && process.env.AI_API_KEY !== 'your_openai_or_compatible_api_key_here')
    }
  });
});

// ==========================================
// Dashboard REST API Endpoints
// ==========================================

// Get complete dashboard data (all jobs, candidate metrics & scorecards)
app.get('/api/dashboard', (req, res) => {
  try {
    const jobs = sessionManager.getAllJobSessions();
    const totalCandidates = jobs.reduce((sum, j) => sum + j.candidateCount, 0);
    const allScores = jobs.flatMap(j => j.candidates.map(c => c.overallScore));
    const overallAvgScore = allScores.length > 0 ? Math.round(allScores.reduce((a, b) => a + b, 0) / allScores.length) : 0;
    const overallHighestScore = allScores.length > 0 ? Math.max(...allScores) : 0;

    res.json({
      status: 'success',
      summary: {
        totalJobs: jobs.length,
        totalCandidates,
        overallAvgScore,
        overallHighestScore
      },
      weights,
      jobs
    });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// Get all jobs list
app.get('/api/jobs', (req, res) => {
  try {
    const jobs = sessionManager.getAllJobSessions();
    res.json({ status: 'success', count: jobs.length, jobs });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// Get single job session by sessionId
app.get('/api/jobs/:sessionId', (req, res) => {
  try {
    const jobs = sessionManager.getAllJobSessions();
    const job = jobs.find(j => j.sessionId === req.params.sessionId);
    if (!job) {
      return res.status(404).json({ status: 'error', message: 'Job session not found.' });
    }
    res.json({ status: 'success', job });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// Delete single job session
app.delete('/api/jobs/:sessionId', (req, res) => {
  try {
    const deleted = sessionManager.deleteSession(req.params.sessionId);
    res.json({ status: 'success', deleted });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// Start Express HTTP Server
const server = app.listen(PORT, () => {
  console.log(`==================================================`);
  console.log(`?? Telegram AI ATS Backend running on port ${PORT}`);
  console.log(`?? Health check: http://localhost:${PORT}/health`);
  console.log(`?? Status info:  http://localhost:${PORT}/api/status`);
  console.log(`?? Dashboard API: http://localhost:${PORT}/api/dashboard`);
  console.log(`==================================================`);

  // Initialize Telegram Bot
  botController.init();
});

// Graceful Shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM signal received. Closing HTTP server and bot.');
  server.close(() => {
    console.log('HTTP server closed.');
    process.exit(0);
  });
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});
