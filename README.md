# Retrieve — AI-Powered Document Search & Chat

A full-stack RAG (Retrieval-Augmented Generation) app that lets you upload documents, index them with OpenAI embeddings, and search/chat with your knowledge base.

---

## Prerequisites

- **Node.js** v18+ installed
- **OpenAI API key** with access to `gpt-4o`, `gpt-4o-mini`, and `text-embedding-3-large`

---

## Quick Start

### 1. Set your OpenAI API key

Edit `backend/.env` and replace the placeholder:

```
OPENAI_API_KEY=sk-your-actual-key-here
PORT=3001
```

### 2. Start the backend

```bash
cd backend
npm start
```

You should see: `🚀 Retrieve backend running on http://localhost:3001`

### 3. Start the frontend

Open a **second terminal**:

```bash
cd frontend
npm start
```

React will open automatically at **http://localhost:3000**

---

## How to Use

### Upload Documents

1. Click **Upload** in the top nav
2. Drag & drop files or click to browse
3. Click **Upload** — the app will process, chunk, and embed the content
4. Supported formats:
   | Format | What happens |
   |--------|-------------|
   | **PDF** | Text extracted, chunked, and embedded |
   | **Images** (JPG, PNG, etc.) | Captioned + OCR'd by GPT-4o Vision, then embedded |
   | **Text** (TXT, MD) | Chunked and embedded |
   | **Excel** (XLSX, CSV) | Tables converted to text, chunked, and embedded |

### Search Documents

1. Click **Search** in the top nav
2. Type any question in the search box (e.g., *"What are the key findings?"*)
3. Press Enter or click Search
4. You'll see:
   - **AI Answer** — a generated answer based only on your documents
   - **Source Results** — the actual chunks that were retrieved, with similarity scores
   - **Related Images** — any matching image results

### Image Search

1. On the Search page, click the **Image Search** tab
2. Upload an image
3. The app will describe the image, convert it to an embedding, and find similar content in your documents

### Chat with Documents

1. Click **Chat** in the top nav
2. Type messages like a conversation
3. The AI remembers your chat history for follow-up questions
4. Sources are shown below each answer

---

## Architecture

```
frontend/  (React, port 3000)
├── Upload page → POST /api/upload
├── Search page → POST /api/search
├── Chat page   → POST /api/chat
└── Image search → POST /api/search/image

backend/   (Express, port 3001)
├── Ingestion: file → detect type → extract → chunk → embed → store
├── Retrieval: query → embed → hybrid vector+keyword search → rerank
├── Generation: top results → GPT-4o → answer
└── Vector store: local JSON file (backend/data/vectors.json)
```

---

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/upload` | Upload & process a single file |
| POST | `/api/upload/batch` | Upload multiple files |
| POST | `/api/search` | Text search with AI answer |
| POST | `/api/chat` | Chat with conversation history |
| POST | `/api/search/image` | Search by uploading an image |
| GET | `/api/documents` | List all indexed documents |
| DELETE | `/api/documents/:filename` | Remove a document from the index |
| GET | `/api/stats` | Get index statistics |
| GET | `/api/health` | Health check |

---

## Configuration

| Variable | Default | Description |
|----------|---------|-------------|
| `OPENAI_API_KEY` | — | **Required.** Your OpenAI API key |
| `PORT` | `3001` | Backend port |

---

## Costs

The app calls OpenAI APIs when you:
- **Upload** a file → embeddings (`text-embedding-3-large`) + image description (`gpt-4o`) for images
- **Search** → 1 embedding call + 1 reranking call (`gpt-4o-mini`) + 1 answer generation (`gpt-4o`)
- **Chat** → same as search per message

Typical cost per search: ~$0.01–0.05 depending on context size.

---

## Troubleshooting

| Problem | Solution |
|---------|----------|
| "Upload failed" | Check that `OPENAI_API_KEY` in `backend/.env` is valid |
| Backend won't start | Run `cd backend && npm install` first |
| Frontend won't start | Run `cd frontend && npm install` first |
| No results found | Upload some documents first via the Upload page |
| Slow processing | Large PDFs take time to embed; the API batches 20 chunks at a time |
