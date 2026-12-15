import React, { useEffect, useRef, useState } from 'react';
import { MessageCircle, Send, X } from 'lucide-react';
import './ChatWidget.css';

const CHAT_API_URL = import.meta.env.DEV ? '/chat-api/chat' : '/api/chat';
export const OPEN_CHAT_EVENT = 'leadhive:open-chat';

const QUICK_REPLIES = [
  { label: 'Our Services', emoji: '🌍', message: 'What immigration services does Tashfeen Immigration Solutions offer?' },
  { label: 'Visa Options', emoji: '🛂', message: 'What visa options are available?' },
  { label: 'Processing Time', emoji: '⏱️', message: 'What is the estimated visa processing time?' },
  { label: 'Book a Consultation', emoji: '📅', message: 'I want to book an immigration consultation' },
  { label: 'Talk to a Specialist', emoji: '💬', message: "I'd like to speak with a specialist", fullWidth: true },
];

function createId() {
  return window.crypto?.randomUUID
    ? window.crypto.randomUUID()
    : `${Date.now()}-${Math.random()}`;
}

function getSessionId() {
  const savedSessionId = window.localStorage.getItem('gfSessionId');
  if (savedSessionId) return savedSessionId;

  const newSessionId = createId();
  window.localStorage.setItem('gfSessionId', newSessionId);
  return newSessionId;
}

function getTimestamp() {
  return new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

export function ChatWidget({ showLauncher = true }) {
  const [isOpen, setIsOpen] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [sessionId, setSessionId] = useState(getSessionId);
  const [showQuickReplies, setShowQuickReplies] = useState(true);
  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      sender: 'assistant',
      text: '👋 Welcome to Tashfeen Immigration Solutions!\nHow can we help with your immigration journey?',
      timestamp: getTimestamp(),
    },
  ]);
  const inputRef = useRef(null);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [isSending, messages]);

  useEffect(() => {
    if (isOpen) inputRef.current?.focus();
  }, [isOpen]);

  useEffect(() => {
    const handleOpenChat = () => setIsOpen(true);
    window.addEventListener(OPEN_CHAT_EVENT, handleOpenChat);
    return () => window.removeEventListener(OPEN_CHAT_EVENT, handleOpenChat);
  }, []);

  const sendMessage = async (message) => {
    const text = message.trim();
    if (!text || !isOnline || isSending) return;

    setShowQuickReplies(false);
    setInput('');
    setMessages((currentMessages) => [
      ...currentMessages,
      { id: createId(), sender: 'user', text, timestamp: getTimestamp() },
    ]);
    setIsSending(true);

    try {
      const response = await fetch(CHAT_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text, session_id: sessionId }),
      });

      if (!response.ok) {
        throw new Error(`The chat service returned HTTP ${response.status}.`);
      }

      const data = await response.json();
      if (typeof data.answer !== 'string' || !data.answer.trim()) {
        throw new Error('The chat service returned an invalid reply.');
      }

      if (typeof data.session_id === 'string' && data.session_id) {
        window.localStorage.setItem('gfSessionId', data.session_id);
        setSessionId(data.session_id);
      }

      setMessages((currentMessages) => [
        ...currentMessages,
        { id: createId(), sender: 'assistant', text: data.answer, timestamp: getTimestamp() },
      ]);
    } catch (error) {
      console.error('Chat request failed:', error);
      const reason = error instanceof Error
        ? error.message
        : 'An unexpected error occurred.';
      setMessages((currentMessages) => [
        ...currentMessages,
        {
          id: createId(),
          sender: 'assistant',
          text: `Sorry, I couldn't get a reply. ${reason} Please try again.`,
          timestamp: getTimestamp(),
        },
      ]);
    } finally {
      setIsSending(false);
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    sendMessage(input);
  };

  return (
    <div className="ta-chat-widget">
      {isOpen && (
        <section className="ta-chat-panel" role="dialog" aria-label="Tashfeen Immigration Solutions chat assistant">
          <header className="ta-chat-header">
            <div className="ta-chat-avatar">
              <img src="/leadhive-icon.png" alt="Tashfeen Immigration Solutions" />
            </div>
            <div className="ta-chat-heading">
              <h2>Tashfeen Immigration Solutions</h2>
              <p>
                Immigration guidance for <strong>Tashfeen Immigration Solutions</strong>
              </p>
              <button
                className={`ta-chat-availability ${isOnline ? 'online' : 'offline'}`}
                type="button"
                onClick={() => setIsOnline((online) => !online)}
                aria-label={`Set chat ${isOnline ? 'offline' : 'online'}`}
                aria-pressed={isOnline}
              >
                <i />
                {isOnline ? 'Online' : 'Offline'}
              </button>
            </div>
            <button
              className="ta-chat-close"
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Close chat"
            >
              <X size={20} />
            </button>
          </header>

          <div className="ta-chat-messages" role="log" aria-live="polite">
            {messages.map((message) => (
              <div className={`ta-chat-message ${message.sender}`} key={message.id}>
                <div className="ta-chat-bubble">{message.text}</div>
                <time>{message.timestamp}</time>
              </div>
            ))}
            {isSending && (
              <div className="ta-chat-typing" role="status" aria-label="Assistant is typing">
                <span /><span /><span />
              </div>
            )}
            {showQuickReplies && (
              <div className="ta-chat-quick-replies">
                {QUICK_REPLIES.map((reply) => (
                  <button
                    className={reply.fullWidth ? 'full-width' : ''}
                    key={reply.label}
                    type="button"
                    onClick={() => sendMessage(reply.message)}
                    disabled={!isOnline || isSending}
                  >
                    <span aria-hidden="true">{reply.emoji}</span>
                    {reply.label}
                  </button>
                ))}
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          <footer className="ta-chat-footer">
            <form className="ta-chat-input-row" onSubmit={handleSubmit}>
              <input
                ref={inputRef}
                value={input}
                onChange={(event) => setInput(event.target.value)}
                placeholder={isOnline ? 'Type your message...' : 'Chat is currently offline'}
                aria-label="Type your message"
                autoComplete="off"
                disabled={!isOnline}
              />
              <button type="submit" aria-label="Send message" disabled={!isOnline || isSending || !input.trim()}>
                <Send size={17} />
              </button>
            </form>
            <p className="ta-chat-powered">Powered by <strong>Tashfeen Immigration Solutions</strong></p>
          </footer>
        </section>
      )}

      {showLauncher && (
        <button
          className={`ta-chat-launcher ${isOpen ? 'is-open' : ''}`}
          type="button"
          onClick={() => setIsOpen((open) => !open)}
          aria-label={isOpen ? 'Close chat' : 'Open chat with LeadHive AI'}
          aria-expanded={isOpen}
        >
          {isOpen ? <X size={26} /> : <MessageCircle size={30} strokeWidth={2.25} />}
        </button>
      )}
    </div>
  );
}
