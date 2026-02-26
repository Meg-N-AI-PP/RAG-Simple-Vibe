import React from 'react';
import { FileText, Image, Table } from 'lucide-react';

const BACKEND_URL = process.env.REACT_APP_API_URL?.replace('/api', '') || 'http://localhost:3001';

function ResultCard({ result }) {
  const {
    content_text,
    modality,
    source_file,
    page_number,
    image_url,
    similarity,
    rerank_score,
    metadata,
  } = result;

  const ModalityIcon = modality === 'image' ? Image : modality === 'table' ? Table : FileText;
  const badgeClass = modality === 'image' ? 'badge-image' : modality === 'table' ? 'badge-table' : 'badge-text';

  const displayText = content_text?.length > 400 ? content_text.substring(0, 400) + '...' : content_text;

  return (
    <div className="result-card">
      <div className="result-header">
        <div className="result-source">
          <ModalityIcon size={14} />
          <span>{source_file}</span>
          {page_number && <span>· Page {page_number}</span>}
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
          <span className={`result-badge ${badgeClass}`}>{modality}</span>
          {similarity != null && (
            <span className="result-score">
              {(similarity * 100).toFixed(1)}% match
            </span>
          )}
        </div>
      </div>

      <div className="result-content">{displayText}</div>

      {image_url && (
        <img
          src={`${BACKEND_URL}${image_url}`}
          alt={metadata?.caption || 'Result image'}
          className="result-image"
          onError={(e) => { e.target.style.display = 'none'; }}
        />
      )}

      {metadata?.caption && (
        <div className="result-score" style={{ marginTop: '0.5rem', fontStyle: 'italic' }}>
          {metadata.caption}
        </div>
      )}

      <div style={{ display: 'flex', gap: '1rem', marginTop: '0.5rem' }}>
        {rerank_score != null && (
          <span className="result-score">Relevance: {(rerank_score * 100).toFixed(0)}%</span>
        )}
      </div>
    </div>
  );
}

export default ResultCard;
