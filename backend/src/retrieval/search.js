const { createEmbedding } = require('../services/openaiService');
const { rerankResults } = require('../services/openaiService');
const vectorStore = require('../services/vectorStore');

async function retrieveAndRank(queryText, options = {}) {
  const {
    topK = 20,
    filters = {},
    useHybrid = true,
    useReranking = true,
  } = options;

  // Step 1: Create query embedding
  console.log(`🔍 Searching for: "${queryText}"`);
  const queryEmbedding = await createEmbedding(queryText);

  // Step 2: Vector search (hybrid or pure vector)
  let results;
  if (useHybrid) {
    results = vectorStore.hybridSearch(queryEmbedding, queryText, topK, filters);
  } else {
    results = vectorStore.search(queryEmbedding, topK, filters);
  }

  console.log(`📊 Found ${results.length} initial results`);

  // Step 3: Reranking
  if (useReranking && results.length > 0) {
    console.log('🔄 Reranking results...');
    results = await rerankResults(queryText, results);
    console.log('✅ Reranking complete');
  }

  // Step 4: Strip embeddings from results (don't send to frontend)
  const cleanedResults = results.map(({ embedding, ...rest }) => rest);

  return cleanedResults;
}

module.exports = { retrieveAndRank };
