import React, { useState } from 'react';
import { Search, Upload, MessageSquare, Cpu, Zap, Radio } from 'lucide-react';
import UploadPage from './pages/UploadPage';
import SearchPage from './pages/SearchPage';
import ChatPage from './pages/ChatPage';
import roboLogo from './robo-logo.jpg';
import './App.css';

function App() {
  const [page, setPage] = useState('search');

  const pages = {
    upload: <UploadPage />,
    search: <SearchPage />,
    chat: <ChatPage />,
  };

  return (
    <div className="app">
      {/* Ambient background effects */}
      <div className="bg-grid" />
      <div className="bg-glow bg-glow-1" />
      <div className="bg-glow bg-glow-2" />

      <nav className="navbar">
        <button className="navbar-brand" onClick={() => setPage('search')}>
          <div className="brand-logo-container">
            <img src={roboLogo} alt="Retrieve AI" className="brand-logo" />
            <div className="brand-logo-ring" />
            <div className="brand-logo-pulse" />
          </div>
          <div className="brand-text">
            <span className="brand-name">Retrieve</span>
            <span className="brand-tag">
              <Cpu size={10} />
              AI Agent
            </span>
          </div>
        </button>

        <div className="nav-links">
          <button
            className={`nav-link ${page === 'search' ? 'active' : ''}`}
            onClick={() => setPage('search')}
          >
            <Search size={15} />
            <span>Search</span>
            {page === 'search' && <div className="nav-indicator" />}
          </button>
          <button
            className={`nav-link ${page === 'chat' ? 'active' : ''}`}
            onClick={() => setPage('chat')}
          >
            <MessageSquare size={15} />
            <span>Chat</span>
            {page === 'chat' && <div className="nav-indicator" />}
          </button>
          <button
            className={`nav-link ${page === 'upload' ? 'active' : ''}`}
            onClick={() => setPage('upload')}
          >
            <Upload size={15} />
            <span>Upload</span>
            {page === 'upload' && <div className="nav-indicator" />}
          </button>
        </div>

        <div className="nav-status">
          <Radio size={12} className="status-pulse" />
          <span>Online</span>
        </div>
      </nav>

      <main className="main-content">
        {pages[page]}
      </main>

      <footer className="app-footer">
        <Zap size={12} />
        <span>Powered by Retrieve AI Agent</span>
      </footer>
    </div>
  );
}

export default App;
