
# 🎯 Telegram AI ATS Chatbot & Web Dashboard

An AI-powered Applicant Tracking System (ATS) that evaluates resumes against job descriptions through an interactive Telegram bot and a modern React analytics dashboard.

The system combines Large Language Models (LLMs) with deterministic weighted scoring to generate structured resume evaluations, skill-gap analysis, candidate comparisons, and actionable recommendations.

---

## ✨ Features

### 🤖 Telegram AI Chatbot

- Interactive conversational resume evaluation.
- Job description-based ATS analysis.
- Multiple resume uploads against a single job description.
- Detailed ATS scorecards.
- AI-powered follow-up conversations.
- Resume comparison within the same session.
- Formatted Telegram reports.

### 📊 Web Analytics Dashboard

- Real-time candidate analytics.
- Multi-candidate comparison.
- Interactive metric charts.
- Candidate search and filtering.
- Average ATS score tracking.
- Detailed candidate scorecard modal.
- Demo data preview.
- Responsive dark-themed interface.

### 🧠 AI-Powered Resume Analysis

- Skills matching.
- Keyword analysis.
- Experience evaluation.
- Education evaluation.
- Strength identification.
- Missing skills detection.
- Personalized improvement recommendations.
- Course suggestions.

### 📄 Document Processing

- PDF resume parsing.
- DOCX resume parsing.
- File validation.
- Text extraction.
- Multiple resume processing.

### 🔌 Flexible AI Integration

Compatible with OpenAI-style API providers:

- Groq
- OpenAI
- OpenRouter
- Ollama

The AI provider, model, and API endpoint can be configured through environment variables.

---

## 🛠️ Tech Stack

### Backend

- Node.js
- Express.js
- Telegram Bot API
- REST API

### Frontend

- React.js
- Vite
- CSS
- Interactive analytics charts

### AI & Document Processing

- OpenAI-compatible LLM APIs
- Groq
- pdf-parse
- Mammoth

### Development Tools

- Git
- GitHub
- npm
- dotenv

---

## 🎯 ATS Scoring Algorithm

The application uses a deterministic weighted scoring system.

| Evaluation Category | Weight |
|---------------------|--------|
| Skills Match | 40% |
| Keyword Match | 25% |
| Experience Match | 20% |
| Education Match | 15% |
| **Total** | **100%** |

### Score Calculation

```text
ATS Score =
(Skills Match × 0.40) +
(Keyword Match × 0.25) +
(Experience Match × 0.20) +
(Education Match × 0.15)
```

### Example Calculation

| Category | Score | Contribution |
|----------|-------|--------------|
| Skills | 35% | 14 |
| Keywords | 40% | 10 |
| Experience | 60% | 12 |
| Education | 90% | 13.5 |
| **Final Score** | | **49.5 ≈ 50** |

The AI evaluates individual categories, while the backend calculates the final weighted score.

---

## 📁 Project Structure

```text
ATS/
├── server.js
├── bot.js
├── package.json
├── .env.example
├── .gitignore
├── README.md
│
├── config/
│   └── atsConfig.js
│
├── services/
│   ├── atsEngine.js
│   ├── aiService.js
│   ├── resumeParser.js
│   └── telegramService.js
│
├── session/
│   └── sessionManager.js
│
├── utils/
│   └── formatResponse.js
│
└── frontend/
    ├── src/
    │   ├── App.jsx
    │   ├── main.jsx
    │   └── styles/
    │       └── Dashboard.css
    ├── package.json
    ├── vite.config.js
    └── index.html
```

---

## ⚙️ Installation

### Prerequisites

- Node.js
- npm
- Telegram Bot Token
- AI API Key

### 1. Clone the Repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
cd ATS
```

### 2. Install Backend Dependencies

```bash
npm install
```

### 3. Install Frontend Dependencies

```bash
cd frontend
npm install
cd ..
```

### 4. Configure Environment Variables

Create a `.env` file in the project root using `.env.example` as a reference.

```env
TELEGRAM_BOT_TOKEN=your_telegram_bot_token
AI_API_KEY=your_ai_api_key
AI_BASE_URL=https://api.groq.com/openai/v1
AI_MODEL=openai/gpt-oss-120b
PORT=3000
```

Never commit your `.env` file or expose your API credentials.

---

## 🚀 Running Locally

### Start Backend and Telegram Bot

```bash
npm start
```

Backend URL:

```text
http://localhost:3000
```

### Start React Dashboard

Open a separate terminal.

```bash
cd frontend
npm run dev
```

Frontend URL:

```text
http://localhost:5173
```

### Production Frontend Build

```bash
cd frontend
npm run build
cd ..
npm start
```

When configured to serve the frontend build, the dashboard is available through the Express server.

---

## 🤖 Telegram Bot Usage

### Available Commands

| Command | Description |
|---------|-------------|
| `/start` | Start the ATS chatbot |
| `/results` | View the latest ATS report |

### Evaluation Workflow

1. Open the Telegram bot.
2. Send `/start`.
3. Provide a job description.
4. Upload a PDF or DOCX resume.
5. Receive the ATS analysis report.
6. Upload additional resumes for comparison.
7. Ask follow-up questions.

### Example Follow-Up Questions

- What skills am I missing?
- How can I improve my ATS score?
- Suggest courses.
- What jobs can I apply for?
- Why did I get this score?
- Compare my resumes.

---

## 📈 Dashboard Features

The web dashboard provides a centralized view of candidate evaluations.

### Dashboard Overview

- Job description information.
- Total evaluated candidates.
- Average ATS score.
- Candidate performance comparison.
- Category-wise score analysis.

### Candidate Details

Select **View Details** to inspect:

- Overall ATS score.
- Skills match.
- Keyword match.
- Experience match.
- Education match.
- Matched skills.
- Missing skills.
- Strengths.
- Areas for improvement.
- Recommendations.

### Demo Mode

Use **Preview Demo Data** to explore the dashboard without uploading resumes.

---

## 📋 Sample ATS Report

```text
🎯 ATS ANALYSIS REPORT

🏆 Overall ATS Score
50 / 100

📊 Score Breakdown
Skills Match:       35%
Keyword Match:      40%
Experience Match:   60%
Education Match:    90%

Status: Needs Improvement

✅ Matched Skills
• Java
• Spring Boot
• MySQL

❌ Missing Skills
• Docker
• JUnit
• Hibernate
• Maven

🚀 Recommendations
• Improve Java project experience.
• Include relevant technical skills.
• Highlight testing and REST API development.
```

---

## 🔄 System Architecture

```text
Telegram User
     │
     ▼
Telegram Bot
     │
     ▼
Resume Parser
     │
     ▼
AI Analysis Service
     │
     ▼
Deterministic ATS Engine
     │
     ▼
Session Manager
     │
     ├── Telegram Report
     │
     └── Express REST API
                │
                ▼
         React Dashboard
```

---

## 🔐 Environment Variables

| Variable | Description |
|----------|-------------|
| `TELEGRAM_BOT_TOKEN` | Telegram Bot API token |
| `AI_API_KEY` | AI provider API key |
| `AI_BASE_URL` | AI provider API endpoint |
| `AI_MODEL` | Selected language model |
| `PORT` | Express server port |

---

## 🧪 Testing

### Telegram Bot

- [ ] Start the bot.
- [ ] Submit a job description.
- [ ] Upload a PDF resume.
- [ ] Upload a DOCX resume.
- [ ] Verify ATS score calculation.
- [ ] Test multiple resume evaluation.
- [ ] Test follow-up questions.
- [ ] Verify `/results`.

### Web Dashboard

- [ ] Verify dashboard loading.
- [ ] Verify candidate synchronization.
- [ ] Test candidate comparison.
- [ ] Test search and filters.
- [ ] Open candidate details.
- [ ] Verify chart rendering.
- [ ] Preview demo data.

---

## 🔒 Security & Privacy

- API credentials are configured through environment variables.
- Resume files are validated before processing.
- Sensitive API credentials are masked in error responses.
- Telegram messages include plain-text fallback handling.
- Resume information should be handled responsibly.

AI-generated evaluations are intended as decision-support tools, not definitive hiring decisions.

---

## 🔮 Future Improvements

- Persistent database integration.
- User authentication.
- Resume evaluation history.
- PDF report export.
- Advanced candidate ranking.
- Improved skill normalization.
- Multi-language resume support.
- Automated testing.
- Cloud deployment.

---

## ⚠️ Disclaimer

This project is developed for educational and portfolio purposes.

ATS scores are based on AI-generated evaluations and weighted calculations. Results may vary depending on the AI model and job description.

Human review is recommended for recruitment decisions.

---

## 📜 License

License to be determined.

---

## ⭐ Support

If you find this project useful, consider giving the repository a star.
