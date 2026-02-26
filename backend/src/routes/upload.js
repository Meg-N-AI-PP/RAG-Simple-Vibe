const express = require('express');
const multer = require('multer');
const path = require('path');
const { processDocument } = require('../ingestion/processor');

const router = express.Router();

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, '..', '..', 'uploads'));
  },
  filename: (req, file, cb) => {
    // Preserve original name with timestamp prefix
    const timestamp = Date.now();
    const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    cb(null, `${timestamp}_${safeName}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB limit
  fileFilter: (req, file, cb) => {
    const allowed = [
      '.pdf', '.txt', '.md', '.doc', '.docx',
      '.xlsx', '.xls', '.csv',
      '.jpg', '.jpeg', '.png', '.gif', '.bmp', '.webp', '.tiff'
    ];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowed.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error(`File type ${ext} not supported`));
    }
  }
});

// POST /api/upload - Upload and process a document
router.post('/upload', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const { filename, path: filePath, originalname, size } = req.file;
    const metadata = req.body.metadata ? JSON.parse(req.body.metadata) : {};

    console.log(`📤 Upload received: ${originalname} (${(size / 1024).toFixed(1)} KB)`);

    // Process the document (async ingestion)
    const result = await processDocument(filePath, filename);

    res.json({
      success: true,
      message: `File processed successfully`,
      file: {
        filename,
        originalname,
        size,
        ...result
      }
    });
  } catch (error) {
    console.error('Upload error:', error);
    res.status(500).json({ error: error.message || 'Upload failed' });
  }
});

// POST /api/upload/batch - Upload multiple files
router.post('/upload/batch', upload.array('files', 10), async (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ error: 'No files uploaded' });
    }

    const results = [];
    for (const file of req.files) {
      try {
        const result = await processDocument(file.path, file.filename);
        results.push({ success: true, ...result });
      } catch (err) {
        results.push({ success: false, filename: file.filename, error: err.message });
      }
    }

    res.json({
      success: true,
      message: `${results.filter(r => r.success).length}/${req.files.length} files processed`,
      results
    });
  } catch (error) {
    console.error('Batch upload error:', error);
    res.status(500).json({ error: error.message || 'Batch upload failed' });
  }
});

module.exports = router;
