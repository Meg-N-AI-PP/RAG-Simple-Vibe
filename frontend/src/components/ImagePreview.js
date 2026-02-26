import React, { useState } from 'react';

const BACKEND_URL = process.env.REACT_APP_API_URL?.replace('/api', '') || 'http://localhost:3001';

function ImagePreview({ images }) {
  const [selected, setSelected] = useState(null);

  if (!images || images.length === 0) return null;

  return (
    <>
      <div className="image-gallery">
        {images.map((img, idx) => (
          <div
            key={idx}
            className="image-preview-card"
            onClick={() => setSelected(img)}
          >
            <img
              src={`${BACKEND_URL}${img.url}`}
              alt={img.caption || 'Image'}
              onError={(e) => { e.target.style.display = 'none'; }}
            />
            {img.caption && (
              <div className="image-preview-caption">{img.caption}</div>
            )}
          </div>
        ))}
      </div>

      {/* Full-size modal */}
      {selected && (
        <div className="modal-overlay" onClick={() => setSelected(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <img
              src={`${BACKEND_URL}${selected.url}`}
              alt={selected.caption || 'Image'}
            />
          </div>
        </div>
      )}
    </>
  );
}

export default ImagePreview;
