/**
 * Telegram Bot Controller
 *
 * Handles:
 * - Commands
 * - Job descriptions
 * - Resume uploads
 * - Batch processing
 * - Consolidated ATS reports
 * - Follow-up conversations
 */

const TelegramBot = require('node-telegram-bot-api');

const sessionManager = require('./session/sessionManager');
const resumeParser = require('./services/resumeParser');
const telegramService = require('./services/telegramService');
const aiService = require('./services/aiService');
const formatResponse = require('./utils/formatResponse');

const { states } = require('./config/atsConfig');

class BotController {

  constructor() {
    this.bot = null;
    this.documentQueues = new Map();
    this.queueTimers = new Map();
    this.queueStatusMsgs = new Map();
    this.isProcessingQueue = new Map();
  }

  /**
   * Initialize Telegram bot
   */
  init() {
    const token = process.env.TELEGRAM_BOT_TOKEN;

    if (!token || token === 'your_telegram_bot_token_here') {
      console.warn(
        '[TelegramBot] TELEGRAM_BOT_TOKEN is missing in .env!'
      );

      return null;
    }

    try {
      this.bot = new TelegramBot(token, {
        polling: true
      });

      console.log(
        '[TelegramBot] Initialized and polling for Telegram messages...'
      );

      this.registerHandlers();

      this.bot.on('polling_error', (error) => {
        const masked = aiService.maskSecrets(error.message);

        console.error(
          '[TelegramBot] Polling Error:',
          masked
        );
      });

      return this.bot;

    } catch (err) {
      console.error(
        '[TelegramBot] Failed to initialize bot:',
        aiService.maskSecrets(err.message)
      );

      return null;
    }
  }

  /**
   * Send a Telegram message safely.
   * Plain text is the default for reliable formatting.
   */
  async safeSendMessage(
    chatId,
    text,
    options = { parse_mode: undefined }
  ) {
    if (!this.bot || !chatId || !text) return;

    const chunks = this._splitMessage(text, 3800);

    for (const chunk of chunks) {
      try {
        await this.bot.sendMessage(
          chatId,
          chunk,
          options
        );

      } catch (err) {
        if (options && options.parse_mode) {
          try {
            await this.bot.sendMessage(
              chatId,
              chunk,
              {
                ...options,
                parse_mode: undefined
              }
            );

          } catch (fallbackErr) {
            console.error(
              '[TelegramBot] Failed to send fallback:',
              aiService.maskSecrets(fallbackErr.message)
            );
          }

        } else {
          console.error(
            '[TelegramBot] Error sending message:',
            aiService.maskSecrets(err.message)
          );
        }
      }
    }
  }

  /**
   * Send sanitized error messages
   */
  async safeSendError(chatId, title, error) {
    if (!this.bot || !chatId) return;

    try {
      const message = error && error.message
        ? error.message
        : String(error || 'An error occurred.');

      const sanitized = formatResponse.formatError(
        title,
        aiService.maskSecrets(message)
      );

      await this.safeSendMessage(
        chatId,
        sanitized,
        { parse_mode: undefined }
      );

    } catch (err) {
      console.error(
        '[TelegramBot] Failed to send error:',
        aiService.maskSecrets(err.message)
      );
    }
  }

  /**
   * Split oversized messages safely.
   * Also handles individual lines longer than the limit.
   */
  _splitMessage(text, maxChunkLength = 3800) {
    if (text.length <= maxChunkLength) {
      return [text];
    }

    const chunks = [];
    let remaining = text;

    while (remaining.length > maxChunkLength) {
      let cut = remaining.lastIndexOf(
        '\n',
        maxChunkLength
      );

      if (cut <= 0) {
        cut = maxChunkLength;

        // Avoid splitting a UTF-16 surrogate pair.
        const code = remaining.charCodeAt(cut - 1);

        if (code >= 0xD800 && code <= 0xDBFF) {
          cut--;
        }
      }

      chunks.push(remaining.slice(0, cut));

      remaining = remaining.slice(cut);

      if (remaining.startsWith('\n')) {
        remaining = remaining.slice(1);
      }
    }

    if (remaining) {
      chunks.push(remaining);
    }

    return chunks;
  }

  /**
   * Send one consolidated ATS report
   */
  async sendConsolidatedReport(chatId, session) {
    const analyses = session.analyses || [];

    if (analyses.length === 0) {
      return await this.safeSendMessage(
        chatId,
        '📭 No resume analyses found yet.'
      );
    }

    let report;

    if (analyses.length === 1) {
      report = formatResponse.formatATSResult(
        analyses[0],
        1,
        1
      );

    } else {
      report = [
        formatResponse.formatComparison(
          analyses,
          session.jobDescription
        ),
        '',
        formatResponse.getFollowUpHints()
      ].join('\n\n');
    }

    report = formatResponse.fitTelegramMessage(report);

    return await this.safeSendMessage(
      chatId,
      report,
      { parse_mode: undefined }
    );
  }

  /**
   * Clear pending upload timers and status messages
   */
  async clearPendingQueue(chatId) {
    if (this.queueTimers.has(chatId)) {
      clearTimeout(this.queueTimers.get(chatId));
      this.queueTimers.delete(chatId);
    }

    this.documentQueues.delete(chatId);

    const statusMsg = this.queueStatusMsgs.get(chatId);

    if (statusMsg) {
      try {
        await this.bot.deleteMessage(
          chatId,
          statusMsg.message_id
        );
      } catch (e) {}

      this.queueStatusMsgs.delete(chatId);
    }
  }

  /**
   * Register Telegram handlers
   */
  registerHandlers() {
    const bot = this.bot;

    if (!bot) return;

    // =========================
    // /start
    // =========================

    bot.onText(/^\/start(?:@\w+)?$/, async (msg) => {
      try {
        const chatId = msg.chat.id;

        if (this.isProcessingQueue.get(chatId)) {
          return await this.safeSendMessage(
            chatId,
            '⏳ Please wait until the current analysis finishes.'
          );
        }

        await this.clearPendingQueue(chatId);

        sessionManager.resetSession(chatId);

        sessionManager.setState(
          chatId,
          states.WAITING_FOR_JD
        );

        await this.safeSendMessage(
          chatId,
          formatResponse.formatWelcome()
        );

      } catch (err) {
        console.error(
          'Error handling /start:',
          aiService.maskSecrets(err.message)
        );
      }
    });

    // =========================
    // /reset
    // =========================

    bot.onText(/^\/reset(?:@\w+)?$/, async (msg) => {
      try {
        const chatId = msg.chat.id;

        if (this.isProcessingQueue.get(chatId)) {
          return await this.safeSendMessage(
            chatId,
            '⏳ Please wait until the current analysis finishes before resetting.'
          );
        }

        await this.clearPendingQueue(chatId);

        sessionManager.resetSession(chatId);

        sessionManager.setState(
          chatId,
          states.WAITING_FOR_JD
        );

        await this.safeSendMessage(
          chatId,
          formatResponse.formatReset()
        );

      } catch (err) {
        console.error(
          'Error handling /reset:',
          aiService.maskSecrets(err.message)
        );
      }
    });

    // =========================
    // /results
    // =========================

    bot.onText(/^\/results(?:@\w+)?$/, async (msg) => {
      try {
        const chatId = msg.chat.id;
        const session = sessionManager.getSession(chatId);

        if (!session.analyses || session.analyses.length === 0) {
          return await this.safeSendMessage(
            chatId,
            '📭 No resume analyses found yet.\n\n' +
            'Send a Job Description and upload a resume first!'
          );
        }

        await this.sendConsolidatedReport(
          chatId,
          session
        );

      } catch (err) {
        console.error(
          'Error handling /results:',
          aiService.maskSecrets(err.message)
        );
      }
    });

    // =========================
    // /help
    // =========================

    bot.onText(/^\/help(?:@\w+)?$/, async (msg) => {
      try {
        await this.safeSendMessage(
          msg.chat.id,
          formatResponse.formatHelp()
        );

      } catch (err) {
        console.error(
          'Error handling /help:',
          aiService.maskSecrets(err.message)
        );
      }
    });

    // =========================
    // DOCUMENT UPLOADS
    // =========================

    bot.on('document', async (msg) => {
      try {
        await this.handleDocument(msg);

      } catch (err) {
        console.error(
          'Unhandled document error:',
          aiService.maskSecrets(err.message)
        );
      }
    });

    // =========================
    // TEXT MESSAGES
    // =========================

    bot.on('message', async (msg) => {
      try {
        if (
          !msg.text ||
          msg.text.startsWith('/') ||
          msg.document
        ) {
          return;
        }

        await this.handleText(msg);

      } catch (err) {
        console.error(
          'Unhandled text error:',
          aiService.maskSecrets(err.message)
        );
      }
    });
  }

  /**
   * Handle text messages
   */
  async handleText(msg) {
    const chatId = msg.chat.id;
    const text = msg.text.trim();

    const session = sessionManager.getSession(chatId);

    // =========================
    // WAITING FOR JD
    // =========================

    if (session.state === states.WAITING_FOR_JD) {

      if (text.length < 30) {
        return await this.safeSendMessage(
          chatId,
          '⚠️ The Job Description seems too short.\n\n' +
          'Please provide a detailed Job Description ' +
          'or upload it as a supported document.'
        );
      }

      sessionManager.setJobDescription(
        chatId,
        text
      );

      return await this.safeSendMessage(
        chatId,
        formatResponse.formatJdReceived()
      );
    }

    // =========================
    // WAITING FOR RESUME
    // =========================

    if (session.state === states.WAITING_FOR_RESUME) {
      return await this.safeSendMessage(
        chatId,
        '📎 Please upload your resume file.\n\n' +
        'Supported formats: PDF, DOCX, TXT, MD, TEXT.\n\n' +
        'Use /reset to change the Job Description.'
      );
    }

    // =========================
    // ANALYZING
    // =========================

    if (session.state === states.ANALYZING) {
      return await this.safeSendMessage(
        chatId,
        '⏳ Currently analyzing your resume.\n' +
        'Please wait for the results.'
      );
    }

    // =========================
    // RESULTS & FOLLOW-UPS
    // =========================

    if (session.state === states.RESULTS) {

      const lower = text.toLowerCase();

      const latestAnalysis =
        session.analyses && session.analyses.length > 0
          ? session.analyses[session.analyses.length - 1]
          : null;

      // 1. Compare resumes

      if (
        lower.includes('compare my resumes') ||
        lower.includes('compare resumes') ||
        lower.includes('compare')
      ) {
        if (session.analyses.length > 1) {
          return await this.sendConsolidatedReport(
            chatId,
            session
          );
        }

        return await this.safeSendMessage(
          chatId,
          '📎 You currently have one resume evaluated.\n\n' +
          'Upload another resume to compare them.'
        );
      }

      // 2. Missing skills

      if (
        lower.includes('what skills am i missing') ||
        lower.includes('missing skills') ||
        lower.includes('skill gap')
      ) {
        if (latestAnalysis) {
          return await this.safeSendMessage(
            chatId,
            formatResponse.formatMissingSkills(latestAnalysis)
          );
        }
      }

      // 3. Improve ATS score

      if (
        lower.includes('how can i improve my ats score') ||
        lower.includes('improve my score') ||
        lower.includes('improve ats score') ||
        lower.includes('how to improve')
      ) {
        if (latestAnalysis) {
          return await this.safeSendMessage(
            chatId,
            formatResponse.formatHowToImprove(latestAnalysis)
          );
        }
      }

      // 4. Course suggestions

      if (
        lower.includes('suggest courses') ||
        lower.includes('course suggestions') ||
        lower.includes('courses') ||
        lower.includes('certifications')
      ) {
        if (latestAnalysis) {
          return await this.safeSendMessage(
            chatId,
            formatResponse.formatCourseRecommendations(
              latestAnalysis
            )
          );
        }
      }

      // 5. Job role suggestions

      if (
        lower.includes('what jobs can i apply for') ||
        lower.includes('job suggestions') ||
        lower.includes('jobs') ||
        lower.includes('job roles')
      ) {
        if (latestAnalysis) {
          return await this.safeSendMessage(
            chatId,
            formatResponse.formatJobSuggestions(latestAnalysis)
          );
        }
      }

      // 6. Score explanation

      if (
        lower.includes('why did i get this score') ||
        lower.includes('explain score') ||
        lower.includes('score breakdown') ||
        lower.includes('why this score')
      ) {
        if (latestAnalysis) {
          return await this.safeSendMessage(
            chatId,
            formatResponse.formatScoreExplanation(
              latestAnalysis
            )
          );
        }
      }

      // 7. General AI follow-up

      try {
        await this.bot.sendChatAction(chatId, 'typing');
      } catch (e) {}

      try {
        sessionManager.addChatMessage(
          chatId,
          'user',
          text
        );

        const aiReply = await aiService.handleFollowUp(
          session,
          text
        );

        sessionManager.addChatMessage(
          chatId,
          'assistant',
          aiReply
        );

        return await this.safeSendMessage(
          chatId,
          aiReply
        );

      } catch (err) {
        console.error(
          '[FollowUp Error]:',
          aiService.maskSecrets(err.message)
        );

        return await this.safeSendError(
          chatId,
          'Follow-up Request Failed',
          err
        );
      }
    }
  }

  /**
   * Handle JD documents and resume uploads
   */
  async handleDocument(msg) {
    const chatId = msg.chat.id;
    const document = msg.document;

    if (!document) return;

    const session = sessionManager.getSession(chatId);

    const originalFileName =
      document.file_name || 'document.pdf';

    // =========================
    // JOB DESCRIPTION DOCUMENT
    // =========================

    if (
      session.state === states.WAITING_FOR_JD ||
      !session.jobDescription
    ) {
      let statusMsg = null;

      try {
        statusMsg = await this.bot.sendMessage(
          chatId,
          `📥 Extracting Job Description from ${originalFileName}...`
        );
      } catch (e) {}

      try {
        const { buffer, fileName } =
          await telegramService.downloadFile(
            this.bot,
            document.file_id,
            originalFileName
          );

        const jdText = await resumeParser.parseBuffer(
          buffer,
          fileName
        );

        if (jdText.length < 30) {
          if (statusMsg) {
            try {
              await this.bot.deleteMessage(
                chatId,
                statusMsg.message_id
              );
            } catch (e) {}
          }

          return await this.safeSendMessage(
            chatId,
            '⚠️ The Job Description document does not contain enough text.\n\n' +
            'Please upload a detailed file or paste the text.'
          );
        }

        sessionManager.setJobDescription(
          chatId,
          jdText
        );

        if (statusMsg) {
          try {
            await this.bot.deleteMessage(
              chatId,
              statusMsg.message_id
            );
          } catch (e) {}
        }

        return await this.safeSendMessage(
          chatId,
          formatResponse.formatJdReceivedFromFile(fileName)
        );

      } catch (err) {
        console.error(
          '[JD Processing Error]:',
          aiService.maskSecrets(err.message)
        );

        if (statusMsg) {
          try {
            await this.bot.deleteMessage(
              chatId,
              statusMsg.message_id
            );
          } catch (e) {}
        }

        return await this.safeSendError(
          chatId,
          'Job Description File Processing Failed',
          err
        );
      }
    }

    // =========================
    // RESUME BATCH QUEUE
    // =========================

    if (!this.documentQueues.has(chatId)) {
      this.documentQueues.set(chatId, []);
    }

    this.documentQueues.get(chatId).push({
      document,
      originalFileName
    });

    const queueCount =
      this.documentQueues.get(chatId).length;

    if (this.queueTimers.has(chatId)) {
      clearTimeout(this.queueTimers.get(chatId));
    }

    let statusMsg = this.queueStatusMsgs.get(chatId);

    const progressNotice = queueCount === 1
      ? `📥 Received ${originalFileName}.\nPreparing ATS evaluation...`
      : `📥 Received ${queueCount} resumes.\nPreparing batch evaluation...`;

    if (!statusMsg) {
      try {
        statusMsg = await this.bot.sendMessage(
          chatId,
          progressNotice
        );

        this.queueStatusMsgs.set(chatId, statusMsg);

      } catch (e) {}

    } else {
      try {
        await this.bot.editMessageText(
          progressNotice,
          {
            chat_id: chatId,
            message_id: statusMsg.message_id
          }
        );
      } catch (e) {}
    }

    // Batch uploads arriving within 1.5 seconds.

    const timer = setTimeout(async () => {
      this.queueTimers.delete(chatId);

      try {
        await this.processQueuedResumes(chatId);

      } catch (err) {
        console.error(
          '[Queue Processing Error]:',
          aiService.maskSecrets(err.message)
        );

        this.isProcessingQueue.set(chatId, false);

        const currentSession =
          sessionManager.getSession(chatId);

        sessionManager.setState(
          chatId,
          currentSession.analyses?.length
            ? states.RESULTS
            : states.WAITING_FOR_RESUME
        );

        await this.safeSendError(
          chatId,
          'Resume Processing Failed',
          err
        );
      }

    }, 1500);

    this.queueTimers.set(chatId, timer);
  }

  /**
   * Process queued resumes and send ONE report
   */
  async processQueuedResumes(chatId) {

    if (this.isProcessingQueue.get(chatId)) {
      const timer = setTimeout(() => {
        this.queueTimers.delete(chatId);

        this.processQueuedResumes(chatId).catch(err => {
          console.error(
            '[Queue Error]:',
            aiService.maskSecrets(err.message)
          );
        });

      }, 1000);

      this.queueTimers.set(chatId, timer);

      return;
    }

    const queue = this.documentQueues.get(chatId) || [];

    this.documentQueues.delete(chatId);

    const statusMsg = this.queueStatusMsgs.get(chatId);

    this.queueStatusMsgs.delete(chatId);

    if (queue.length === 0) return;

    this.isProcessingQueue.set(chatId, true);

    const session = sessionManager.getSession(chatId);
    const previousState = session.state;

    sessionManager.setState(
      chatId,
      states.ANALYZING
    );

    const batchResults = [];
    const errors = [];

    try {
      for (let i = 0; i < queue.length; i++) {

        const {
          document,
          originalFileName
        } = queue[i];

        const countLabel = queue.length > 1
          ? ` (${i + 1} of ${queue.length})`
          : '';

        if (statusMsg) {
          try {
            await this.bot.editMessageText(
              `📄 Extracting ${originalFileName}${countLabel}...`,
              {
                chat_id: chatId,
                message_id: statusMsg.message_id
              }
            );
          } catch (e) {}
        }

        try {
          // 1. Download resume

          const { buffer, fileName } =
            await telegramService.downloadFile(
              this.bot,
              document.file_id,
              originalFileName
            );

          // 2. Extract resume text

          const rawText = await resumeParser.parseBuffer(
            buffer,
            fileName
          );

          // 3. Evaluate resume

          if (statusMsg) {
            try {
              await this.bot.editMessageText(
                `🤖 Evaluating ${fileName}${countLabel}...\n` +
                'Please wait.',
                {
                  chat_id: chatId,
                  message_id: statusMsg.message_id
                }
              );
            } catch (e) {}
          }

          const analysis = await aiService.analyzeResume(
            session.jobDescription,
            rawText,
            fileName
          );

          // Save only successfully analyzed resumes.

          sessionManager.addResume(chatId, {
            fileName,
            rawText
          });

          sessionManager.addAnalysis(
            chatId,
            analysis
          );

          batchResults.push(analysis);

        } catch (err) {
          const masked = aiService.maskSecrets(err.message);

          console.error(
            `[Resume Processing Error: ${originalFileName}]:`,
            masked
          );

          errors.push({
            fileName: originalFileName,
            error: masked
          });
        }
      }

      // Remove temporary progress message.

      if (statusMsg) {
        try {
          await this.bot.deleteMessage(
            chatId,
            statusMsg.message_id
          );
        } catch (e) {}
      }

      // All resumes failed.

      if (batchResults.length === 0) {
        sessionManager.setState(
          chatId,
          previousState === states.RESULTS
            ? states.RESULTS
            : states.WAITING_FOR_RESUME
        );

        if (errors.length > 0) {
          return await this.safeSendError(
            chatId,
            'Resume Processing Failed',
            errors[0].error
          );
        }

        return;
      }

      // Successfully analyzed resumes.

      sessionManager.setState(
        chatId,
        states.RESULTS
      );

      // Send one consolidated report.

      await this.sendConsolidatedReport(
        chatId,
        session
      );

      // Notify about failed files, if any.

      if (errors.length > 0) {
        const failedList = errors
          .map(e => `• ${e.fileName}: ${e.error}`)
          .join('\n');

        await this.safeSendMessage(
          chatId,
          '⚠️ Some resumes could not be processed:\n\n' +
          failedList
        );
      }

    } finally {
      this.isProcessingQueue.set(chatId, false);
    }
  }
}

module.exports = new BotController();