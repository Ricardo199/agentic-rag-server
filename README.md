# 🧠 Agentic RAG

A full-stack **Agentic Retrieval-Augmented Generation (RAG)** application that combines semantic document retrieval, multi-step AI reasoning, and persistent conversation memory — all wrapped in a clean, chat-style UI.

![Agentic RAG Demo](./screenshots/demo-ui.png)

---

## ✨ Features

- **Multi-turn chat** — session-scoped conversation history backed by SQLite
- **Agentic graph pipeline** — LangGraph.js powers a `generate → summarize` state machine for structured, multi-step reasoning
- **Keyword-based retrieval** — relevant passages from your knowledge base are injected into every prompt for grounded, factual responses
- **Follow-up suggestions** — the model automatically proposes follow-up questions after each answer; click any to continue the conversation
- **Conversation summaries** — each response is automatically condensed into a brief summary card
- **Markdown rendering** — rich formatted output rendered natively in the UI
- **Graceful degradation** — exponential-backoff retries and fallback paths keep the app responsive under API pressure

---

## 🏗️ Architecture

```
┌──────────────────────────────────────────────────────────────┐
│  React UI (Vite + React Bootstrap)                           │
│  - Chat interface  - Markdown rendering  - Follow-up buttons │
└─────────────────────────┬────────────────────────────────────┘
                          │  POST /api/query
┌─────────────────────────▼────────────────────────────────────┐
│  Express.js Server                                           │
│  - Request validation  - CORS  - LangGraph invocation        │
└─────────────────────────┬────────────────────────────────────┘
                          │
┌─────────────────────────▼────────────────────────────────────┐
│  LangGraph Pipeline                                          │
│                                                              │
│  START → [generate] → [summarize] → END                      │
│                                                              │
│  generate:                                                   │
│    1. Keyword retrieval from data/info.txt                   │
│    2. Load SQLite chat history for session                   │
│    3. Build context-aware prompt                             │
│    4. Call Gemini (with retry/fallback)                      │
│    5. Save Q&A to SQLite memory                              │
│    6. Generate suggested follow-up questions                 │
│                                                              │
│  summarize:                                                  │
│    7. Condense the answer into 2-3 sentences                 │
└─────────────────────────┬────────────────────────────────────┘
                          │
          ┌───────────────┴──────────────┐
          │  Google Gemini API           │
          │  (generation + follow-ups)   │
          └──────────────────────────────┘
```

---

## 🛠️ Tech Stack

| Layer       | Technology                              |
|-------------|-----------------------------------------|
| Frontend    | React 19, React Bootstrap 5, Vite       |
| Backend     | Node.js, Express.js 5                   |
| AI Pipeline | LangGraph.js, Google Generative AI SDK  |
| LLM         | Google Gemini                           |
| Memory      | SQLite (via `sqlite` + `sqlite3`)       |
| Retrieval   | Keyword matching (cosine similarity util included) |
| Rendering   | `react-markdown`                        |

---

## 📁 Project Structure

```
agentic-rag-server/      ← Express.js backend
├── server.js            ← HTTP entry point
├── basicGraph.js        ← LangGraph pipeline (generate + summarize)
├── agenticRag.js        ← Standalone agentic RAG server (embedding-based)
├── utils/
│   └── cosineSimilarity.js
├── data/
│   └── info.txt         ← Knowledge base (swap out for your own content)
└── package.json

agentic-rag-ui/          ← React Vite frontend
├── src/
│   └── App.jsx          ← Chat UI component
└── package.json

screenshots/
└── demo-ui.png
```

---

## 🚀 Getting Started

### Prerequisites

- Node.js ≥ 18
- A [Google AI Studio](https://aistudio.google.com/) API key with access to Gemini

### 1. Clone the repository

```bash
git clone https://github.com/Ricardo199/agentic-rag-server.git
cd agentic-rag-server
```

### 2. Start the backend

```bash
cd agentic-rag-server
npm install
```

Create a `.env` file:

```env
GEMINI_API_KEY=your_api_key_here
```

```bash
npm start          # production
# or
npm run dev        # development (nodemon watch mode)
```

The backend starts on **http://localhost:5000**.

### 3. Start the frontend

```bash
cd ../agentic-rag-ui
npm install
npm run dev
```

The frontend starts on **http://localhost:5173**.

---

## 🔌 API Reference

### `POST /api/query`

Submit a question and receive a grounded, agentic response.

**Request body**

```json
{
  "question": "What is agentic RAG?",
  "sessionId": "session_abc123"
}
```

**Response**

```json
{
  "success": true,
  "question": "What is agentic RAG?",
  "sessionId": "session_abc123",
  "answer": "...",
  "followUp": "...",
  "summary": "..."
}
```

---

## 📚 Customizing the Knowledge Base

Replace `agentic-rag-server/data/info.txt` with your own domain content. Each non-empty line is treated as an independently retrievable passage. The retrieval logic ranks passages by keyword overlap with the incoming question and injects the top matches into the prompt.

---

## 🔄 RAG Workflow

```mermaid
flowchart TD
    A[User submits question] --> B[Keyword retrieval from info.txt]
    B --> C[Load SQLite session history]
    C --> D[Build context-aware prompt]
    D --> E[Gemini generates answer]
    E --> F[Save Q&A to SQLite]
    F --> G[Generate follow-up questions]
    G --> H[Summarize answer]
    H --> I[Return to UI]
    I --> J{User clicks a follow-up?}
    J -- Yes --> A
    J -- No --> K[Done]
```

---

## 📄 License

[ISC](https://opensource.org/licenses/ISC)
