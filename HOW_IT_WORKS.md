# How Retrieve Works — Technical Guide

This document explains the complete data flow: how documents and images are uploaded, processed into vector embeddings, stored, and later queried.

---

## Part 1: Ingestion — How Documents Are Processed

When you upload a file (via the UI or bulk-import script), it goes through the following pipeline:

```
┌──────────┐    ┌─────────────┐    ┌──────────────┐    ┌───────────┐    ┌──────────────┐
│  Upload  │ →  │ Detect Type │ →  │   Extract    │ →  │  Embed    │ →  │    Store     │
│  File    │    │ PDF/Img/Txt │    │   Content    │    │ (OpenAI)  │    │ Vector DB    │
└──────────┘    └─────────────┘    └──────────────┘    └───────────┘    └──────────────┘
```

### Step 1: File Upload

- User sends file via `POST /api/upload`
- Backend saves it to `backend/uploads/` with a timestamp prefix
- The file's extension determines the processing path

### Step 2: Detect File Type

```
.pdf           → PDF processor
.jpg .png etc  → Image processor
.txt .md .doc  → Text processor
.xlsx .csv     → Excel processor
```

Code: `detectFileType()` in `processor.js`

---

### Step 3A: Text Document Processing (TXT, MD, DOC)

```
Raw text file
    │
    ▼
Read file as UTF-8 string
    │
    ▼
Semantic chunking (split by sentences)
    │  • Max chunk size: 800 characters
    │  • Overlap between chunks: 200 characters
    │  • Sentences are kept whole (split at .!?)
    ▼
["chunk 1 text...", "chunk 2 text...", "chunk 3 text..."]
    │
    ▼
Batch embed via OpenAI (20 chunks at a time)
    │  • Model: text-embedding-3-large
    │  • Each chunk → 3072-dimension vector
    ▼
Store each chunk as a record in vector DB
```

**Each stored record contains:**
```json
{
  "id": "uuid",
  "embedding": [0.012, -0.034, ...],      // 3072 floats
  "content_text": "The actual chunk text...",
  "modality": "text",
  "source_file": "1740576000_report.txt",
  "page_number": null,
  "image_url": null,
  "metadata": {
    "type": "text_file",
    "chunk_index": 0,
    "total_chunks": 12
  }
}
```

---

### Step 3B: PDF Processing

```
PDF file
    │
    ▼
pdf-parse extracts all text
    │
    ▼
Same chunking as text files (800 char chunks, 200 overlap)
    │
    ▼
Batch embed all chunks → text-embedding-3-large
    │
    ▼
Store with modality: "text", approximate page numbers
```

Page numbers are estimated from chunk position since `pdf-parse` extracts all text as one string.

---

### Step 3C: Image Processing ⭐

This is the most interesting part. Images can't be embedded directly as text, so we convert them to a text representation first.

```
Image file (.jpg, .png, etc.)
    │
    ▼
Read as base64 string
    │
    ▼
Send to GPT-4o Vision with this prompt:
    │  "Provide:
    │   1) A short caption (one sentence)
    │   2) A detailed description of what you see
    │   3) Any visible text (OCR)"
    ▼
GPT-4o returns JSON:
    │  {
    │    "caption": "A network topology diagram showing three servers",
    │    "description": "The image shows a network diagram with three server 
    │                    nodes connected via switches. Labels indicate...",
    │    "ocr_text": "Server-A  192.168.1.1  Server-B  192.168.1.2"
    │  }
    ▼
Combine all three into one searchable string:
    │  caption + "\n" + description + "\n" + ocr_text
    ▼
Embed that combined text → text-embedding-3-large → 3072-dim vector
    ▼
Store as one record with modality: "image"
```

**The stored record looks like:**
```json
{
  "id": "uuid",
  "embedding": [0.012, -0.034, ...],
  "content_text": "A network topology diagram showing three servers\nThe image shows...\nServer-A 192.168.1.1...",
  "modality": "image",
  "source_file": "1740576000_diagram.png",
  "image_url": "/uploads/1740576000_diagram.png",
  "metadata": {
    "type": "image",
    "caption": "A network topology diagram showing three servers",
    "description": "The image shows a network diagram with...",
    "ocr_text": "Server-A  192.168.1.1  Server-B  192.168.1.2"
  }
}
```

**Key insight:** Images become searchable by text because their caption/description/OCR are embedded as vectors. When a user searches "network diagram", that query embeds close to the image's description vector.

---

### Step 3D: Excel Processing

```
Excel/CSV file
    │
    ▼
Read each sheet with xlsx library
    │
    ▼
Convert to text: "Header1: value1, Header2: value2, ..."
    │
    ▼
Chunk the text → Embed → Store with modality: "table"
```

---

## Part 2: How the Vector Database Works

The vector store is a JSON file at `backend/data/vectors.json`. It holds all records in memory.

### Storage format
```json
[
  { "id": "...", "embedding": [...], "content_text": "...", "modality": "text", ... },
  { "id": "...", "embedding": [...], "content_text": "...", "modality": "image", ... },
  ...
]
```

### Cosine similarity
To compare two vectors, we compute:

```
similarity = (A · B) / (|A| × |B|)
```

Result ranges from -1 to 1. Higher = more similar. A query embedding and a chunk embedding with cosine similarity of 0.85+ generally means strong relevance.

---

## Part 3: How a Query Works

When a user types a search query, this happens:

```
┌─────────────┐    ┌───────────┐    ┌──────────────┐    ┌──────────┐    ┌──────────────┐    ┌──────────┐
│ User types  │ →  │  Embed    │ →  │   Hybrid     │ →  │ Rerank   │ →  │  Generate    │ →  │ Display  │
│ "query..."  │    │  query    │    │   Search     │    │ (LLM)    │    │  Answer      │    │ Results  │
└─────────────┘    └───────────┘    └──────────────┘    └──────────┘    └──────────────┘    └──────────┘
```

### Step 1: Query Embedding

```
User query: "What errors appear on the dashboard?"
    │
    ▼
OpenAI text-embedding-3-large
    │
    ▼
Query vector: [0.045, -0.012, 0.078, ...]  (3072 dimensions)
```

### Step 2: Hybrid Search

Two scores are computed for every record in the vector store:

**Vector score (70% weight):**
```
cosine_similarity(query_embedding, record_embedding)
```

**Keyword score (30% weight):**
```
Count how many query words appear in record's content_text
keyword_score = matching_words / total_query_words
```

**Combined:**
```
final_score = 0.7 × vector_score + 0.3 × keyword_score
```

Results are sorted by `final_score` descending. Top 20 returned.

### Step 3: Reranking

The top 10 results are sent to `gpt-4o-mini` with this prompt:

```
"Given this query and these passages, rate each passage's 
 relevance on a scale of 0.0 to 1.0"
```

GPT returns scores like `[0.95, 0.82, 0.3, 0.1, ...]` and results are re-sorted.

### Step 4: Answer Generation

The top 8 results (after reranking) are assembled into a context block:

```
[Source 1: report.txt, Type: text]
The dashboard showed 3 critical errors in the monitoring panel...

---

[Source 2: dashboard_screenshot.png, Type: image]
A monitoring dashboard showing error spikes and temperature warning
[Image: /uploads/1740576000_dashboard_screenshot.png]

---

[Source 3: logs.xlsx, Type: table]
Sheet: Errors  Headers: Time | Level | Message ...
```

This context is sent to `gpt-4o` with the system prompt:

```
"Answer based ONLY on the provided context. 
 Cite sources using [Source N] notation.
 Include image references if useful."
```

### Step 5: Response

The backend returns:
```json
{
  "answer": "Based on the monitoring data, three critical errors appeared...[Source 1][Source 2]",
  "results": [...top 10 chunks with scores...],
  "sources": ["report.txt", "dashboard_screenshot.png"],
  "images": [{"url": "/uploads/...", "caption": "..."}],
  "confidence": 0.87
}
```

---

## Part 4: Image Search vs Text Search

Both modes work the same way under the hood — the only difference is a **filter**.

| Mode | What happens |
|------|-------------|
| **Text Search** | Query embeds → search ALL records → show text + images |
| **Image Search** | Query embeds → search only `modality: "image"` records → show matching images |

Example: User types "network diagram" in Image Search mode:
1. "network diagram" → embedding vector
2. Vector compared against only image records
3. The image whose GPT-4o description is closest to "network diagram" ranks highest
4. User sees the actual image with its caption

---

## Summary Diagram

```
                        INGESTION
                        ─────────
                    ┌─── PDF ──── extract text ──── chunk ───┐
                    │                                         │
  Upload ──────────┼─── Image ── GPT-4o Vision ── caption ──┼── Embed ── Store
                    │             + description + OCR         │   (text-embedding
                    ├─── Text ─── read ────────── chunk ───┤    -3-large)
                    │                                         │
                    └─── Excel ── tables→text ──── chunk ───┘


                        RETRIEVAL
                        ─────────
                                     ┌── Vector similarity (70%)
  Query ── Embed ── Hybrid search ──┤                            ── Rerank ── GPT-4o ── Answer
                                     └── Keyword match (30%)        (gpt-4o    generates
                                                                      -mini)    response
```

---

## Part 5: Advanced Retrieval Techniques — What We Use and What We Don't

### Current Approach: Hybrid Search + LLM Reranking

Retrieve uses a **direct query embedding** approach:

1. The user's raw query is embedded as-is with `text-embedding-3-large`
2. That embedding is compared against all stored vectors using cosine similarity (70%) + keyword matching (30%)
3. Top results are reranked by `gpt-4o-mini` for precision
4. `gpt-4o` generates the final answer from the best results

This is a **practical, production-friendly** pipeline that balances quality and latency.

---

### What is HyDE? (Hypothetical Document Embeddings)

**HyDE** is a technique described in the paper *"Precise Zero-Shot Dense Retrieval without Relevance Labels"* (Gao et al., 2022). The idea:

```
┌─────────────┐    ┌───────────────────┐    ┌──────────────────┐    ┌─────────────┐
│ User query  │ →  │ LLM generates a   │ →  │ Embed the hypo-  │ →  │ Search with │
│ "What is X?"│    │ hypothetical answer│    │ thetical answer  │    │ that vector │
└─────────────┘    └───────────────────┘    └──────────────────┘    └─────────────┘
```

**Why it helps:** User queries are often short and vague ("error dashboard?") while stored chunks are detailed prose. A hypothetical answer ("The error dashboard is a monitoring panel that displays...") is linguistically closer to the stored chunks, producing a better embedding match.

**Trade-off:** Adds one LLM generation call (~1-3s latency) before retrieval. Can sometimes hallucinate irrelevant details in the hypothetical answer, pulling search off-track.

---

### What is Reverse HyDE?

**Reverse HyDE** flips the concept — instead of generating a hypothetical *answer* at query time, it generates hypothetical *queries* at **index time**.

```
INDEXING (one-time):
┌──────────────┐    ┌─────────────────────┐    ┌────────────────────┐
│ Stored chunk │ →  │ LLM: "What questions│ →  │ Embed hypothetical │ → Store alongside
│ "The server  │    │ would this text     │    │ queries as extra   │   the original
│  had 3 errors│    │ answer?"            │    │ vectors            │   chunk vectors
│  at 2pm..."  │    │                     │    │                    │
└──────────────┘    └─────────────────────┘    └────────────────────┘
                     Output:
                     - "What errors occurred?"
                     - "When did the server fail?"
                     - "How many errors happened?"

QUERY TIME:
┌─────────────┐    ┌──────────────────┐    ┌─────────────────────────────┐
│ User query  │ →  │ Embed query      │ →  │ Match against both original │
│ (as-is)     │    │ directly         │    │ chunk vectors AND hypo-     │
└─────────────┘    └──────────────────┘    │ thetical query vectors      │
                                            └─────────────────────────────┘
```

**Why it helps:** The user's real query ("What errors occurred?") matches the hypothetical query embedding much better than it would match the raw chunk text embedding.

**Trade-off:** Significantly increases indexing cost and storage (multiple extra embeddings per chunk). Slower ingestion. But query-time latency stays fast since no LLM call is needed at search time.

---

### Comparison Table

| Technique | When LLM is called | Latency impact | Storage impact | Best for |
|-----------|-------------------|----------------|----------------|----------|
| **Direct embedding** (current) | Never (just embedding API) | Fastest retrieval | Baseline | General-purpose, low latency |
| **HyDE** | At query time | +1-3s per query | No change | Short/vague queries |
| **Reverse HyDE** | At index time | No query impact | 2-5× more vectors | High-traffic systems, predictable question patterns |
| **Hybrid search** (current) | Never | Minimal overhead | No change | Keyword-heavy + semantic queries |
| **LLM reranking** (current) | At query time | +1-2s per query | No change | Precision-critical results |

---

### Why Retrieve Uses Hybrid + Reranking Instead of HyDE

1. **Lower latency** — No extra LLM generation before search; the reranker runs in parallel with answer generation planning
2. **No hallucination risk in retrieval** — HyDE can generate a wrong hypothetical answer, skewing the search toward irrelevant chunks
3. **Keyword fallback** — The 30% keyword score catches exact matches (e.g., error codes, names) that pure vector search might miss
4. **Reranking compensates** — The LLM reranker achieves similar precision gains to HyDE by evaluating actual passages rather than hypothetical ones

> **Future enhancement:** HyDE could be added as an optional "deep search" mode for complex, abstract queries where direct embedding underperforms.
