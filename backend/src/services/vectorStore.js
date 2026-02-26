// Local JSON-based vector store with cosine similarity search
const fs = require('fs');
const path = require('path');

const DATA_PATH = path.join(__dirname, '..', '..', 'data', 'vectors.json');

class VectorStore {
  constructor() {
    this.records = [];
    this._load();
  }

  _load() {
    try {
      if (fs.existsSync(DATA_PATH)) {
        const data = fs.readFileSync(DATA_PATH, 'utf-8');
        this.records = JSON.parse(data);
        console.log(`📦 Loaded ${this.records.length} vectors from disk`);
      }
    } catch (err) {
      console.error('Error loading vector store:', err.message);
      this.records = [];
    }
  }

  _save() {
    try {
      const dir = path.dirname(DATA_PATH);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(DATA_PATH, JSON.stringify(this.records, null, 2));
    } catch (err) {
      console.error('Error saving vector store:', err.message);
    }
  }

  // Add a record
  add(record) {
    this.records.push(record);
    this._save();
  }

  // Add multiple records
  addBatch(records) {
    this.records.push(...records);
    this._save();
  }

  // Cosine similarity between two vectors
  static cosineSimilarity(a, b) {
    if (!a || !b || a.length !== b.length) return 0;
    let dot = 0, magA = 0, magB = 0;
    for (let i = 0; i < a.length; i++) {
      dot += a[i] * b[i];
      magA += a[i] * a[i];
      magB += b[i] * b[i];
    }
    magA = Math.sqrt(magA);
    magB = Math.sqrt(magB);
    if (magA === 0 || magB === 0) return 0;
    return dot / (magA * magB);
  }

  // Vector search: return top K results by cosine similarity
  search(queryEmbedding, topK = 20, filters = {}) {
    let candidates = this.records;

    // Apply filters
    if (filters.modality) {
      candidates = candidates.filter(r => r.modality === filters.modality);
    }
    if (filters.source_file) {
      candidates = candidates.filter(r => r.source_file === filters.source_file);
    }

    // Compute similarity
    const scored = candidates.map(record => ({
      ...record,
      similarity: VectorStore.cosineSimilarity(queryEmbedding, record.embedding)
    }));

    // Sort by similarity desc
    scored.sort((a, b) => b.similarity - a.similarity);

    return scored.slice(0, topK);
  }

  // Hybrid search: combine vector similarity + keyword match
  hybridSearch(queryEmbedding, queryText, topK = 20, filters = {}) {
    let candidates = this.records;

    // Apply filters
    if (filters.modality) {
      candidates = candidates.filter(r => r.modality === filters.modality);
    }
    if (filters.source_file) {
      candidates = candidates.filter(r => r.source_file === filters.source_file);
    }

    const queryWords = queryText.toLowerCase().split(/\s+/).filter(w => w.length > 2);

    const scored = candidates.map(record => {
      const vectorScore = VectorStore.cosineSimilarity(queryEmbedding, record.embedding);

      // Keyword matching score
      const contentLower = (record.content_text || '').toLowerCase();
      let keywordHits = 0;
      for (const word of queryWords) {
        if (contentLower.includes(word)) keywordHits++;
      }
      const keywordScore = queryWords.length > 0 ? keywordHits / queryWords.length : 0;

      // Weighted combination: 70% vector + 30% keyword
      const combinedScore = 0.7 * vectorScore + 0.3 * keywordScore;

      return {
        ...record,
        similarity: combinedScore,
        vectorScore,
        keywordScore
      };
    });

    scored.sort((a, b) => b.similarity - a.similarity);
    return scored.slice(0, topK);
  }

  // Get all records (without embeddings for listing)
  getAll() {
    return this.records.map(({ embedding, ...rest }) => rest);
  }

  // Get records for a specific file
  getByFile(sourceFile) {
    return this.records.filter(r => r.source_file === sourceFile).map(({ embedding, ...rest }) => rest);
  }

  // Delete records for a specific file
  deleteByFile(sourceFile) {
    this.records = this.records.filter(r => r.source_file !== sourceFile);
    this._save();
  }

  // Count
  get count() {
    return this.records.length;
  }
}

// Singleton instance
const vectorStore = new VectorStore();

module.exports = vectorStore;
