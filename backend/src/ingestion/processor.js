const fs = require('fs');
const path = require('path');
const pdfParse = require('pdf-parse');
const XLSX = require('xlsx');
const { v4: uuidv4 } = require('uuid');
const { createEmbedding, createEmbeddings, describeImage } = require('../services/openaiService');
const vectorStore = require('../services/vectorStore');

// ============ FILE TYPE DETECTION ============

function detectFileType(filename) {
  const ext = path.extname(filename).toLowerCase();
  const imageExts = ['.jpg', '.jpeg', '.png', '.gif', '.bmp', '.webp', '.tiff'];
  const excelExts = ['.xlsx', '.xls', '.csv'];

  if (ext === '.pdf') return 'pdf';
  if (imageExts.includes(ext)) return 'image';
  if (excelExts.includes(ext)) return 'excel';
  if (ext === '.txt' || ext === '.md' || ext === '.doc' || ext === '.docx') return 'text';
  return 'text'; // default fallback
}

// ============ TEXT CHUNKING ============

function chunkText(text, maxChunkSize = 800, overlap = 200) {
  const sentences = text.split(/(?<=[.!?])\s+/);
  const chunks = [];
  let currentChunk = '';

  for (const sentence of sentences) {
    if ((currentChunk + ' ' + sentence).length > maxChunkSize && currentChunk.length > 0) {
      chunks.push(currentChunk.trim());
      // Keep overlap
      const words = currentChunk.split(' ');
      const overlapWords = words.slice(-Math.floor(overlap / 5));
      currentChunk = overlapWords.join(' ') + ' ' + sentence;
    } else {
      currentChunk = currentChunk ? currentChunk + ' ' + sentence : sentence;
    }
  }

  if (currentChunk.trim()) {
    chunks.push(currentChunk.trim());
  }

  // If no chunks from sentence splitting, chunk by character count
  if (chunks.length === 0 && text.trim().length > 0) {
    for (let i = 0; i < text.length; i += maxChunkSize - overlap) {
      chunks.push(text.substring(i, i + maxChunkSize).trim());
    }
  }

  return chunks.filter(c => c.length > 10); // Filter very short chunks
}

// ============ PDF PROCESSING ============

async function processPDF(filePath, filename) {
  console.log(`📄 Processing PDF: ${filename}`);
  const dataBuffer = fs.readFileSync(filePath);
  const pdfData = await pdfParse(dataBuffer);

  const records = [];
  const text = pdfData.text || '';

  if (text.trim().length > 0) {
    const chunks = chunkText(text);

    // Create embeddings in batches
    const batchSize = 20;
    for (let i = 0; i < chunks.length; i += batchSize) {
      const batch = chunks.slice(i, i + batchSize);
      const embeddings = await createEmbeddings(batch);

      for (let j = 0; j < batch.length; j++) {
        records.push({
          id: uuidv4(),
          embedding: embeddings[j],
          content_text: batch[j],
          modality: 'text',
          source_file: filename,
          page_number: Math.floor((i + j) / 2) + 1, // approximate page
          image_url: null,
          metadata: {
            type: 'pdf_text',
            chunk_index: i + j,
            total_chunks: chunks.length,
            total_pages: pdfData.numpages,
          }
        });
      }
    }
  }

  return records;
}

// ============ IMAGE PROCESSING ============

async function processImage(filePath, filename) {
  console.log(`🖼️ Processing Image: ${filename}`);
  const imageBuffer = fs.readFileSync(filePath);
  const base64 = imageBuffer.toString('base64');
  const ext = path.extname(filename).toLowerCase();
  const mimeType = ext === '.png' ? 'image/png' : ext === '.gif' ? 'image/gif' : 'image/jpeg';

  // Get image description using GPT-4o vision
  const description = await describeImage(base64, mimeType);

  // Combine all text representations for embedding
  const searchableText = [
    description.caption || '',
    description.description || '',
    description.ocr_text || ''
  ].filter(Boolean).join('\n');

  if (searchableText.trim().length === 0) {
    console.log('⚠️ No text extracted from image');
    return [];
  }

  const embedding = await createEmbedding(searchableText);

  // Relative image URL for serving
  const imageUrl = `/uploads/${filename}`;

  return [{
    id: uuidv4(),
    embedding,
    content_text: searchableText,
    modality: 'image',
    source_file: filename,
    page_number: null,
    image_url: imageUrl,
    metadata: {
      type: 'image',
      caption: description.caption,
      description: description.description,
      ocr_text: description.ocr_text,
    }
  }];
}

// ============ TEXT FILE PROCESSING ============

async function processText(filePath, filename) {
  console.log(`📝 Processing Text: ${filename}`);
  const text = fs.readFileSync(filePath, 'utf-8');

  if (text.trim().length === 0) return [];

  const chunks = chunkText(text);
  const records = [];

  const batchSize = 20;
  for (let i = 0; i < chunks.length; i += batchSize) {
    const batch = chunks.slice(i, i + batchSize);
    const embeddings = await createEmbeddings(batch);

    for (let j = 0; j < batch.length; j++) {
      records.push({
        id: uuidv4(),
        embedding: embeddings[j],
        content_text: batch[j],
        modality: 'text',
        source_file: filename,
        page_number: null,
        image_url: null,
        metadata: {
          type: 'text_file',
          chunk_index: i + j,
          total_chunks: chunks.length,
        }
      });
    }
  }

  return records;
}

// ============ EXCEL PROCESSING ============

async function processExcel(filePath, filename) {
  console.log(`📊 Processing Excel: ${filename}`);
  const workbook = XLSX.readFile(filePath);
  const records = [];

  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    const jsonData = XLSX.utils.sheet_to_json(sheet, { header: 1 });

    if (jsonData.length === 0) continue;

    // Convert rows to readable text
    const headers = jsonData[0] || [];
    const rows = jsonData.slice(1);

    // Create text representation of the table
    let tableText = `Sheet: ${sheetName}\n`;
    tableText += `Headers: ${headers.join(' | ')}\n\n`;

    for (const row of rows) {
      const rowText = headers.map((h, i) => `${h}: ${row[i] || ''}`).join(', ');
      tableText += rowText + '\n';
    }

    const chunks = chunkText(tableText);

    const batchSize = 20;
    for (let i = 0; i < chunks.length; i += batchSize) {
      const batch = chunks.slice(i, i + batchSize);
      const embeddings = await createEmbeddings(batch);

      for (let j = 0; j < batch.length; j++) {
        records.push({
          id: uuidv4(),
          embedding: embeddings[j],
          content_text: batch[j],
          modality: 'table',
          source_file: filename,
          page_number: null,
          image_url: null,
          metadata: {
            type: 'excel',
            sheet_name: sheetName,
            chunk_index: i + j,
            row_count: rows.length,
            column_count: headers.length,
          }
        });
      }
    }
  }

  return records;
}

// ============ MAIN PROCESSING FUNCTION ============

async function processDocument(filePath, filename) {
  const fileType = detectFileType(filename);
  console.log(`🔍 Detected file type: ${fileType} for ${filename}`);

  let records = [];

  switch (fileType) {
    case 'pdf':
      records = await processPDF(filePath, filename);
      break;
    case 'image':
      records = await processImage(filePath, filename);
      break;
    case 'excel':
      records = await processExcel(filePath, filename);
      break;
    case 'text':
    default:
      records = await processText(filePath, filename);
      break;
  }

  // Store in vector database
  if (records.length > 0) {
    vectorStore.addBatch(records);
    console.log(`✅ Stored ${records.length} records for ${filename}`);
  } else {
    console.log(`⚠️ No records generated for ${filename}`);
  }

  return {
    filename,
    fileType,
    chunksCreated: records.length,
  };
}

module.exports = {
  processDocument,
  detectFileType,
  chunkText,
};
