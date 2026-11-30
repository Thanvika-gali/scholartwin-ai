import React from 'react';
import { Link } from 'react-router-dom';

export default function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="bg-bg-surface border-t border-border-default pt-14 pb-10 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-10">
          {/* Brand & Mission */}
          <div className="md:col-span-1 space-y-3">
            <Link to="/" className="flex items-center space-x-2.5 group">
              <div className="w-8 h-8 rounded-xl bg-brand-navy border border-brand-teal/40 flex items-center justify-center text-white font-extrabold text-xs tracking-wider">
                <span className="text-brand-gold">S</span>
                <span className="text-brand-teal">T</span>
              </div>
              <span className="text-base font-bold text-text-primary tracking-tight">
                AI ScholarTwin
              </span>
            </Link>
            <p className="text-xs text-text-secondary leading-relaxed">
              Personal academic intelligence platform engineered for computer science scholars. Ingest course materials, conquer algorithms, and build your engineering career.
            </p>
          </div>

          {/* Core Workspaces */}
          <div className="space-y-2.5">
            <span className="text-xs font-bold text-text-primary uppercase tracking-wider block">
              Workspaces
            </span>
            <ul className="space-y-1.5 text-xs text-text-secondary">
              <li>
                <Link to="/knowledge-hub" className="hover:text-brand-teal transition-colors">
                  Knowledge Hub 2.0 (100MB & OCR)
                </Link>
              </li>
              <li>
                <Link to="/dsa" className="hover:text-brand-teal transition-colors">
                  DSA & Coding Progress Engine
                </Link>
              </li>
              <li>
                <Link to="/career" className="hover:text-brand-teal transition-colors">
                  Career Hub & 100-Point ATS
                </Link>
              </li>
              <li>
                <Link to="/learning" className="hover:text-brand-teal transition-colors">
                  Personalized Learning Planner
                </Link>
              </li>
              <li>
                <Link to="/intelligence" className="hover:text-brand-teal transition-colors">
                  Cognitive Memory & Insights
                </Link>
              </li>
            </ul>
          </div>

          {/* Capabilities */}
          <div className="space-y-2.5">
            <span className="text-xs font-bold text-text-primary uppercase tracking-wider block">
              Core Capabilities
            </span>
            <ul className="space-y-1.5 text-xs text-text-secondary">
              <li>
                <a href="#features" className="hover:text-brand-teal transition-colors">
                  Zero-Hallucination Page Citations
                </a>
              </li>
              <li>
                <a href="#features" className="hover:text-brand-teal transition-colors">
                  20 Canonical DSA Topics
                </a>
              </li>
              <li>
                <a href="#features" className="hover:text-brand-teal transition-colors">
                  Cognitive Spaced Repetition Queue
                </a>
              </li>
              <li>
                <a href="#features" className="hover:text-brand-teal transition-colors">
                  100-Pt ATS Diagnostic Rubric
                </a>
              </li>
              <li>
                <a href="#why-scholartwin" className="hover:text-brand-teal transition-colors">
                  Why AI ScholarTwin
                </a>
              </li>
            </ul>
          </div>

          {/* Security & Access */}
          <div className="space-y-2.5">
            <span className="text-xs font-bold text-text-primary uppercase tracking-wider block">
              Account & Privacy
            </span>
            <ul className="space-y-1.5 text-xs text-text-secondary">
              <li>
                <Link to="/login" className="hover:text-brand-teal transition-colors">
                  Sign In to Workspace
                </Link>
              </li>
              <li>
                <Link to="/register" className="hover:text-brand-teal transition-colors">
                  Create Free Account
                </Link>
              </li>
              <li>
                <span className="text-text-muted">Tenant-Isolated Database</span>
              </li>
              <li>
                <span className="text-text-muted">Strict Academic Data Privacy</span>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Metadata Bar */}
        <div className="pt-6 border-t border-border-subtle flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-text-muted">
          <p>© {currentYear} AI ScholarTwin. All rights reserved.</p>
          <div className="flex flex-wrap items-center gap-3 sm:gap-4">
            <span>Enterprise-Grade Encryption</span>
            <span>•</span>
            <span>Private Tenant Storage</span>
            <span>•</span>
            <span>Powered by Google Gemini 2.5 Flash</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
