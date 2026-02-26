import React, { useState, useRef, useEffect } from 'react';
import { Send, Sparkles, Trash2, Bot } from 'lucide-react';
import { chatWithDocuments } from '../services/api';
import roboImg from '../robo-logo.jpg';

function ChatPage() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => { scrollToBottom(); }, [messages]);

  const handleSend = async () => {
    const text = input.trim();
    if (!text || loading) return;

    // Add user message
    const userMsg = { role: 'user', content: text };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      // Build chat history for API (excludes sources info)
      const chatHistory = messages.map((m) => ({
        role: m.role,
        content: m.content,
      }));

      const data = await chatWithDocuments(text, chatHistory);

      const assistantMsg = {
        role: 'assistant',
        content: data.answer,
        sources: data.sources,
        images: data.images,
      };

      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      const errorMsg = {
        role: 'assistant',
        content: `Sorry, an error occurred: ${err.response?.data?.error || err.message}`,
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const clearChat = () => {
    setMessages([]);
  };

  return (
    <div>
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <h1 className="page-title">Chat with Documents</h1>
          <p className="page-subtitle">Have a conversation with your knowledge base</p>
        </div>
        {messages.length > 0 && (
          <button className="btn btn-secondary btn-sm" onClick={clearChat}>
            <Trash2 size={14} /> Clear
          </button>
        )}
      </div>

      <div className="chat-container">
        <div className="chat-messages">
          {messages.length === 0 && (
            <div className="empty-state">
              <img src={roboImg} alt="Chat Bot" className="empty-state-robo" />
              <div className="empty-state-title">Start a conversation</div>
              <p>Ask me anything about your uploaded documents. I'll retrieve relevant context and generate answers.</p>
            </div>
          )}

          {messages.map((msg, idx) => (
            <div key={idx} className={`chat-message ${msg.role}`}>
              <div>{msg.content}</div>
              {msg.sources && msg.sources.length > 0 && (
                <div className="chat-sources">
                  Sources: {msg.sources.join(', ')}
                </div>
              )}
            </div>
          ))}

          {loading && (
            <div className="chat-message assistant">
              <div className="loading" style={{ padding: 0 }}>
                <div className="spinner" />
                Thinking...
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        <div className="chat-input-container">
          <textarea
            className="chat-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask something about your documents..."
            rows={1}
            disabled={loading}
          />
          <button
            className="btn btn-primary btn-icon"
            onClick={handleSend}
            disabled={loading || !input.trim()}
          >
            <Send size={18} />
          </button>
        </div>
      </div>
    </div>
  );
}

export default ChatPage;
