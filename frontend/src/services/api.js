import axios from 'axios';

const API_BASE = process.env.REACT_APP_API_URL || 'http://localhost:3001/api';

const api = axios.create({
  baseURL: API_BASE,
  timeout: 120000, // 2 min timeout for long processing
});

// Upload a single file
export async function uploadFile(file, metadata = {}, onProgress) {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('metadata', JSON.stringify(metadata));

  const response = await api.post('/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress: onProgress
      ? (e) => onProgress(Math.round((e.loaded * 100) / e.total))
      : undefined,
  });
  return response.data;
}

// Upload multiple files
export async function uploadFiles(files, onProgress) {
  const formData = new FormData();
  files.forEach((file) => formData.append('files', file));

  const response = await api.post('/upload/batch', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress: onProgress
      ? (e) => onProgress(Math.round((e.loaded * 100) / e.total))
      : undefined,
  });
  return response.data;
}

// Search documents
export async function searchDocuments(queryText, options = {}) {
  const response = await api.post('/search', {
    query_text: queryText,
    filters: options.filters || {},
    topK: options.topK || 20,
    useReranking: options.useReranking !== false,
  });
  return response.data;
}

// Chat with documents
export async function chatWithDocuments(queryText, chatHistory = [], filters = {}) {
  const response = await api.post('/chat', {
    query_text: queryText,
    chat_history: chatHistory,
    filters,
  });
  return response.data;
}

// Search by image
export async function searchByImage(imageFile) {
  const formData = new FormData();
  formData.append('image', imageFile);

  const response = await api.post('/search/image', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
}

// Get all documents
export async function getDocuments() {
  const response = await api.get('/documents');
  return response.data;
}

// Delete a document
export async function deleteDocument(filename) {
  const response = await api.delete(`/documents/${encodeURIComponent(filename)}`);
  return response.data;
}

// Get stats
export async function getStats() {
  const response = await api.get('/stats');
  return response.data;
}

// Health check
export async function healthCheck() {
  const response = await api.get('/health');
  return response.data;
}
