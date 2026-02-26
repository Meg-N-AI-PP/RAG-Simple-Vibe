import React, { useState, useEffect } from 'react';
import { FileText, Trash2 } from 'lucide-react';
import FileUploader from '../components/FileUploader';
import { getDocuments, deleteDocument, getStats } from '../services/api';

function UploadPage() {
  const [documents, setDocuments] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    try {
      setLoading(true);
      const [docsData, statsData] = await Promise.all([getDocuments(), getStats()]);
      setDocuments(docsData.documents || []);
      setStats(statsData);
    } catch (err) {
      console.error('Failed to load data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, []);

  const handleDelete = async (filename) => {
    if (!window.confirm(`Delete all indexed data for ${filename}?`)) return;
    try {
      await deleteDocument(filename);
      loadData();
    } catch (err) {
      console.error('Delete failed:', err);
    }
  };

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Upload Documents</h1>
        <p className="page-subtitle">Upload files to index them for intelligent search and retrieval</p>
      </div>

      {/* Stats */}
      {stats && (
        <div className="stats-grid">
          <div className="stat-card">
            <div className="stat-value">{stats.totalFiles}</div>
            <div className="stat-label">Documents</div>
          </div>
          <div className="stat-card">
            <div className="stat-value">{stats.totalVectors}</div>
            <div className="stat-label">Indexed Chunks</div>
          </div>
          <div className="stat-card">
            <div className="stat-value">{stats.modalities?.text || 0}</div>
            <div className="stat-label">Text Chunks</div>
          </div>
          <div className="stat-card">
            <div className="stat-value">{stats.modalities?.image || 0}</div>
            <div className="stat-label">Image Entries</div>
          </div>
        </div>
      )}

      {/* Uploader */}
      <FileUploader onUploadComplete={loadData} />

      {/* Indexed documents */}
      {documents.length > 0 && (
        <div style={{ marginTop: '2rem' }}>
          <h2 style={{ fontSize: '1.25rem', fontWeight: '600', marginBottom: '1rem' }}>
            Indexed Documents
          </h2>
          <div className="file-list">
            {documents.map((doc) => (
              <div key={doc.source_file} className="file-item">
                <div className="file-info">
                  <FileText size={20} className="file-icon" />
                  <div>
                    <div className="file-name">{doc.source_file}</div>
                    <div className="file-meta">
                      {doc.chunks} chunks · {doc.modalities.join(', ')}
                      {doc.has_images && ' · Has images'}
                    </div>
                  </div>
                </div>
                <button className="btn-danger" onClick={() => handleDelete(doc.source_file)}>
                  <Trash2 size={14} /> Remove
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {loading && (
        <div className="loading">
          <div className="spinner" />
          Loading...
        </div>
      )}
    </div>
  );
}

export default UploadPage;
