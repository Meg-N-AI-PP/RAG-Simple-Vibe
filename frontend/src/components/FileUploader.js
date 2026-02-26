import React, { useState, useCallback } from 'react';
import { Upload, X, CheckCircle, AlertCircle, FileText, Image, Table } from 'lucide-react';
import { uploadFile } from '../services/api';

const FILE_TYPE_ICONS = {
  pdf: FileText,
  image: Image,
  excel: Table,
  text: FileText,
};

const ACCEPTED_TYPES = '.pdf,.txt,.md,.doc,.docx,.xlsx,.xls,.csv,.jpg,.jpeg,.png,.gif,.bmp,.webp,.tiff';

function FileUploader({ onUploadComplete }) {
  const [files, setFiles] = useState([]);
  const [dragOver, setDragOver] = useState(false);
  const [uploading, setUploading] = useState(false);

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    setDragOver(false);
    const dropped = Array.from(e.dataTransfer.files);
    addFiles(dropped);
  }, []);

  const handleFileSelect = (e) => {
    const selected = Array.from(e.target.files);
    addFiles(selected);
  };

  const addFiles = (newFiles) => {
    const fileEntries = newFiles.map((file) => ({
      file,
      id: `${Date.now()}-${file.name}`,
      status: 'pending',
      progress: 0,
      result: null,
      error: null,
    }));
    setFiles((prev) => [...prev, ...fileEntries]);
  };

  const removeFile = (id) => {
    setFiles((prev) => prev.filter((f) => f.id !== id));
  };

  const uploadAll = async () => {
    setUploading(true);
    const pendingFiles = files.filter((f) => f.status === 'pending');

    for (const entry of pendingFiles) {
      setFiles((prev) =>
        prev.map((f) => (f.id === entry.id ? { ...f, status: 'uploading', progress: 0 } : f))
      );

      try {
        const result = await uploadFile(entry.file, {}, (progress) => {
          setFiles((prev) =>
            prev.map((f) => (f.id === entry.id ? { ...f, progress } : f))
          );
        });

        setFiles((prev) =>
          prev.map((f) =>
            f.id === entry.id
              ? { ...f, status: 'done', progress: 100, result }
              : f
          )
        );
      } catch (err) {
        setFiles((prev) =>
          prev.map((f) =>
            f.id === entry.id
              ? { ...f, status: 'error', error: err.response?.data?.error || err.message }
              : f
          )
        );
      }
    }

    setUploading(false);
    if (onUploadComplete) onUploadComplete();
  };

  const getFileTypeFromName = (name) => {
    const ext = name.split('.').pop().toLowerCase();
    if (ext === 'pdf') return 'pdf';
    if (['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp', 'tiff'].includes(ext)) return 'image';
    if (['xlsx', 'xls', 'csv'].includes(ext)) return 'excel';
    return 'text';
  };

  const pendingCount = files.filter((f) => f.status === 'pending').length;

  return (
    <div>
      {/* Drop zone */}
      <label
        className={`upload-zone ${dragOver ? 'dragover' : ''}`}
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
      >
        <input
          type="file"
          multiple
          accept={ACCEPTED_TYPES}
          onChange={handleFileSelect}
          style={{ display: 'none' }}
        />
        <div className="upload-zone-icon">
          <Upload size={48} />
        </div>
        <div className="upload-zone-title">Drop files here or click to browse</div>
        <div className="upload-zone-text">
          Supports PDF, TXT, MD, DOC, XLSX, CSV, JPG, PNG, and more
        </div>
      </label>

      {/* File list */}
      {files.length > 0 && (
        <>
          <div className="file-list">
            {files.map((entry) => {
              const FileIcon = FILE_TYPE_ICONS[getFileTypeFromName(entry.file.name)] || FileText;
              return (
                <div key={entry.id} className="file-item">
                  <div className="file-info">
                    <FileIcon size={20} className="file-icon" />
                    <div>
                      <div className="file-name">{entry.file.name}</div>
                      <div className="file-meta">
                        {(entry.file.size / 1024).toFixed(1)} KB
                        {entry.result?.file?.chunksCreated != null && (
                          <> · {entry.result.file.chunksCreated} chunks</>
                        )}
                        {entry.error && (
                          <span style={{ color: 'var(--danger)' }}> · {entry.error}</span>
                        )}
                      </div>
                      {entry.status === 'uploading' && (
                        <div className="progress-bar" style={{ width: '200px', marginTop: '4px' }}>
                          <div className="progress-fill" style={{ width: `${entry.progress}%` }} />
                        </div>
                      )}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    {entry.status === 'done' && <CheckCircle size={18} color="var(--success)" />}
                    {entry.status === 'error' && <AlertCircle size={18} color="var(--danger)" />}
                    {entry.status === 'uploading' && <div className="spinner" />}
                    {entry.status === 'pending' && (
                      <button className="btn-danger btn-sm" onClick={() => removeFile(entry.id)}>
                        <X size={14} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {pendingCount > 0 && (
            <div style={{ marginTop: '1rem', display: 'flex', gap: '0.75rem' }}>
              <button
                className="btn btn-primary"
                onClick={uploadAll}
                disabled={uploading}
              >
                {uploading ? (
                  <>
                    <div className="spinner" style={{ width: 16, height: 16 }} /> Processing...
                  </>
                ) : (
                  <>
                    <Upload size={16} /> Upload {pendingCount} file{pendingCount > 1 ? 's' : ''}
                  </>
                )}
              </button>
              <button
                className="btn btn-secondary"
                onClick={() => setFiles((prev) => prev.filter((f) => f.status !== 'pending'))}
                disabled={uploading}
              >
                Clear Pending
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default FileUploader;
