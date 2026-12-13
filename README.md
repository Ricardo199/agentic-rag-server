# Agentic RAG Server

A full-stack demonstration of retrieval-augmented generation with session memory, LangGraph-based orchestration, and Google Gemini.

![Agentic RAG demo](./screenshots/demo-ui.png)

## Overview

Agentic RAG Server combines a React chat interface with an Express API to answer questions using a local knowledge base. Each query is enriched with relevant context before it is sent to Gemini. The backend maintains conversation history in SQLite and uses LangGraph nodes to generate answers, suggested follow-up questions, and summaries.

## Features

- Session-based multi-turn conversations
- Keyword-based context retrieval from `data/info.txt`
- Grounded response generation with Google Gemini
- LangGraph orchestration with SQLite-backed memory
- Automatic follow-up question suggestions
- Conversation summaries
- Markdown rendering in the React interface
- CORS-enabled JSON API

## Architecture

```mermaid
flowchart LR
    UI[React + Vite UI] -->|POST /api/query| API[Express API]
    API --> Graph[LangGraph workflow]
    Graph --> Retrieve[Retrieve local context]
    Retrieve --> Memory[(SQLite chat memory)]
    Memory --> Generate[Gemini generation]
    Generate --> FollowUp[Follow-up and summary]
    FollowUp --> API
    API --> UI
```

The backend workflow performs these steps:

1. Receives a question and session ID.
2. Retrieves relevant lines from the local knowledge base.
3. Loads prior conversation turns for the session from SQLite.
4. Generates an answer with Gemini.
5. Saves the turn to SQLite.
6. Generates suggested follow-up questions and a summary.
7. Returns the complete result to the React client.

## Tech Stack

| Area | Technology |
|---|---|
| Frontend | React 19, Vite, React Bootstrap, React Markdown |
| Backend | Node.js, Express 5 |
| AI orchestration | LangGraph.js, Google Gemini |
| Memory | SQLite |
| Validation and state | Zod |

## Project Structure

```text
.
├── agentic-rag-server/
│   ├── basicGraph.js       # LangGraph workflow and SQLite memory
│   ├── server.js           # Express API server
│   ├── agenticRag.js       # Alternate RAG server implementation
│   ├── data/
│   │   ├── info.txt        # Knowledge base
│   │   └── faq.txt         # Additional sample knowledge
│   ├── utils/
│   │   └── cosineSimilarity.js
│   └── package.json
├── agentic-rag-ui/
│   ├── src/
│   │   └── App.jsx         # Chat interface
│   └── package.json
└── screenshots/
    └── demo-ui.png
```

## Prerequisites

- Node.js 20 or later
- npm
- A Google Gemini API key

## Getting Started

### 1. Clone the repository

```bash
git clone https://github.com/Ricardo199/agentic-rag-server.git
cd agentic-rag-server
```

### 2. Configure the backend

```bash
cd agentic-rag-server
npm install
cp .env.example .env
```

Set `GEMINI_API_KEY` in `.env`:

```dotenv
GEMINI_API_KEY=your_gemini_api_key
PORT=5000
```

Create a key in [Google AI Studio](https://aistudio.google.com/apikey).

### 3. Start the backend

```bash
npm start
```

The API will be available at `http://localhost:5000`.

### 4. Start the frontend

Open a second terminal:

```bash
cd agentic-rag-ui
npm install
npm run dev
```

Open `http://localhost:5173`.

## API

### `POST /api/query`

Generates an answer for a question and stores the conversation turn in SQLite.

**Request**

```json
{
  "question": "What is agentic RAG?",
  "sessionId": "session-example"
}
```

**Response**

```json
{
  "success": true,
  "question": "What is agentic RAG?",
  "sessionId": "session-example",
  "answer": "Generated answer",
  "followUp": "Suggested follow-up question",
  "summary": "Conversation summary"
}
```

**Status codes**

| Code | Meaning |
|---|---|
| `200` | Query processed successfully |
| `400` | Missing question or session ID |
| `500` | Gemini or workflow execution failed |

## Knowledge Base

Add or replace source material in `agentic-rag-server/data/info.txt`. The backend currently retrieves the most relevant non-empty lines using keyword matching. Line content is loaded once at server startup, so restart the backend after changing the knowledge base.

For production use, replace the keyword retriever with embeddings and a vector database, and add content chunking and source metadata.

## Available Commands

Run these commands from `agentic-rag-server`:

| Command | Purpose |
|---|---|
| `npm start` | Start the Express server |
| `npm run dev` | Start the server with Nodemon |

Run these commands from `agentic-rag-ui`:

| Command | Purpose |
|---|---|
| `npm run dev` | Start the Vite development server |
| `npm run build` | Create a production frontend build |
| `npm run lint` | Run ESLint |
| `npm run preview` | Preview the production build |

## Troubleshooting

- **Missing API key:** Confirm `GEMINI_API_KEY` is present in `agentic-rag-server/.env`.
- **Port already in use:** Change `PORT` in `.env` or stop the process using port `5000`.
- **UI cannot reach the backend:** Confirm the server is running on `http://localhost:5000` and that CORS is enabled.
- **Knowledge changes are not visible:** Restart the backend after editing `data/info.txt`.
- **SQLite issues:** The server creates `chat_memory.db` automatically in the backend working directory.

## Security

Never commit `.env` files or API keys. The repository ignores environment files and SQLite databases. Before deploying publicly, add authentication, rate limiting, input limits, and stricter CORS configuration.

## Contributing

Contributions are welcome.

1. Fork the repository.
2. Create a descriptive feature branch.
3. Keep changes focused and document any configuration changes.
4. Run the frontend build and lint checks.
5. Open a pull request with a clear summary and test steps.

## License

This project does not currently declare a license. Add a license before reuse or redistribution outside your organization.
