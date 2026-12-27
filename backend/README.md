# Telegram AI ATS Chatbot Backend

A complete, production-ready Telegram-based AI ATS (Applicant Tracking System) Chatbot backend built with Node.js, Express, and Telegram Bot API. It allows users to submit a Job Description (JD), upload multiple candidate resumes (PDF/DOCX), compute deterministic ATS match scores, generate structured AI critiques, and conduct conversational follow-up Q&A.

---

## ?? Features

- **Telegram Bot Interface:** Simple interactive conversational flow.
- **Multiple Resumes per JD:** Upload and evaluate multiple candidate resumes against a single Job Description in the same session.
- **Deterministic ATS Scoring:** Weighted algorithmic score calculation based on:
  - Skills Match: **40%**
  - Keyword Match: **25%**
  - Experience Match: **20%**
  - Education Match: **15%**
- **Document Parsing:** Native parsing for **PDF** (`pdf-parse`) and **DOCX** (`mammoth`).
- **OpenAI-Compatible LLM:** Works with OpenAI, Groq, OpenRouter, Together AI, Ollama, vLLM, etc.
- **Conversational Follow-Up:** Ask questions like:
  - _"What skills am I missing?"_
  - _"How can I improve my ATS score?"_
  - _"Suggest courses"_
  - _"What jobs can I apply for?"_
  - _"Why did I get this score?"_
  - _"Compare my resumes"_
- **Session Management:** Independent state machine per Telegram user.

---

## ?? Project Structure

```
backend/
+-- server.js               # Express application entry point
+-- bot.js                  # Telegram bot controller & event handlers
+-- package.json            # Node.js dependencies & scripts
+-- .env.example            # Environment variable template
+-- config/
¦   +-- atsConfig.js        # ATS scoring weights and settings
+-- services/
¦   +-- atsEngine.js        # Deterministic scoring calculation
¦   +-- aiService.js        # LLM integration & follow-up chat
¦   +-- resumeParser.js     # PDF & DOCX text extraction
¦   +-- telegramService.js  # Telegram file downloading & validation
+-- session/
¦   +-- sessionManager.js   # Per-user state and session manager
+-- utils/
¦   +-- formatResponse.js   # Telegram Markdown message formatter
+-- README.md               # Complete documentation
```

---

## ??? Installation & Setup

### 1. Navigate to the backend folder
```bash
cd backend
```

### 2. Install dependencies
```bash
npm install
```

### 3. Configure Environment Variables
Create a `.env` file in the `backend/` directory by copying `.env.example`:

```bash
cp .env.example .env
```

Edit `.env` with your credentials:

```env
# Server Port
PORT=3000

# 1. Telegram Bot Token (from @BotFather)
TELEGRAM_BOT_TOKEN=your_telegram_bot_token_here

# 2. OpenAI or OpenAI-Compatible API Key
AI_API_KEY=your_openai_or_compatible_api_key_here

# 3. LLM Base URL & Model Name
AI_BASE_URL=https://api.openai.com/v1
AI_MODEL=gpt-4o-mini
```

---

## ?? Where to Get the Keys & Tokens

### Telegram Bot Token (`TELEGRAM_BOT_TOKEN`)
1. Open Telegram and search for [@BotFather](https://t.me/BotFather).
2. Send `/newbot` and follow the instructions to name your bot and choose a username (e.g. `MyAtsCheckerBot`).
3. BotFather will provide an HTTP API token (e.g. `7123456789:AAHfkjdsf...`).
4. Paste this token into `backend/.env` as `TELEGRAM_BOT_TOKEN`.

### AI API Key (`AI_API_KEY`)
- **OpenAI:** Get your API key from [platform.openai.com](https://platform.openai.com).
- **Groq (Free & Fast):** Set `AI_BASE_URL=https://api.groq.com/openai/v1`, `AI_MODEL=llama-3.1-70b-versatile`, and paste your Groq API key into `AI_API_KEY`.
- **OpenRouter:** Set `AI_BASE_URL=https://openrouter.ai/api/v1` and paste your OpenRouter key into `AI_API_KEY`.
- **Local Ollama:** Set `AI_BASE_URL=http://localhost:11434/v1`, `AI_API_KEY=ollama`, and `AI_MODEL=llama3`.

---

## ?? Starting the Server

### Production / Standard Mode:
```bash
npm start
```

### Development Mode (with auto-reload):
```bash
npm run dev
```

When started, you will see:
```
==================================================
?? Telegram AI ATS Backend running on port 3000
?? Health check: http://localhost:3000/health
?? Status info:  http://localhost:3000/api/status
==================================================
?? [TelegramBot] Initialized and polling for Telegram messages...
```

---

## ?? Telegram Bot Flow & Usage

1. Open your bot in Telegram and send `/start`.
2. Send / paste the **Job Description**.
3. Upload one or more **Resumes** (PDF / DOCX files).
4. View the generated ATS evaluation scorecard and breakdown.
5. Ask any follow-up questions in natural language.
6. Use `/results` to view previous analyses, or `/reset` to start with a new Job Description.

---

## ?? ATS Score Weights Customization

You can customize the scoring weights at any time in `config/atsConfig.js`:

```javascript
weights: {
  skillsMatch: 0.40,     // 40%
  keywordMatch: 0.25,    // 25%
  experienceMatch: 0.20, // 20%
  educationMatch: 0.15   // 15%
}
```
