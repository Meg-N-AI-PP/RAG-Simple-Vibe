const express = require('express');
const vectorStore = require('../services/vectorStore');

const router = express.Router();

// GET /api/documents - List all indexed documents
router.get('/documents', (req, res) => {
  try {
    const allRecords = vectorStore.getAll();

    // Group by source file
    const documents = {};
    for (const record of allRecords) {
      if (!documents[record.source_file]) {
        documents[record.source_file] = {
          source_file: record.source_file,
          chunks: 0,
          modalities: new Set(),
          has_images: false,
        };
      }
      documents[record.source_file].chunks++;
      documents[record.source_file].modalities.add(record.modality);
      if (record.image_url) {
        documents[record.source_file].has_images = true;
      }
    }

    const docList = Object.values(documents).map(doc => ({
      ...doc,
      modalities: [...doc.modalities],
    }));

    res.json({
      documents: docList,
      totalDocuments: docList.length,
      totalChunks: allRecords.length,
    });
  } catch (error) {
    console.error('Documents list error:', error);
    res.status(500).json({ error: error.message });
  }
});

// DELETE /api/documents/:filename - Delete a document's records
router.delete('/documents/:filename', (req, res) => {
  try {
    const { filename } = req.params;
    vectorStore.deleteByFile(filename);
    res.json({ success: true, message: `Deleted records for ${filename}` });
  } catch (error) {
    console.error('Delete error:', error);
    res.status(500).json({ error: error.message });
  }
});

// GET /api/stats - Get vector store stats
router.get('/stats', (req, res) => {
  try {
    const allRecords = vectorStore.getAll();
    const modalities = {};
    const files = new Set();

    for (const record of allRecords) {
      modalities[record.modality] = (modalities[record.modality] || 0) + 1;
      files.add(record.source_file);
    }

    res.json({
      totalVectors: allRecords.length,
      totalFiles: files.size,
      modalities,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
