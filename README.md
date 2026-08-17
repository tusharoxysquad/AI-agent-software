# 🤖 AI Outbound Calling Platform

A production-ready AI Outbound Calling Platform built with the MERN stack (MongoDB, Express, React, Node.js) integrated with LiveKit AI Voice Agents, BullMQ, Redis, and real telephony providers.

---

## ✨ Features

- **Excel/CSV Import** — Upload spreadsheets, auto-detect columns, normalize phone numbers, remove duplicates
- **Campaign Management** — Create campaigns with custom AI prompts, configure calling hours, concurrency, retries
- **AI Voice Agent** — Real conversations using LiveKit Agents with OpenAI GPT-4o for LLM, STT, and TTS
- **Real Calling Pipeline** — Supports LiveKit SIP, Twilio, and Plivo for PSTN outbound calls
- **One-by-One Queue** — BullMQ-based calling queue ensures strict sequential or concurrent dialing
- **Live Dashboard** — Real-time stats via Socket.IO — call status, transcripts, outcomes
- **AI Outcomes** — Agent marks: INTERESTED, NOT_INTERESTED, CALL_BACK, QUALIFIED, etc.
- **Call Recording** — Optional S3 recording storage
- **Analytics** — Charts for calls over time, outcome distribution, campaign performance
- **Agent Test Mode** — Browser-based WebRTC testing without PSTN charges

---

## 🏗️ Architecture

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   React Frontend │───▶│  Express Backend │───▶│    MongoDB      │
│   (Vite + MUI)  │    │  (REST + WS)    │    │   (Data Store)  │
└─────────────────┘    └────────┬────────┘    └─────────────────┘
                                │
              ┌─────────────────┼─────────────────┐
              ▼                 ▼                 ▼
    ┌──────────────┐   ┌──────────────┐   ┌──────────────┐
    │     Redis    │   │    BullMQ    │   │   LiveKit    │
    │  (Sessions)  │   │  Call Queue  │   │  (AI Agent)  │
    └──────────────┘   └──────┬───────┘   └──────┬───────┘
                              │                  │
                     ┌────────▼──────┐   ┌───────▼───────┐
                     │  Call Worker  │   │  AI Agent Svc │
                     │ (Telephony)   │   │  (GPT-4o STT) │
                     └───────────────┘   └───────────────┘
```

---

## 🚀 Quick Start (Local Development)

### Prerequisites

- Node.js 20+
- MongoDB (local or Atlas)
- Redis (local or cloud)
- LiveKit account (for AI + WebRTC)
- Optional: Twilio/Plivo account (for real PSTN calls)

### 1. Clone and Install

```bash
# Install all dependencies
npm run install:all
```

### 2. Configure Environment Variables

```bash
# Backend
cp backend/.env.example backend/.env

# Frontend
cp frontend/.env.example frontend/.env

# AI Agent
cp agent/.env.example agent/.env
```

Fill in your credentials. See **Configuration** section below.

### 3. Start All Services

```bash
# Start backend, frontend, and AI agent simultaneously
npm run dev
```

Or run individually:

```bash
# Backend API (port 5000)
npm run server

# Frontend (port 5173)
npm run client

# AI Agent service
npm run agent
```

### 4. Open the App

Navigate to [http://localhost:5173](http://localhost:5173)

Register an account, then:
1. Create a Campaign
2. Upload contacts (Excel/CSV)
3. Configure your AI Agent prompt
4. Start the campaign!

---

## ⚙️ Configuration

### Backend (`backend/.env`)

```env
# Server
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:5173

# MongoDB
MONGO_URI=mongodb://localhost:27017/ai_calling

# Redis
REDIS_URL=redis://localhost:6379

# JWT
JWT_SECRET=your-super-secret-key-min-32-chars
JWT_EXPIRES_IN=7d

# LiveKit (required for AI agent)
LIVEKIT_URL=wss://your-project.livekit.cloud
LIVEKIT_API_KEY=APIxxxxxxxxxxxxxxxx
LIVEKIT_API_SECRET=your_livekit_api_secret

# AI Provider
AI_PROVIDER=openai                  # openai | local
OPENAI_API_KEY=sk-...
OPENAI_MODEL=gpt-4o

# Calling Mode
CALL_MODE=browser                   # browser | mock | telephony

# Telephony (required when CALL_MODE=telephony)
TELEPHONY_PROVIDER=livekit          # livekit | twilio | plivo
TELEPHONY_FROM_NUMBER=+91XXXXXXXXXX
TELEPHONY_SIP_TRUNK_ID=ST_xxxx      # LiveKit SIP trunk

# Twilio (if TELEPHONY_PROVIDER=twilio)
TWILIO_ACCOUNT_SID=ACxxxx
TWILIO_AUTH_TOKEN=xxxx
TWILIO_WEBHOOK_URL=https://your-domain.com/api/webhooks/telephony

# Call Defaults
CALL_CONCURRENCY=1
MAX_RETRIES=2
RETRY_DELAY_SECONDS=300
MAX_CALL_DURATION_SECONDS=300
DEFAULT_COUNTRY_CODE=IN

# Calling Hours
CALLING_START_TIME=09:00
CALLING_END_TIME=18:00
CALLING_TIMEZONE=Asia/Kolkata

# Recording (optional)
RECORD_CALLS=false
S3_BUCKET=your-recordings-bucket
S3_REGION=ap-south-1
S3_ACCESS_KEY=xxxx
S3_SECRET_KEY=xxxx

# Internal agent secret
BACKEND_API_SECRET=change-this-secret
```

### Frontend (`frontend/.env`)

```env
VITE_API_URL=http://localhost:5000/api
VITE_SOCKET_URL=http://localhost:5000
```

### AI Agent (`agent/.env`)

```env
LIVEKIT_URL=wss://your-project.livekit.cloud
LIVEKIT_API_KEY=APIxxxxxxxxxxxxxxxx
LIVEKIT_API_SECRET=your_livekit_api_secret

OPENAI_API_KEY=sk-...
OPENAI_MODEL=gpt-4o

BACKEND_API_URL=http://localhost:5000
BACKEND_API_SECRET=change-this-secret

NODE_ENV=development
```

---

## 🐳 Docker Deployment

```bash
# Copy and configure .env files first
cp backend/.env.example backend/.env
cp agent/.env.example agent/.env
# Edit both files with your credentials

# Start all services
docker-compose up --build -d

# View logs
docker-compose logs -f backend
docker-compose logs -f agent
```

Services:
- Frontend: [http://localhost:3000](http://localhost:3000)
- Backend API: [http://localhost:5000](http://localhost:5000)
- MongoDB: `localhost:27017`
- Redis: `localhost:6379`

---

## 📞 Call Modes

| Mode | Description | Use Case |
|------|-------------|----------|
| `browser` | WebRTC via LiveKit (no PSTN) | Local testing, demos |
| `mock` | Auto-completes calls without real phone | CI, development |
| `telephony` | Real PSTN calls via SIP/Twilio/Plivo | Production |

Set `CALL_MODE` in `backend/.env`.

---

## 🤖 AI Agent Configuration

The AI agent is built with `@livekit/agents` and uses:
- **STT**: OpenAI Whisper (via LiveKit)
- **LLM**: GPT-4o
- **TTS**: OpenAI TTS

### Agent Tools

The agent can call these tools during a conversation:

| Tool | Description |
|------|-------------|
| `end_call` | End the call (conversation complete, customer request, no response) |
| `mark_interested` | Mark customer as INTERESTED |
| `mark_not_interested` | Mark customer as NOT_INTERESTED |
| `schedule_followup` | Schedule a callback with preferred time |
| `save_customer_response` | Save key customer data (budget, timeline, etc.) |
| `request_human` | Request human agent takeover |

---

## 🧪 Testing

```bash
# Run backend unit tests
cd backend && npm test

# Run with coverage
cd backend && npm test -- --coverage
```

---

## 📁 Project Structure

```
ai-calling-platform/
├── backend/               # Express API + BullMQ workers
│   ├── src/
│   │   ├── controllers/   # Route controllers
│   │   ├── services/      # Business logic (campaign, call, contact)
│   │   ├── workers/       # BullMQ call worker
│   │   ├── models/        # Mongoose models
│   │   ├── routes/        # Express routes
│   │   ├── webhooks/      # LiveKit, Telephony, AI webhooks
│   │   ├── integrations/  # AI and telephony provider adapters
│   │   ├── utils/         # Phone utils, Excel parser, calling hours
│   │   └── socket/        # Socket.IO event emitters
│   └── Dockerfile
│
├── frontend/              # React + Vite + MUI
│   ├── src/
│   │   ├── pages/         # Dashboard, Campaigns, Calls, Analytics, etc.
│   │   ├── components/    # Shared UI components
│   │   ├── store/         # Redux Toolkit + RTK Query
│   │   ├── hooks/         # useSocket
│   │   └── utils/         # Formatters, constants
│   └── Dockerfile
│
├── agent/                 # LiveKit AI Voice Agent
│   ├── src/
│   │   ├── index.js       # Agent entrypoint (VoicePipelineAgent)
│   │   ├── tools/         # Function-calling tool definitions
│   │   ├── providers/     # AI provider integrations
│   │   └── utils/         # Logger
│   └── Dockerfile
│
└── docker-compose.yml     # Full stack orchestration
```

---

## 🔒 Security Notes

- Never commit `.env` files — they are `.gitignore`d
- JWT tokens expire in 7 days (configurable)
- Webhook signatures are verified (LiveKit HMAC)
- AI agent endpoints use `x-agent-secret` header
- All secrets managed via environment variables

---

## 📄 License

MIT
