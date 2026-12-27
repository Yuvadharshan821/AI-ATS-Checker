/**
 * Telegram Bot Controller
 * Manages commands, file uploads, state transitions, and conversational follow-ups.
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
  }

  /**
   * Initialize the Telegram Bot instance with polling
   */
  init() {
    const token = process.env.TELEGRAM_BOT_TOKEN;
    if (!token || token === 'your_telegram_bot_token_here') {
      console.warn('?? [TelegramBot] TELEGRAM_BOT_TOKEN is missing in .env! Bot will not start polling until a valid token is set.');
      return null;
    }

    this.bot = new TelegramBot(token, { polling: true });

    console.log('?? [TelegramBot] Initialized and polling for Telegram messages...');

    this.registerHandlers();

    this.bot.on('polling_error', (error) => {
      console.error('? [TelegramBot] Polling Error:', error.message);
    });

    return this.bot;
  }

  /**
   * Register all command, text, and document handlers
   */
  registerHandlers() {
    const bot = this.bot;

    // /start command
    bot.onText(/\/start/, async (msg) => {
      const chatId = msg.chat.id;
      sessionManager.resetSession(chatId);
      sessionManager.setState(chatId, states.WAITING_FOR_JD);

      const welcomeMsg = `?? *Welcome to the AI ATS Chatbot!*

I help you match resumes against Job Descriptions, calculate deterministic ATS scores, identify missing keywords, and suggest tailored improvements.

?? *Step 1:* Please send or paste the *Job Description (JD)*.`;

      await bot.sendMessage(chatId, welcomeMsg, { parse_mode: 'Markdown' });
    });

    // /reset command
    bot.onText(/\/reset/, async (msg) => {
      const chatId = msg.chat.id;
      sessionManager.resetSession(chatId);
      sessionManager.setState(chatId, states.WAITING_FOR_JD);

      const resetMsg = `?? *Session Reset!*

All previous Job Descriptions, resumes, and analyses have been cleared.

?? *Please send a new Job Description to get started.*`;

      await bot.sendMessage(chatId, resetMsg, { parse_mode: 'Markdown' });
    });

    // /results command
    bot.onText(/\/results/, async (msg) => {
      const chatId = msg.chat.id;
      const session = sessionManager.getSession(chatId);

      if (!session.analyses || session.analyses.length === 0) {
        return bot.sendMessage(chatId, '?? No resume analyses found yet. Send a Job Description and upload a resume first!', { parse_mode: 'Markdown' });
      }

      if (session.analyses.length === 1) {
        const report = formatResponse.formatAnalysis(session.analyses[0], 1, 1) + formatResponse.getFollowUpHints();
        return bot.sendMessage(chatId, report, { parse_mode: 'Markdown' });
      } else {
        const comparison = formatResponse.formatComparison(session.analyses);
        return bot.sendMessage(chatId, comparison, { parse_mode: 'Markdown' });
      }
    });

    // /help command
    bot.onText(/\/help/, async (msg) => {
      const chatId = msg.chat.id;
      const helpMsg = `?? *AI ATS Chatbot Help & Guide*

*Available Commands:*
• /start - Start a new ATS session
• /reset - Clear JD, resumes & start over
• /results - View latest ATS scorecard / comparison
• /help - View this guide

*How it works:*
1. Send the *Job Description*.
2. Upload one or more *Resumes* (.pdf / .docx).
3. Receive a comprehensive ATS score, skill breakdown, and suggestions.
4. Ask any follow-up questions:
   - _"What skills am I missing?"_
   - _"How can I improve my ATS score?"_
   - _"Suggest courses"_
   - _"What jobs can I apply for?"_
   - _"Why did I get this score?"_
   - _"Compare my resumes"_`;

      await bot.sendMessage(chatId, helpMsg, { parse_mode: 'Markdown' });
    });

    // Handle incoming documents (Resumes)
    bot.on('document', async (msg) => {
      await this.handleDocument(msg);
    });

    // Handle generic text messages (JD & follow-up Q&A)
    bot.on('message', async (msg) => {
      // Ignore commands and documents handled elsewhere
      if (!msg.text || msg.text.startsWith('/') || msg.document) {
        return;
      }
      await this.handleText(msg);
    });
  }

  /**
   * Handle text messages (JD submission or follow-up chat)
   */
  async handleText(msg) {
    const chatId = msg.chat.id;
    const text = msg.text.trim();
    const session = sessionManager.getSession(chatId);

    // State 1: WAITING_FOR_JD
    if (session.state === states.WAITING_FOR_JD) {
      if (text.length < 30) {
        return this.bot.sendMessage(
          chatId,
          '?? *The Job Description seems too short.*\nPlease provide a detailed Job Description with requirements, responsibilities, and skills.',
          { parse_mode: 'Markdown' }
        );
      }

      sessionManager.setJobDescription(chatId, text);

      const promptResumeMsg = `? *Job Description received and saved!*

?? *Step 2:* Now upload one or more resumes as files (*.pdf* or *.docx*).
You can send multiple resumes one after another to compare them!`;

      return this.bot.sendMessage(chatId, promptResumeMsg, { parse_mode: 'Markdown' });
    }

    // State 2: WAITING_FOR_RESUME
    if (session.state === states.WAITING_FOR_RESUME) {
      return this.bot.sendMessage(
        chatId,
        '?? *Please upload your resume file (.pdf or .docx).*\n\n_If you wish to update the Job Description instead, use /reset._',
        { parse_mode: 'Markdown' }
      );
    }

    // State 3: ANALYZING
    if (session.state === states.ANALYZING) {
      return this.bot.sendMessage(
        chatId,
        '? *Currently analyzing your resume...*\nPlease wait a moment for the results.',
        { parse_mode: 'Markdown' }
      );
    }

    // State 4: RESULTS (Follow-up conversation)
    if (session.state === states.RESULTS) {
      // Handle special follow-up keywords directly
      const lower = text.toLowerCase();

      if (lower.includes('compare my resumes') || lower.includes('compare resumes')) {
        if (session.analyses.length > 1) {
          const comparison = formatResponse.formatComparison(session.analyses);
          return this.bot.sendMessage(chatId, comparison, { parse_mode: 'Markdown' });
        }
      }

      // Send typing indicator
      await this.bot.sendChatAction(chatId, 'typing');

      try {
        sessionManager.addChatMessage(chatId, 'user', text);
        const aiReply = await aiService.handleFollowUp(session, text);
        sessionManager.addChatMessage(chatId, 'assistant', aiReply);

        return this.sendSafeMessage(chatId, aiReply);
      } catch (err) {
        console.error('? [FollowUp Error]:', err.message);
        return this.bot.sendMessage(
          chatId,
          `? *Error:* ${err.message}\n\nPlease try again or verify your AI API configuration.`,
          { parse_mode: 'Markdown' }
        );
      }
    }
  }

  /**
   * Handle uploaded resume document
   */
  async handleDocument(msg) {
    const chatId = msg.chat.id;
    const document = msg.document;
    const session = sessionManager.getSession(chatId);

    // Validate that we have a JD
    if (!session.jobDescription) {
      sessionManager.setState(chatId, states.WAITING_FOR_JD);
      return this.bot.sendMessage(
        chatId,
        '?? *Please provide a Job Description first!*\nPaste the Job Description text in the chat.',
        { parse_mode: 'Markdown' }
      );
    }

    const originalFileName = document.file_name || 'resume.pdf';
    const statusMsg = await this.bot.sendMessage(
      chatId,
      `?? *Downloading and processing* \`${originalFileName}\`...?`,
      { parse_mode: 'Markdown' }
    );

    const previousState = session.state;
    sessionManager.setState(chatId, states.ANALYZING);

    try {
      // 1. Download file
      const { buffer, fileName } = await telegramService.downloadFile(this.bot, document.file_id, originalFileName);

      // 2. Parse text from buffer
      await this.bot.editMessageText(
        `?? *Extracting text from* \`${fileName}\`...?`,
        { chat_id: chatId, message_id: statusMsg.message_id, parse_mode: 'Markdown' }
      );
      const rawText = await resumeParser.parseBuffer(buffer, fileName);

      // 3. Save resume into session
      sessionManager.addResume(chatId, { fileName, rawText });

      // 4. Send AI evaluation status
      await this.bot.editMessageText(
        `?? *Evaluating with AI ATS against Job Description* (\`${fileName}\`)...?`,
        { chat_id: chatId, message_id: statusMsg.message_id, parse_mode: 'Markdown' }
      );

      // 5. Analyze with AI
      const analysis = await aiService.analyzeResume(session.jobDescription, rawText, fileName);
      sessionManager.addAnalysis(chatId, analysis);

      // 6. Delete status message
      try {
        await this.bot.deleteMessage(chatId, statusMsg.message_id);
      } catch (e) {
        // Non-critical if message deletion is disallowed
      }

      // 7. Format and send result
      const resumeIndex = session.resumes.length;
      const formattedReport = formatResponse.formatAnalysis(analysis, resumeIndex, session.resumes.length) +
        formatResponse.getFollowUpHints();

      await this.sendSafeMessage(chatId, formattedReport);

      // If multiple resumes now exist, also prompt comparison
      if (session.resumes.length > 1) {
        const comparePrompt = `?? *You now have ${session.resumes.length} resumes evaluated!* Type *"Compare my resumes"* to see ranking.`;
        await this.bot.sendMessage(chatId, comparePrompt, { parse_mode: 'Markdown' });
      }

    } catch (err) {
      console.error('? [Resume Processing Error]:', err.message);
      sessionManager.setState(chatId, previousState === states.RESULTS ? states.RESULTS : states.WAITING_FOR_RESUME);
      
      try {
        await this.bot.deleteMessage(chatId, statusMsg.message_id);
      } catch (e) {}

      return this.bot.sendMessage(
        chatId,
        `? *Resume Processing Failed:* ${err.message}\n\nPlease verify the file and try again.`,
        { parse_mode: 'Markdown' }
      );
    }
  }

  /**
   * Safely send long messages within Telegram 4096 char bounds
   */
  async sendSafeMessage(chatId, text) {
    if (text.length <= 4000) {
      return await this.bot.sendMessage(chatId, text, { parse_mode: 'Markdown' });
    }

    const chunks = [];
    let current = '';
    const lines = text.split('\n');

    for (const line of lines) {
      if ((current + line).length > 3800) {
        chunks.push(current);
        current = line + '\n';
      } else {
        current += line + '\n';
      }
    }
    if (current.trim()) chunks.push(current);

    for (const chunk of chunks) {
      await this.bot.sendMessage(chatId, chunk, { parse_mode: 'Markdown' });
    }
  }
}

module.exports = new BotController();
