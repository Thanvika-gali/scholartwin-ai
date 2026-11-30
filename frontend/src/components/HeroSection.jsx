import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import Button from './ui/Button';
import Badge from './ui/Badge';

export default function HeroSection() {
  const { isAuthenticated } = useAuth();

  return (
    <section className="relative overflow-hidden pt-12 pb-20 md:pt-20 md:pb-28 border-b border-border-default bg-bg-surface transition-colors">
      {/* Decorative Brand Ambient Glows */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[900px] h-[400px] bg-brand-teal/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute top-1/4 right-5 w-[450px] h-[350px] bg-brand-gold/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-10 left-10 w-[400px] h-[300px] bg-brand-teal/5 rounded-full blur-3xl pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center relative z-10 space-y-8">
        {/* Category Pill */}
        <div className="inline-flex items-center gap-2">
          <Badge
            variant="teal"
            size="sm"
            icon={<span className="w-2 h-2 rounded-full bg-brand-teal animate-pulse" />}
          >
            Personal Academic Intelligence Platform
          </Badge>
        </div>

        {/* Exact Hero Headline */}
        <h1 className="text-4xl sm:text-6xl md:text-7xl font-black tracking-tight text-text-primary leading-[1.1] max-w-5xl mx-auto">
          Your Academic Journey.{' '}
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-brand-teal via-brand-teal-light to-brand-gold">
            Intelligently Connected.
          </span>
        </h1>

        {/* Exact Hero Description */}
        <p className="max-w-3xl mx-auto text-base sm:text-lg md:text-xl text-text-secondary leading-relaxed font-normal">
          An AI-powered academic companion that understands your learning materials, tracks your progress, identifies knowledge gaps, and helps you build the skills needed for your future.
        </p>

        {/* High-Converting Action Buttons */}
        <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
          {isAuthenticated ? (
            <Link to="/dashboard">
              <Button variant="primary" size="lg" className="shadow-lg shadow-brand-teal/20 px-7 py-3 text-sm font-bold">
                Open Academic Workspace →
              </Button>
            </Link>
          ) : (
            <>
              <Link to="/register">
                <Button variant="primary" size="lg" className="shadow-lg shadow-brand-teal/20 px-7 py-3 text-sm font-bold">
                  Get Started Free
                </Button>
              </Link>
              <Link to="/login">
                <Button variant="secondary" size="lg" className="px-6 py-3 text-sm font-medium">
                  Sign In to Workspace
                </Button>
              </Link>
            </>
          )}
          <a href="#features">
            <Button variant="outline" size="lg" className="px-6 py-3 text-sm font-medium">
              Explore the Platform ↓
            </Button>
          </a>
        </div>

        {/* Authentic Capability Metrics */}
        <div className="pt-4 grid grid-cols-2 md:grid-cols-4 gap-3 max-w-4xl mx-auto text-left">
          <div className="p-3.5 rounded-2xl bg-bg-surface-elevated/70 border border-border-default backdrop-blur-sm shadow-sm">
            <span className="text-[10px] font-bold text-brand-teal uppercase tracking-wider block">
              Knowledge Ingestion
            </span>
            <p className="text-xs font-semibold text-text-primary mt-1">
              100MB PDF / DOCX & OCR Extraction
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-bg-surface-elevated/70 border border-border-default backdrop-blur-sm shadow-sm">
            <span className="text-[10px] font-bold text-brand-gold uppercase tracking-wider block">
              Algorithmic Engine
            </span>
            <p className="text-xs font-semibold text-text-primary mt-1">
              20 Core DSA Topics & Spaced Revision
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-bg-surface-elevated/70 border border-border-default backdrop-blur-sm shadow-sm">
            <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider block">
              Career Readiness
            </span>
            <p className="text-xs font-semibold text-text-primary mt-1">
              100-Point ATS Rubric & Role Radar
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-bg-surface-elevated/70 border border-border-default backdrop-blur-sm shadow-sm">
            <span className="text-[10px] font-bold text-brand-teal-light uppercase tracking-wider block">
              Curriculum Grounding
            </span>
            <p className="text-xs font-semibold text-text-primary mt-1">
              Zero-Hallucination Page Citations
            </p>
          </div>
        </div>

        {/* SaaS Product Command Center Mockup Preview */}
        <div className="pt-8 max-w-5xl mx-auto">
          <div className="rounded-2xl border border-border-default bg-bg-page shadow-2xl overflow-hidden text-left transition-all">
            {/* Top Mock Window Bar */}
            <div className="px-4 py-3 bg-bg-surface-elevated border-b border-border-default flex items-center justify-between gap-4">
              <div className="flex items-center space-x-2">
                <span className="w-3 h-3 rounded-full bg-red-500/80 inline-block" />
                <span className="w-3 h-3 rounded-full bg-amber-500/80 inline-block" />
                <span className="w-3 h-3 rounded-full bg-emerald-500/80 inline-block" />
                <span className="text-[11px] font-mono text-text-muted ml-3 hidden sm:inline">
                  app.scholartwin.ai/workspace/academic-intelligence
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-brand-teal/15 text-brand-teal text-[11px] font-semibold border border-brand-teal/30">
                  <span className="w-1.5 h-1.5 rounded-full bg-brand-teal animate-pulse" />
                  Twin Synced
                </span>
              </div>
            </div>

            {/* Dashboard Mock Content: 3-column view */}
            <div className="p-4 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-4 bg-bg-page">
              {/* Left Column: Knowledge Vault */}
              <div className="md:col-span-4 rounded-xl border border-border-default bg-bg-surface p-4 space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-border-subtle">
                  <span className="text-xs font-bold text-text-primary uppercase tracking-wider">
                    Knowledge Vault
                  </span>
                  <Badge variant="teal" size="xs">
                    42 Ingested
                  </Badge>
                </div>

                <div className="space-y-2">
                  <div className="p-2.5 rounded-lg bg-bg-surface-elevated border border-border-subtle text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-text-primary truncate">Distributed_Systems.pdf</span>
                      <span className="text-[10px] text-brand-teal font-mono">OCR Active</span>
                    </div>
                    <p className="text-[11px] text-text-muted mt-1">128 pages • 42 semantic chunks</p>
                  </div>

                  <div className="p-2.5 rounded-lg bg-bg-surface-elevated border border-border-subtle text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-text-primary truncate">Database_Internals.docx</span>
                      <span className="text-[10px] text-text-muted">Indexed</span>
                    </div>
                    <p className="text-[11px] text-text-muted mt-1">B-Tree indexing & Write-ahead log</p>
                  </div>

                  <div className="p-2.5 rounded-lg bg-bg-surface-elevated border border-border-subtle text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-text-primary truncate">Compiler_Design_Notes.pdf</span>
                      <span className="text-[10px] text-text-muted">Indexed</span>
                    </div>
                    <p className="text-[11px] text-text-muted mt-1">LR(1) Parsers & Syntax Trees</p>
                  </div>
                </div>
              </div>

              {/* Middle Column: Grounded AI Twin Chat Session */}
              <div className="md:col-span-5 rounded-xl border border-border-default bg-bg-surface p-4 flex flex-col justify-between space-y-3">
                <div>
                  <div className="flex items-center justify-between pb-2 border-b border-border-subtle">
                    <span className="text-xs font-bold text-text-primary uppercase tracking-wider">
                      Study Twin (Curriculum Grounded)
                    </span>
                    <span className="text-[11px] text-brand-gold font-medium">Gemini 2.5 Flash</span>
                  </div>

                  <div className="space-y-3 mt-3 text-xs">
                    <div className="p-2.5 rounded-lg bg-bg-surface-elevated text-text-primary ml-4 border border-border-subtle">
                      <p className="font-medium">
                        "How does Raft handle leader election according to my uploaded textbook chapter?"
                      </p>
                    </div>

                    <div className="p-3 rounded-lg bg-brand-teal/10 border border-brand-teal/20 text-text-primary space-y-2">
                      <p className="leading-relaxed">
                        In Raft, followers transition to candidate when randomized election timers expire. Candidates request votes from peers and become leader upon receiving majority consensus.
                      </p>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        <span className="px-2 py-0.5 rounded-md bg-bg-surface text-[10px] font-semibold text-brand-teal border border-brand-teal/30">
                          📄 Distributed_Systems.pdf (p. 84)
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-bg-surface text-[10px] font-semibold text-brand-teal border border-brand-teal/30">
                          📌 Lecture_7_Raft.pdf (Slide 19)
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-border-subtle flex items-center gap-2">
                  <div className="flex-1 px-3 py-1.5 rounded-lg bg-bg-surface-elevated text-text-muted text-xs border border-border-subtle">
                    Ask your personal knowledge base...
                  </div>
                  <div className="px-3 py-1.5 rounded-lg bg-brand-teal text-white text-xs font-semibold">
                    Ask
                  </div>
                </div>
              </div>

              {/* Right Column: Mastery & Career Readiness */}
              <div className="md:col-span-3 rounded-xl border border-border-default bg-bg-surface p-4 space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-border-subtle">
                  <span className="text-xs font-bold text-text-primary uppercase tracking-wider">
                    Readiness Radar
                  </span>
                  <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-bold">Top Tier</span>
                </div>

                <div className="space-y-3">
                  <div className="p-2.5 rounded-lg bg-bg-surface-elevated border border-border-subtle">
                    <span className="text-[10px] uppercase font-bold text-text-muted">DSA Topic Mastery</span>
                    <div className="flex items-baseline justify-between mt-0.5">
                      <span className="text-base font-black text-text-primary">18 / 20</span>
                      <span className="text-xs font-semibold text-brand-gold">90%</span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-bg-subtle mt-1.5 overflow-hidden">
                      <div className="w-[90%] h-full bg-brand-gold rounded-full" />
                    </div>
                  </div>

                  <div className="p-2.5 rounded-lg bg-bg-surface-elevated border border-border-subtle">
                    <span className="text-[10px] uppercase font-bold text-text-muted">ATS Resume Score</span>
                    <div className="flex items-baseline justify-between mt-0.5">
                      <span className="text-base font-black text-emerald-600 dark:text-emerald-400">92 / 100</span>
                      <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">SDE 1</span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-bg-subtle mt-1.5 overflow-hidden">
                      <div className="w-[92%] h-full bg-emerald-500 rounded-full" />
                    </div>
                  </div>

                  <div className="p-2.5 rounded-lg bg-bg-surface-elevated border border-border-subtle">
                    <span className="text-[10px] uppercase font-bold text-text-muted">Spaced Review Queue</span>
                    <p className="text-xs font-bold text-text-primary mt-1">
                      Binary Search Trees
                    </p>
                    <p className="text-[11px] text-brand-teal mt-0.5">Due in 4 hours</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
