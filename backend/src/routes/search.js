const express = require('express');
const { retrieveAndRank } = require('../retrieval/search');
const { generateAnswer, createEmbedding, describeImage } = require('../services/openaiService');
const fs = require('fs');
const multer = require('multer');
const path = require('path');

const router = express.Router();

// Multer for image search uploads
const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

// POST /api/search - Search documents
router.post('/search', async (req, res) => {
  try {
    const { query_text, filters = {}, topK = 20, useReranking = true } = req.body;

    if (!query_text) {
      return res.status(400).json({ error: 'query_text is required' });
    }

    // Retrieve and rank results
    const results = await retrieveAndRank(query_text, {
      topK,
      filters,
      useHybrid: true,
      useReranking,
    });

    // Assemble context from top results
    const topResults = results.slice(0, 8); // Use top 8 for answer generation

    // Generate answer
    const answer = await generateAnswer(query_text, topResults);

    // Extract unique sources
    const sources = [...new Set(results.map(r => r.source_file))];

    // Extract images
    const images = results
      .filter(r => r.image_url)
      .map(r => ({
        url: r.image_url,
        caption: r.metadata?.caption || r.content_text?.substring(0, 100),
        source: r.source_file,
      }));

    // Compute confidence based on top similarity
    const avgSimilarity = results.length > 0
      ? results.slice(0, 5).reduce((sum, r) => sum + (r.similarity || 0), 0) / Math.min(5, results.length)
      : 0;

    res.json({
      answer,
      results: results.slice(0, 10).map(r => ({
        id: r.id,
        content_text: r.content_text,
        modality: r.modality,
        source_file: r.source_file,
        page_number: r.page_number,
        image_url: r.image_url,
        similarity: r.similarity,
        rerank_score: r.rerank_score,
        metadata: r.metadata,
      })),
      sources,
      images,
      confidence: Math.round(avgSimilarity * 100) / 100,
      totalResults: results.length,
    });
  } catch (error) {
    console.error('Search error:', error);
    res.status(500).json({ error: error.message || 'Search failed' });
  }
});

// POST /api/chat - Chat with conversation history
router.post('/chat', async (req, res) => {
  try {
    const { query_text, chat_history = [], filters = {} } = req.body;

    if (!query_text) {
      return res.status(400).json({ error: 'query_text is required' });
    }

    // Retrieve results
    const results = await retrieveAndRank(query_text, {
      topK: 20,
      filters,
      useHybrid: true,
      useReranking: true,
    });

    const topResults = results.slice(0, 8);

    // Generate answer with chat history
    const answer = await generateAnswer(query_text, topResults, chat_history);

    const sources = [...new Set(results.map(r => r.source_file))];
    const images = results
      .filter(r => r.image_url)
      .map(r => ({
        url: r.image_url,
        caption: r.metadata?.caption || r.content_text?.substring(0, 100),
        source: r.source_file,
      }));

    res.json({
      answer,
      sources,
      images,
      results: results.slice(0, 5).map(r => ({
        content_text: r.content_text,
        source_file: r.source_file,
        modality: r.modality,
        similarity: r.similarity,
      })),
    });
  } catch (error) {
    console.error('Chat error:', error);
    res.status(500).json({ error: error.message || 'Chat failed' });
  }
});

// POST /api/search/image - Search by image
router.post('/search/image', imageUpload.single('image'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No image provided' });
    }

    const base64 = req.file.buffer.toString('base64');
    const mimeType = req.file.mimetype || 'image/jpeg';

    // Get image description
    const description = await describeImage(base64, mimeType);
    const queryText = [description.caption, description.description].filter(Boolean).join('. ');

    // Search using the generated description
    const results = await retrieveAndRank(queryText, {
      topK: 20,
      useHybrid: true,
      useReranking: true,
    });

    const answer = await generateAnswer(
      `Find content related to this image: ${description.caption}`,
      results.slice(0, 8)
    );

    res.json({
      answer,
      imageDescription: description,
      results: results.slice(0, 10).map(r => ({
        id: r.id,
        content_text: r.content_text,
        modality: r.modality,
        source_file: r.source_file,
        image_url: r.image_url,
        similarity: r.similarity,
      })),
      sources: [...new Set(results.map(r => r.source_file))],
    });
  } catch (error) {
    console.error('Image search error:', error);
    res.status(500).json({ error: error.message || 'Image search failed' });
  }
});

module.exports = router;
