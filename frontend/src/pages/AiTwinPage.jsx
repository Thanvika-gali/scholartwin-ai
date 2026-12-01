import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  sendChatMessageApi,
  fetchChatHistoryApi,
  clearChatHistoryApi,
  fetchKnowledgeResourcesApi,
} from '../services/api';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import Alert from '../components/ui/Alert';
import MarkdownRenderer from '../components/ui/MarkdownRenderer';

const PROMPT_SUGGESTIONS = [
  {
    icon: '📚',
    title: 'Explain with notes',
    prompt: 'Explain normalization using my notes',
  },
  {
    icon: '📝',
    title: 'Practice quiz',
    prompt: 'Give me five questions from DBMS',
  },
  {
    icon: '💡',
    title: 'Assistant guide',
    prompt: 'What can you help me with?',
  },
  {
    icon: '🎯',
    title: 'Weak area diagnostic',
    prompt: 'What topics am I weak in?',
  },
];

export default function AiTwinPage() {
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [includeGrounding, setIncludeGrounding] = useState(true);
  const [error, setError] = useState(null);
  const [resourceCount, setResourceCount] = useState(0);

  const messagesEndRef = useRef(null);
  const textareaRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isLoading]);

  // Load chat history & study resources count
  useEffect(() => {
    let isMounted = true;
    const init = async () => {
      try {
        const [history, resources] = await Promise.allSettled([
          fetchChatHistoryApi(),
          fetchKnowledgeResourcesApi({ size: 100 }),
        ]);

        if (!isMounted) return;

        if (history.status === 'fulfilled' && Array.isArray(history.value)) {
          const flattened = [];
          history.value.forEach((item) => {
            if (item.query) {
              flattened.push({
                id: `user-${item.id}`,
                sender: 'USER',
                message: item.query,
                timestamp: item.createdAt,
              });
            }
            if (item.response) {
              flattened.push({
                id: `ai-${item.id}`,
                sender: 'ASSISTANT',
                message: item.response,
                intent: item.intent,
                timestamp: item.createdAt,
              });
            }
          });
          setMessages(flattened);
        }

        if (resources.status === 'fulfilled') {
          setResourceCount(Array.isArray(resources.value) ? resources.value.length : 0);
        }
      } catch (err) {
        console.warn('Failed to load chat history:', err);
      } finally {
        if (isMounted) setInitialLoading(false);
      }
    };
    init();
    return () => {
      isMounted = false;
    };
  }, []);

  const handleSendMessage = async (textToSend) => {
    const text = (textToSend || inputText).trim();
    if (!text || isLoading) return;

    setError(null);
    setInputText('');

    const userMessage = {
      id: Date.now(),
      sender: 'USER',
      message: text,
      timestamp: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setIsLoading(true);

    try {
      const response = await sendChatMessageApi({
        prompt: text,
        includeGrounding,
        model: 'gemini-2.5-flash',
      });

      const assistantMessage = {
        id: Date.now() + 1,
        sender: 'ASSISTANT',
        message: response.reply || response.response || response.message || 'I processed your request.',
        groundingMode: response.groundingMode || null,
        providerNotice:
          response.providerNotice ||
          (response.groundingMode === 'PROVIDER_UNAVAILABLE'
            ? 'Live Gemini AI was temporarily unavailable. Showing grounded fallback response.'
            : null),
        groundedMemories: response.groundedMemories || [],
        citations: response.documentCitations || response.citations || [],
        suggestedFollowUps: response.suggestedFollowUps || [],
        timestamp: new Date().toISOString(),
      };

      setMessages((prev) => [...prev, assistantMessage]);
    } catch (err) {
      setError(err.message || 'Failed to get a response from your AI Twin. Please try again.');
    } finally {
      setIsLoading(false);
      if (textareaRef.current) {
        textareaRef.current.focus();
      }
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleClearHistory = async () => {
    if (window.confirm('Clear all conversation history with your AI Twin?')) {
      try {
        await clearChatHistoryApi();
        setMessages([]);
      } catch (err) {
        setError('Failed to clear chat history: ' + err.message);
      }
    }
  };

  // Get follow up suggestions from last assistant message
  const lastAssistantMsg = [...messages].reverse().find((m) => m.sender === 'ASSISTANT');
  const activeFollowUps = lastAssistantMsg?.suggestedFollowUps || [];

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-4xl mx-auto space-y-4">
      {/* 1. Header Bar */}
      <div className="bg-bg-surface border border-border-default rounded-2xl p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-brand-teal/15 text-brand-teal border border-brand-teal/30 flex items-center justify-center font-bold text-xl shadow-sm">
            ✨
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-text-primary tracking-tight">
                AI Twin
              </h1>
              <Badge variant="teal" size="xs">
                Study Assistant
              </Badge>
            </div>
            <p className="text-xs text-text-secondary mt-0.5">
              Your personal study assistant.
            </p>
          </div>
        </div>

        {/* Controls */}
        <div className="flex items-center gap-2.5 self-end sm:self-auto">
          <label className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-border-default bg-bg-surface-elevated text-xs text-text-secondary cursor-pointer select-none hover:border-brand-teal/40 transition-colors">
            <input
              type="checkbox"
              checked={includeGrounding}
              onChange={(e) => setIncludeGrounding(e.target.checked)}
              className="accent-brand-teal rounded"
            />
            <span className="font-medium">Use Course Materials</span>
          </label>

          {messages.length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={handleClearHistory}
              className="text-text-muted hover:text-rose-500"
            >
              Clear Chat
            </Button>
          )}
        </div>
      </div>

      {error && (
        <Alert variant="danger" onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {/* 2. Main Chat Container */}
      <div className="bg-bg-surface border border-border-default rounded-2xl shadow-sm flex flex-col h-[650px] overflow-hidden">
        {/* Messages Feed */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {initialLoading ? (
            <div className="h-full flex items-center justify-center text-text-muted text-xs">
              Connecting to your AI Twin...
            </div>
          ) : messages.length === 0 ? (
            /* Friendly Welcome Empty State */
            <div className="h-full flex flex-col items-center justify-center text-center p-4 max-w-xl mx-auto space-y-6">
              <div className="w-14 h-14 rounded-2xl bg-brand-teal/10 text-brand-teal border border-brand-teal/20 flex items-center justify-center text-2xl shadow-sm">
                🎓
              </div>
              <div className="space-y-1.5">
                <h3 className="text-lg font-bold text-text-primary">
                  Welcome to your AI Twin
                </h3>
                <p className="text-xs text-text-secondary leading-relaxed">
                  Your personal study assistant. I can answer questions from your notes, explain complex concepts, generate practice quizzes, and guide your DSA and career preparation.
                </p>
              </div>

              {/* Useful Suggested Questions */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full text-left">
                {PROMPT_SUGGESTIONS.map((item, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleSendMessage(item.prompt)}
                    className="p-3.5 rounded-xl border border-border-default bg-bg-surface-elevated hover:border-brand-teal/50 hover:bg-brand-teal/5 transition-all text-left cursor-pointer group"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-base">{item.icon}</span>
                      <span className="text-xs font-bold text-text-primary group-hover:text-brand-teal">
                        {item.title}
                      </span>
                    </div>
                    <p className="text-[11px] text-text-muted mt-1 leading-snug line-clamp-2">
                      "{item.prompt}"
                    </p>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            /* Chat Messages */
            messages.map((msg, index) => {
              const isUser = msg.sender === 'USER';
              return (
                <div
                  key={msg.id || index}
                  className={`flex gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  {!isUser && (
                    <div className="w-8 h-8 rounded-xl bg-brand-teal/15 text-brand-teal border border-brand-teal/20 flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">
                      ST
                    </div>
                  )}

                  <div
                    className={`max-w-[85%] sm:max-w-[78%] rounded-2xl p-4 text-xs sm:text-sm leading-relaxed ${
                      isUser
                        ? 'bg-brand-teal text-white rounded-tr-sm shadow-sm'
                        : 'bg-bg-surface-elevated border border-border-default text-text-primary rounded-tl-sm shadow-sm'
                    }`}
                  >
                    {isUser ? (
                      <div className="whitespace-pre-wrap font-sans">{msg.message}</div>
                    ) : (
                      <>
                        {msg.providerNotice && (
                          <div className="mb-2.5 px-2.5 py-1.5 rounded-lg bg-status-warning-bg/70 border border-status-warning/30 text-[11px] text-status-warning">
                            {msg.providerNotice}
                          </div>
                        )}
                        <MarkdownRenderer content={msg.message} />
                      </>
                    )}

                    {/* Citations & Sources (if available) */}
                    {!isUser && msg.citations?.length > 0 && (
                      <div className="mt-3 pt-2.5 border-t border-border-default/60 space-y-1.5">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
                          Verified Sources
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {msg.citations.map((cit, cIdx) => (
                            <span
                              key={cIdx}
                              className="px-2 py-0.5 rounded-lg bg-bg-surface text-[11px] font-semibold text-brand-teal border border-brand-teal/30 inline-flex items-center gap-1 shadow-2xs"
                              title={cit.excerpt}
                            >
                              📄 {cit.documentTitle || 'Course Document'}
                              {cit.startPage ? ` (p. ${cit.startPage}${cit.endPage && cit.endPage !== cit.startPage ? `-${cit.endPage}` : ''})` : ''}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {isUser && (
                    <div className="w-8 h-8 rounded-xl bg-brand-navy border border-brand-teal/30 text-white flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">
                      You
                    </div>
                  )}
                </div>
              );
            })
          )}

          {/* Typing Indicator */}
          {isLoading && (
            <div className="flex gap-3 justify-start items-center">
              <div className="w-8 h-8 rounded-xl bg-brand-teal/15 text-brand-teal border border-brand-teal/20 flex items-center justify-center text-xs font-bold shrink-0">
                ST
              </div>
              <div className="p-3.5 rounded-2xl bg-bg-surface-elevated border border-border-default text-xs text-text-secondary flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-brand-teal animate-bounce" />
                <span className="w-2 h-2 rounded-full bg-brand-teal animate-bounce delay-100" />
                <span className="w-2 h-2 rounded-full bg-brand-teal animate-bounce delay-200" />
                <span className="text-[11px] text-text-muted ml-1">Searching notes and generating answer...</span>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Dynamic Suggested Follow-ups */}
        {activeFollowUps.length > 0 && !isLoading && (
          <div className="px-4 py-2 border-t border-border-subtle bg-bg-surface-elevated/40 flex items-center gap-2 overflow-x-auto">
            <span className="text-[10px] font-bold uppercase tracking-wider text-text-muted shrink-0">
              Suggestions:
            </span>
            {activeFollowUps.map((prompt, fIdx) => (
              <button
                key={fIdx}
                type="button"
                onClick={() => handleSendMessage(prompt)}
                className="px-2.5 py-1 rounded-full border border-border-default bg-bg-surface text-[11px] text-text-secondary hover:text-brand-teal hover:border-brand-teal transition-colors whitespace-nowrap cursor-pointer shrink-0"
              >
                {prompt}
              </button>
            ))}
          </div>
        )}

        {/* Fixed Bottom Input Bar */}
        <div className="p-3.5 sm:p-4 border-t border-border-default bg-bg-surface">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendMessage();
            }}
            className="flex items-end gap-2 sm:gap-3"
          >
            <div className="relative flex-1">
              <textarea
                ref={textareaRef}
                rows={1}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask about your notes, concepts, exam questions, or coding practice... (Enter to send, Shift+Enter for new line)"
                disabled={isLoading}
                className="w-full resize-none px-4 py-3 text-xs sm:text-sm rounded-xl border border-border-default bg-bg-surface-elevated text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-brand-teal transition-all min-h-[44px] max-h-32"
              />
            </div>

            <Button
              type="submit"
              variant="primary"
              disabled={!inputText.trim() || isLoading}
              className="px-5 py-2.5 text-xs sm:text-sm font-bold shrink-0 self-end h-[44px]"
            >
              Send
            </Button>
          </form>

          <div className="mt-2 flex items-center justify-between text-[11px] text-text-muted px-1">
            <span>
              Tip: Press <strong>Enter</strong> to send, <strong>Shift+Enter</strong> for a new line.
            </span>
            <Link to="/learning" className="hover:text-brand-teal hover:underline hidden sm:inline">
              Manage study materials ({resourceCount}) →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
