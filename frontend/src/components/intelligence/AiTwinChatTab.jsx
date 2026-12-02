import React, { useState, useRef, useEffect } from 'react';
import Button from '../ui/Button';
import MarkdownRenderer from '../ui/MarkdownRenderer';

export default function AiTwinChatTab({
  chatHistory = [],
  isLoading,
  onSendMessage,
  onClearHistory,
}) {
  const [inputText, setInputText] = useState('');
  const [includeGrounding, setIncludeGrounding] = useState(true);
  const messagesEndRef = useRef(null);

  const promptStarters = [
    {
      title: 'Explain with notes',
      prompt: 'Explain normalization using my notes',
    },
    {
      title: 'Practice quiz',
      prompt: 'Give me five questions from DBMS',
    },
    {
      title: 'Assistant guide',
      prompt: 'What can you help me with?',
    },
    {
      title: 'Weak area revision',
      prompt: 'What topics am I weak in?',
    },
  ];

  const scrollToBottom = () => {
    if (typeof messagesEndRef.current?.scrollIntoView === 'function') {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  };

  useEffect(() => {
    scrollToBottom();
  }, [chatHistory, isLoading]);

  const handleSubmit = (e) => {
    e?.preventDefault();
    if (!inputText.trim() || isLoading) return;
    const msg = inputText.trim();
    setInputText('');
    onSendMessage(msg, includeGrounding);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  // Convert raw ChatHistoryItems (query/response) into paired messages if needed
  const normalizedMessages = [];
  chatHistory.forEach((item, idx) => {
    if (item.sender) {
      normalizedMessages.push(item);
    } else {
      if (item.query) {
        normalizedMessages.push({
          id: `hist-user-${item.id || idx}`,
          sender: 'USER',
          message: item.query,
          createdAt: item.createdAt,
        });
      }
      if (item.response) {
        normalizedMessages.push({
          id: `hist-ai-${item.id || idx}`,
          sender: 'ASSISTANT',
          message: item.response,
          createdAt: item.createdAt,
        });
      }
    }
  });

  return (
    <div className="flex flex-col h-[700px] bg-bg-surface border border-border-default rounded-2xl overflow-hidden shadow-sm">
      {/* Chat Header Bar */}
      <div className="p-4 bg-bg-surface border-b border-border-default flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-brand-teal/15 border border-brand-teal/30 flex items-center justify-center text-brand-teal font-bold text-base">
            ✨
          </div>
          <div>
            <h3 className="text-sm font-bold text-text-primary">AI Twin</h3>
            <p className="text-[11px] text-text-muted">
              Your personal study assistant.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Grounding Toggle */}
          <label className="flex items-center gap-1.5 text-xs text-text-secondary cursor-pointer select-none bg-bg-surface border border-border-default rounded-lg px-2.5 py-1">
            <input
              type="checkbox"
              checked={includeGrounding}
              onChange={(e) => setIncludeGrounding(e.target.checked)}
              className="accent-brand-teal rounded"
            />
            <span>Use Course Materials</span>
          </label>

          {/* Clear history */}
          {normalizedMessages.length > 0 && (
            <Button
              variant="ghost"
              size="xs"
              onClick={onClearHistory}
              title="Clear active conversation"
            >
              Clear
            </Button>
          )}
        </div>
      </div>

      {/* Messages Feed */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
        {normalizedMessages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-6 space-y-6">
            <div className="max-w-md space-y-2">
              <div className="w-14 h-14 rounded-2xl bg-brand-teal/10 text-brand-teal border border-brand-teal/20 flex items-center justify-center mx-auto text-2xl">
                🎓
              </div>
              <h4 className="text-base font-bold text-text-primary">Welcome to your AI Twin</h4>
              <p className="text-xs text-text-muted leading-relaxed">
                Your personal study assistant. I can answer questions from your notes, explain complex concepts, generate practice quizzes, and guide your DSA and career preparation.
              </p>
            </div>

            {/* Quick Starters */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-w-xl w-full">
              {promptStarters.map((starter, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => onSendMessage(starter.prompt, includeGrounding)}
                  className="p-3 text-left rounded-xl bg-bg-surface-elevated border border-border-default/80 hover:border-brand-teal/40 hover:bg-brand-teal/5 transition-all group cursor-pointer"
                >
                  <span className="text-xs font-semibold text-text-primary group-hover:text-brand-teal block mb-1">
                    {starter.title} →
                  </span>
                  <span className="text-[11px] text-text-muted line-clamp-2">
                    "{starter.prompt}"
                  </span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          normalizedMessages.map((msg, index) => {
            const isUser = msg.sender === 'USER';

            return (
              <div
                key={msg.id || index}
                className={`flex gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
              >
                {!isUser && (
                  <div className="w-8 h-8 rounded-xl bg-brand-teal/15 border border-brand-teal/30 flex items-center justify-center text-brand-teal text-xs font-bold shrink-0 mt-0.5">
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
                  {/* Message content */}
                  {isUser ? (
                    <div className="whitespace-pre-wrap">{msg.message}</div>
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

                  {/* Sources / Citations */}
                  {!isUser && msg.citations && msg.citations.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-2 mt-2 border-t border-border-subtle/80">
                      {msg.citations.map((src, sIdx) => (
                        <span
                          key={sIdx}
                          className="text-[10px] px-2 py-0.5 rounded-md bg-bg-surface text-brand-teal font-semibold border border-brand-teal/30"
                          title={src.excerpt}
                        >
                          📄 {src.documentTitle || src}
                          {src.startPage ? ` (p. ${src.startPage}${src.endPage && src.endPage !== src.startPage ? `-${src.endPage}` : ''})` : ''}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Timestamp */}
                  <div
                    className={`text-[9px] text-right mt-1.5 ${
                      isUser ? 'text-white/70' : 'text-text-muted'
                    }`}
                  >
                    {msg.createdAt
                      ? new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                      : 'Just now'}
                  </div>
                </div>

                {isUser && (
                  <div className="w-8 h-8 rounded-xl bg-brand-navy border border-brand-teal/30 flex items-center justify-center text-white text-xs font-bold shrink-0 mt-0.5">
                    You
                  </div>
                )}
              </div>
            );
          })
        )}

        {/* Loading Bubble */}
        {isLoading && (
          <div className="flex gap-3 justify-start items-center">
            <div className="w-8 h-8 rounded-xl bg-brand-teal/15 border border-brand-teal/30 flex items-center justify-center text-brand-teal text-xs font-bold shrink-0">
              ST
            </div>
            <div className="bg-bg-surface-elevated border border-border-default rounded-2xl rounded-tl-xs p-3.5 flex items-center gap-2 text-xs text-text-muted">
              <span className="w-2 h-2 rounded-full bg-brand-teal animate-bounce" />
              <span className="w-2 h-2 rounded-full bg-brand-teal animate-bounce [animation-delay:0.2s]" />
              <span className="w-2 h-2 rounded-full bg-brand-teal animate-bounce [animation-delay:0.4s]" />
              <span className="text-[11px] ml-1">Searching notes and generating answer...</span>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input Box Footer */}
      <div className="p-3.5 sm:p-4 bg-bg-surface border-t border-border-default shrink-0">
        <form onSubmit={handleSubmit} className="flex items-end gap-2 sm:gap-3">
          <div className="flex-1 relative">
            <textarea
              rows={1}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask about your notes, concepts, exam questions, or coding practice... (Enter to send, Shift+Enter for new line)"
              className="w-full resize-none text-xs sm:text-sm bg-bg-surface-elevated border border-border-default rounded-xl p-3 text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-brand-teal min-h-[44px] max-h-32"
            />
          </div>

          <Button
            type="submit"
            variant="primary"
            disabled={!inputText.trim() || isLoading}
            className="h-[44px] px-5 text-xs sm:text-sm font-bold shrink-0"
          >
            Send
          </Button>
        </form>
      </div>
    </div>
  );
}
