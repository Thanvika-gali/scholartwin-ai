import React, { useState } from 'react';
import Badge from '../ui/Badge';

const TABS = [
  { id: 'command-center', label: 'Command Center', icon: '⚡' },
  { id: 'knowledge-vault', label: 'Knowledge Hub', icon: '📚' },
  { id: 'study-twin', label: 'AI Study Twin', icon: '🤖' },
  { id: 'dsa-tracker', label: 'DSA Intelligence', icon: '💻' },
  { id: 'career-studio', label: 'Career Hub', icon: '🎯' },
];

export default function ProductShowcase() {
  const [activeTab, setActiveTab] = useState('command-center');

  return (
    <section className="py-16 sm:py-24 bg-bg-surface-elevated/20 border-b border-border-default transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto mb-12 space-y-3">
          <Badge variant="teal" size="sm">
            Live Platform Architecture
          </Badge>
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-black text-text-primary tracking-tight">
            Explore the ScholarTwin Ecosystem
          </h2>
          <p className="text-text-secondary text-sm sm:text-base leading-relaxed">
            Switch between workspaces to see how ScholarTwin connects daily coursework, algorithmic mastery, and career readiness.
          </p>
        </div>

        {/* Tab Controls */}
        <div className="flex flex-wrap items-center justify-center gap-2 mb-8">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer flex items-center gap-2 ${
                activeTab === tab.id
                  ? 'bg-brand-teal text-white shadow-md shadow-brand-teal/20 scale-[1.02]'
                  : 'bg-bg-surface border border-border-default text-text-secondary hover:text-text-primary hover:border-brand-teal/40'
              }`}
            >
              <span>{tab.icon}</span>
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        {/* Tab Content Display */}
        <div className="max-w-5xl mx-auto rounded-2xl border border-border-default bg-bg-surface p-6 sm:p-8 shadow-xl">
          {activeTab === 'command-center' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border-subtle">
                <div>
                  <h3 className="text-xl font-bold text-text-primary">
                    Academic Command Center
                  </h3>
                  <p className="text-xs text-text-secondary mt-0.5">
                    Unified cockpit tracking study streaks, upcoming revisions, and active semester courses.
                  </p>
                </div>
                <Badge variant="teal">Real-Time Sync</Badge>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="p-4 rounded-xl bg-bg-surface-elevated border border-border-subtle">
                  <span className="text-[10px] font-bold text-text-muted uppercase">Active Streak</span>
                  <p className="text-2xl font-black text-brand-teal mt-1">14 Days</p>
                  <span className="text-[11px] text-text-secondary">Consistent daily study</span>
                </div>
                <div className="p-4 rounded-xl bg-bg-surface-elevated border border-border-subtle">
                  <span className="text-[10px] font-bold text-text-muted uppercase">Documents Ingested</span>
                  <p className="text-2xl font-black text-text-primary mt-1">28 Files</p>
                  <span className="text-[11px] text-text-secondary">3,420 pages indexed</span>
                </div>
                <div className="p-4 rounded-xl bg-bg-surface-elevated border border-border-subtle">
                  <span className="text-[10px] font-bold text-text-muted uppercase">DSA Problems</span>
                  <p className="text-2xl font-black text-brand-gold mt-1">164 Solved</p>
                  <span className="text-[11px] text-text-secondary">Across 20 categories</span>
                </div>
                <div className="p-4 rounded-xl bg-bg-surface-elevated border border-border-subtle">
                  <span className="text-[10px] font-bold text-text-muted uppercase">ATS Score</span>
                  <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">92 / 100</p>
                  <span className="text-[11px] text-text-secondary">Software Engineer 1</span>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'knowledge-vault' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border-subtle">
                <div>
                  <h3 className="text-xl font-bold text-text-primary">
                    Smart Knowledge Hub 2.0
                  </h3>
                  <p className="text-xs text-text-secondary mt-0.5">
                    Centralized document repository with 100MB multi-format upload, Tesseract OCR, and deep chunk inspector.
                  </p>
                </div>
                <Badge variant="teal">100MB PDF / DOCX & OCR</Badge>
              </div>

              <div className="space-y-3">
                <div className="p-3.5 rounded-xl bg-bg-surface-elevated border border-border-subtle flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <span className="px-2 py-1 rounded bg-red-500/15 text-red-600 dark:text-red-400 font-bold text-xs border border-red-500/20">PDF</span>
                    <div>
                      <p className="text-sm font-semibold text-text-primary">Operating_Systems_Three_Easy_Pieces.pdf</p>
                      <p className="text-xs text-text-muted">614 pages • 218 semantic chunks • OCR Applied for Virtualization diagrams</p>
                    </div>
                  </div>
                  <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-full">Indexed</span>
                </div>

                <div className="p-3.5 rounded-xl bg-bg-surface-elevated border border-border-subtle flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <span className="px-2 py-1 rounded bg-blue-500/15 text-blue-600 dark:text-blue-400 font-bold text-xs border border-blue-500/20">DOCX</span>
                    <div>
                      <p className="text-sm font-semibold text-text-primary">Distributed_Consensus_Lab_Report.docx</p>
                      <p className="text-xs text-text-muted">45 pages • Raft vs Multi-Paxos implementation benchmarks</p>
                    </div>
                  </div>
                  <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-full">Indexed</span>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'study-twin' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border-subtle">
                <div>
                  <h3 className="text-xl font-bold text-text-primary">
                    Curriculum Grounded AI Study Twin
                  </h3>
                  <p className="text-xs text-text-secondary mt-0.5">
                    Multi-turn conversational RAG powered by Google Gemini 2.5 Flash with strict zero-hallucination citations.
                  </p>
                </div>
                <Badge variant="gold">Strict Citations</Badge>
              </div>

              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-bg-surface-elevated border border-border-subtle text-xs space-y-1">
                  <span className="font-bold text-brand-gold uppercase tracking-wider text-[10px]">Student Question</span>
                  <p className="text-sm font-medium text-text-primary">
                    "What is the difference between Write-Ahead Logging (WAL) and Shadow Paging in database crash recovery?"
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-brand-teal/10 border border-brand-teal/20 text-xs text-text-primary space-y-3">
                  <span className="font-bold text-brand-teal uppercase tracking-wider text-[10px]">AI Study Twin Answer</span>
                  <p className="text-sm leading-relaxed">
                    According to your uploaded notes on Database Internals (p. 214), WAL appends all modifications sequentially to disk before updating table pages, enabling sequential write performance. In contrast, shadow paging (p. 219) duplicates the page table without write-ahead logging, incurring high random I/O overhead.
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <span className="px-2.5 py-1 rounded-lg bg-bg-surface text-brand-teal font-semibold text-xs border border-brand-teal/30">
                      📄 Database_Systems.pdf (Page 214)
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-bg-surface text-brand-teal font-semibold text-xs border border-brand-teal/30">
                      📄 Database_Systems.pdf (Page 219)
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'dsa-tracker' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border-subtle">
                <div>
                  <h3 className="text-xl font-bold text-text-primary">
                    DSA & Coding Progress Engine
                  </h3>
                  <p className="text-xs text-text-secondary mt-0.5">
                    Master 20 canonical CS topics with time & space complexity analysis and spaced repetition review queues.
                  </p>
                </div>
                <Badge variant="teal">20 Standard Topics</Badge>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3.5 rounded-xl bg-bg-surface-elevated border border-border-subtle space-y-1">
                  <span className="font-bold text-text-primary">Binary Search & Trees</span>
                  <p className="text-text-muted">Mastery: 92% • 18 Solved</p>
                  <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold block">Spaced Revision: Cleared</span>
                </div>
                <div className="p-3.5 rounded-xl bg-bg-surface-elevated border border-border-subtle space-y-1">
                  <span className="font-bold text-text-primary">Dynamic Programming</span>
                  <p className="text-text-muted">Mastery: 74% • 26 Solved</p>
                  <span className="text-[11px] text-amber-600 dark:text-amber-400 font-semibold block">Spaced Revision: 2 Due Today</span>
                </div>
                <div className="p-3.5 rounded-xl bg-bg-surface-elevated border border-border-subtle space-y-1">
                  <span className="font-bold text-text-primary">Graphs & Topological Sort</span>
                  <p className="text-text-muted">Mastery: 86% • 22 Solved</p>
                  <span className="text-[11px] text-brand-teal font-semibold block">Spaced Revision: Due in 2 Days</span>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'career-studio' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border-subtle">
                <div>
                  <h3 className="text-xl font-bold text-text-primary">
                    Career & Resume Intelligence Studio
                  </h3>
                  <p className="text-xs text-text-secondary mt-0.5">
                    100-point rubric ATS diagnostic, job description matching, and prioritized action plan roadmaps.
                  </p>
                </div>
                <Badge variant="success">100-Point Rubric</Badge>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="p-4 rounded-xl bg-bg-surface-elevated border border-border-subtle space-y-2">
                  <span className="font-bold text-text-primary uppercase tracking-wider text-[11px]">Rubric Diagnostic Breakdown</span>
                  <div className="space-y-1.5 pt-1">
                    <div className="flex justify-between">
                      <span className="text-text-secondary">Impact & Quantified Results</span>
                      <span className="font-bold text-emerald-600 dark:text-emerald-400">23 / 25</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-text-secondary">Technical Core Competencies</span>
                      <span className="font-bold text-emerald-600 dark:text-emerald-400">24 / 25</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-text-secondary">Formatting & ATS Parsability</span>
                      <span className="font-bold text-emerald-600 dark:text-emerald-400">25 / 25</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-text-secondary">Project Depth & Architecture</span>
                      <span className="font-bold text-brand-gold">20 / 25</span>
                    </div>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-bg-surface-elevated border border-border-subtle space-y-2">
                  <span className="font-bold text-text-primary uppercase tracking-wider text-[11px]">Recommended Engineering Action</span>
                  <p className="text-text-secondary leading-relaxed pt-1">
                    Add production concurrency benchmarks to your distributed cache project. Target keyword coverage for <strong>Kafka</strong>, <strong>Redis Clustering</strong>, and <strong>gRPC</strong> will increase your SDE 1 match to 96%.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
