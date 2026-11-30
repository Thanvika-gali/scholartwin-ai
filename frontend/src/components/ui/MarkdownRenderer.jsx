import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeHighlight from 'rehype-highlight';
import 'highlight.js/styles/github-dark.css';

/**
 * Custom CodeBlock component for Markdown rendering.
 * Supports inline code badges and multi-line fenced code blocks with language banner & copy action.
 */
function CodeBlock({ children, className, ...props }) {
  const [copied, setCopied] = useState(false);
  const match = /language-(\w+)/.exec(className || '');
  const language = match ? match[1] : '';
  const codeContent = String(children).replace(/\n$/, '');

  // Detect inline code vs code block
  const isInline = !className && !language && !codeContent.includes('\n');

  if (isInline) {
    return (
      <code
        className="px-1.5 py-0.5 rounded-md bg-bg-surface-elevated text-brand-teal font-mono text-[11px] sm:text-xs font-semibold border border-border-default/70"
        {...props}
      >
        {children}
      </code>
    );
  }

  const handleCopy = () => {
    navigator.clipboard.writeText(codeContent);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="my-3 rounded-xl overflow-hidden border border-border-default bg-[#0b1624] shadow-sm">
      <div className="flex items-center justify-between px-3.5 py-1.5 bg-[#070f1a] border-b border-border-default/40 text-[11px] text-slate-300 font-mono">
        <span className="font-semibold uppercase tracking-wider">{language || 'CODE'}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="text-slate-300 hover:text-brand-gold transition-colors text-[11px] font-sans font-medium flex items-center gap-1 cursor-pointer"
          title="Copy code to clipboard"
        >
          {copied ? '✓ Copied' : 'Copy'}
        </button>
      </div>
      <div className="p-3.5 overflow-x-auto text-xs sm:text-[13px] font-mono leading-relaxed text-slate-100">
        <code className={className} {...props}>
          {children}
        </code>
      </div>
    </div>
  );
}

/**
 * Safe, robust Markdown renderer for AI Twin responses.
 * Strips legacy backend fallback prefixes and renders structured markdown cleanly.
 */
export default function MarkdownRenderer({ content }) {
  if (!content) return null;

  // Clean any legacy fallback or debug prefixes from historical messages
  const sanitizedContent = String(content)
    .replace(/^###\s*\[Rule-Based Fallback Response\]\s*\n*/i, '')
    .replace(/^\[Notice:\s*Gemini API is temporarily unavailable[^\]]*\]\s*\n*/i, '')
    .trim();

  return (
    <div className="markdown-body text-xs sm:text-sm leading-relaxed text-text-primary break-words">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeHighlight]}
        components={{
          h1: ({ children }) => (
            <h1 className="text-base sm:text-lg font-extrabold text-text-primary tracking-tight mt-3 mb-2 border-b border-border-default pb-1.5">
              {children}
            </h1>
          ),
          h2: ({ children }) => (
            <h2 className="text-sm sm:text-base font-bold text-text-primary tracking-tight mt-3 mb-1.5">
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3 className="text-xs sm:text-sm font-bold text-text-primary mt-2.5 mb-1 text-brand-teal">
              {children}
            </h3>
          ),
          h4: ({ children }) => (
            <h4 className="text-xs font-semibold text-text-primary mt-2 mb-1">
              {children}
            </h4>
          ),
          p: ({ children }) => (
            <p className="my-2 leading-relaxed text-text-primary">
              {children}
            </p>
          ),
          ul: ({ children }) => (
            <ul className="list-disc pl-5 my-2 space-y-1 text-text-primary">
              {children}
            </ul>
          ),
          ol: ({ children }) => (
            <ol className="list-decimal pl-5 my-2 space-y-1 text-text-primary">
              {children}
            </ol>
          ),
          li: ({ children }) => (
            <li className="leading-relaxed pl-0.5">
              {children}
            </li>
          ),
          blockquote: ({ children }) => (
            <blockquote className="border-l-3 border-brand-teal pl-3.5 py-1 my-2.5 bg-brand-teal/5 rounded-r-lg text-text-secondary italic">
              {children}
            </blockquote>
          ),
          table: ({ children }) => (
            <div className="my-3 overflow-x-auto rounded-xl border border-border-default shadow-xs">
              <table className="w-full text-left text-xs border-collapse">
                {children}
              </table>
            </div>
          ),
          thead: ({ children }) => (
            <thead className="bg-bg-surface-elevated border-b border-border-default text-text-primary font-bold">
              {children}
            </thead>
          ),
          th: ({ children }) => (
            <th className="px-3 py-2 text-xs font-bold text-text-primary">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="px-3 py-2 border-t border-border-subtle text-text-secondary">
              {children}
            </td>
          ),
          a: ({ href, children }) => (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="text-brand-teal font-medium underline underline-offset-2 hover:text-brand-gold transition-colors"
            >
              {children}
            </a>
          ),
          code: CodeBlock,
          hr: () => <hr className="my-3 border-border-default" />,
          strong: ({ children }) => (
            <strong className="font-bold text-text-primary">{children}</strong>
          ),
          em: ({ children }) => (
            <em className="italic text-text-secondary">{children}</em>
          ),
        }}
      >
        {sanitizedContent}
      </ReactMarkdown>
    </div>
  );
}
