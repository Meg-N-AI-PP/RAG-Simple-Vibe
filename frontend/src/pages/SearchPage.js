import React, { useState } from 'react';
import { Sparkles, FileText, Image as ImageIcon, Hash, Bot } from 'lucide-react';
import SearchBox from '../components/SearchBox';
import ResultCard from '../components/ResultCard';
import ImagePreview from '../components/ImagePreview';
import { searchDocuments } from '../services/api';
import roboImg from '../robo-logo.jpg';

function SearchPage() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [imageSearch, setImageSearch] = useState(false);

  const handleSearch = async () => {
    if (!query.trim()) return;
    setLoading(true);
    setError(null);
    setResults(null);
    try {
      // For image search mode, add modality filter to only return image results
      const options = imageSearch ? { filters: { modality: 'image' } } : {};
      const data = await searchDocuments(query, options);
      setResults(data);
    } catch (err) {
      setError(err.response?.data?.error || err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Search Documents</h1>
        <p className="page-subtitle">Find information across all your uploaded documents</p>
      </div>

      {/* Mode toggle */}
      <div className="tabs">
        <button
          className={`tab ${!imageSearch ? 'active' : ''}`}
          onClick={() => setImageSearch(false)}
        >
          <FileText size={14} style={{ marginRight: 6, verticalAlign: -2 }} />
          Text Search
        </button>
        <button
          className={`tab ${imageSearch ? 'active' : ''}`}
          onClick={() => setImageSearch(true)}
        >
          <ImageIcon size={14} style={{ marginRight: 6, verticalAlign: -2 }} />
          Image Search
        </button>
      </div>

      {/* Search input — same for both modes, different placeholder */}
      <SearchBox
        value={query}
        onChange={setQuery}
        onSearch={handleSearch}
        loading={loading}
        placeholder={imageSearch
          ? 'Describe the image you\'re looking for... (e.g. "error dashboard", "network diagram")'
          : 'Ask anything about your documents...'
        }
      />

      {/* Error */}
      {error && (
        <div style={{
          padding: '1rem',
          background: 'rgba(239, 68, 68, 0.1)',
          border: '1px solid var(--danger)',
          borderRadius: 'var(--radius)',
          color: 'var(--danger)',
          marginBottom: '1rem',
          fontSize: '0.9rem'
        }}>
          {error}
        </div>
      )}

      {/* Loading */}
      {loading && (
        <div className="loading">
          <div className="spinner" />
          Searching and generating answer...
        </div>
      )}

      {/* Results */}
      {results && !loading && (
        <>
          {/* AI Answer */}
          {results.answer && (
            <div className="answer-box">
              <div className="answer-label">
                <Sparkles size={16} /> AI Answer
              </div>
              <div className="answer-text">{results.answer}</div>
              <div className="answer-meta">
                <span className="answer-meta-item">
                  <Hash size={12} />
                  {results.totalResults || results.results?.length || 0} results found
                </span>
                <span className="answer-meta-item">
                  <FileText size={12} />
                  {results.sources?.length || 0} sources
                </span>
                {results.confidence != null && (
                  <span className="answer-meta-item">
                    Confidence: {(results.confidence * 100).toFixed(0)}%
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Image results */}
          {results.images && results.images.length > 0 && (
            <div style={{ marginBottom: '1.5rem' }}>
              <h3 style={{ fontSize: '1rem', fontWeight: '600', marginBottom: '0.5rem' }}>
                Related Images
              </h3>
              <ImagePreview images={results.images} />
            </div>
          )}

          {/* Text results */}
          {results.results && results.results.length > 0 && (
            <div>
              <h3 style={{ fontSize: '1rem', fontWeight: '600', marginBottom: '1rem' }}>
                Source Results
              </h3>
              <div className="results-container">
                {results.results.map((result, idx) => (
                  <ResultCard key={result.id || idx} result={result} />
                ))}
              </div>
            </div>
          )}

          {/* No results */}
          {(!results.results || results.results.length === 0) && (
            <div className="empty-state">
              <img src={roboImg} alt="No results" className="empty-state-robo" />
              <div className="empty-state-title">No results found</div>
              <p>Try a different query or upload more documents</p>
            </div>
          )}
        </>
      )}

      {/* Initial state */}
      {!results && !loading && (
        <div className="empty-state">
          <img src={roboImg} alt="Retrieve Bot" className="empty-state-robo" />
          {imageSearch ? (
            <>
              <div className="empty-state-title">Search for images</div>
              <p>Describe what you're looking for and I'll find matching images from your documents</p>
            </>
          ) : (
            <>
              <div className="empty-state-title">Search your knowledge base</div>
              <p>Enter a query and I'll search across all your documents using AI-powered retrieval</p>
            </>
          )}
        </div>
      )}
    </div>
  );
}

export default SearchPage;
