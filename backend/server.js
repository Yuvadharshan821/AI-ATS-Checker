/**
 * Express Server & Telegram ATS Bot Entry Point
 */
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const botController = require('./bot');
const { weights, supportedExtensions, maxFileSizeMB } = require('./config/atsConfig');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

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
      aiModel: process.env.AI_MODEL || 'gpt-4o-mini',
      aiBaseUrl: process.env.AI_BASE_URL || 'https://api.openai.com/v1',
      telegramBotConfigured: !!(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_BOT_TOKEN !== 'your_telegram_bot_token_here'),
      aiKeyConfigured: !!(process.env.AI_API_KEY && process.env.AI_API_KEY !== 'your_openai_or_compatible_api_key_here')
    }
  });
});

// Start Express HTTP Server
const server = app.listen(PORT, () => {
  console.log(`==================================================`);
  console.log(`?? Telegram AI ATS Backend running on port ${PORT}`);
  console.log(`?? Health check: http://localhost:${PORT}/health`);
  console.log(`?? Status info:  http://localhost:${PORT}/api/status`);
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
