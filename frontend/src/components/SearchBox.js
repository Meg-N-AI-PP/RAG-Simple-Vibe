import React from 'react';
import { Search } from 'lucide-react';

function SearchBox({ value, onChange, onSearch, placeholder, loading, children }) {
  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      onSearch();
    }
  };

  return (
    <div className="search-container">
      <div className="search-box">
        <div className="search-input-wrapper">
          <Search size={18} className="search-icon" />
          <input
            type="text"
            className="search-input"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={placeholder || 'Search your documents...'}
            disabled={loading}
          />
        </div>
        <button
          className="btn btn-primary"
          onClick={onSearch}
          disabled={loading || !value.trim()}
        >
          {loading ? (
            <>
              <div className="spinner" style={{ width: 16, height: 16 }} /> Searching...
            </>
          ) : (
            <>
              <Search size={16} /> Search
            </>
          )}
        </button>
        {children}
      </div>
    </div>
  );
}

export default SearchBox;
