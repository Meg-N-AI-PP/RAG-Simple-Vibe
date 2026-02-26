/**
 * Bulk Import Script
 * 
 * Usage:
 *   node scripts/bulk-import.js <folder-path>
 * 
 * Example:
 *   node scripts/bulk-import.js "C:\Users\admin\Documents\knowledge-base"
 * 
 * This will recursively find all supported files in the folder
 * and process them into the vector store, just like uploading via the UI.
 */

require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { processDocument, detectFileType } = require('../src/ingestion/processor');

const SUPPORTED_EXTS = [
  '.pdf', '.txt', '.md', '.doc', '.docx',
  '.xlsx', '.xls', '.csv',
  '.jpg', '.jpeg', '.png', '.gif', '.bmp', '.webp', '.tiff'
];

function findFiles(dir) {
  const results = [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...findFiles(fullPath));
    } else {
      const ext = path.extname(entry.name).toLowerCase();
      if (SUPPORTED_EXTS.includes(ext)) {
        results.push(fullPath);
      }
    }
  }
  return results;
}

async function main() {
  const folderPath = process.argv[2];

  if (!folderPath) {
    console.log('Usage: node scripts/bulk-import.js <folder-path>');
    console.log('');
    console.log('Example:');
    console.log('  node scripts/bulk-import.js "C:\\Users\\admin\\Documents\\my-docs"');
    process.exit(1);
  }

  if (!fs.existsSync(folderPath)) {
    console.error(`❌ Folder not found: ${folderPath}`);
    process.exit(1);
  }

  // Check API key
  if (!process.env.OPENAI_API_KEY || process.env.OPENAI_API_KEY.startsWith('sk-your')) {
    console.error('❌ Set a valid OPENAI_API_KEY in backend/.env first');
    process.exit(1);
  }

  console.log(`📂 Scanning: ${folderPath}`);
  const files = findFiles(folderPath);
  console.log(`📄 Found ${files.length} supported files\n`);

  if (files.length === 0) {
    console.log('No supported files found. Supported formats:');
    console.log(SUPPORTED_EXTS.join(', '));
    process.exit(0);
  }

  // Copy files to uploads/ and process them
  const uploadsDir = path.join(__dirname, '..', 'uploads');
  let success = 0;
  let failed = 0;

  for (let i = 0; i < files.length; i++) {
    const filePath = files[i];
    const originalName = path.basename(filePath);
    const timestamp = Date.now();
    const safeName = originalName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const destName = `${timestamp}_${safeName}`;
    const destPath = path.join(uploadsDir, destName);

    console.log(`[${i + 1}/${files.length}] ${originalName}`);

    try {
      // Copy file to uploads folder
      fs.copyFileSync(filePath, destPath);

      // Process and embed
      const result = await processDocument(destPath, destName);
      console.log(`  ✅ ${result.fileType} → ${result.chunksCreated} chunks\n`);
      success++;
    } catch (err) {
      console.log(`  ❌ Error: ${err.message}\n`);
      failed++;
    }
  }

  console.log('━'.repeat(40));
  console.log(`✅ Imported: ${success}/${files.length} files`);
  if (failed > 0) console.log(`❌ Failed: ${failed}`);
  console.log('\nYou can now search these documents at http://localhost:3000');
}

main().catch(console.error);
