import React from 'react';
import Badge from '../ui/Badge';

const COMPARISON_ROWS = [
  {
    feature: 'Grounded in Your Course Materials',
    description: 'Provides exact textbook page numbers, slide titles, and paragraph citations.',
    genericAi: 'No (hallucinates generic answers)',
    lms: 'No (merely hosts static files)',
    scholarTwin: 'Yes (Strict zero-hallucination RAG with page citations)',
  },
  {
    feature: 'OCR for Scanned Notes & Figures',
    description: 'Extracts text from handwritten notes, complex diagrams, and textbook scans.',
    genericAi: 'Limited (single image upload only)',
    lms: 'No',
    scholarTwin: 'Yes (Automated Tesseract OCR pipeline for 100MB files)',
  },
  {
    feature: 'Integrated DSA & Coding Tracker',
    description: '20 standard topics, complexity analysis, and automated spaced review.',
    genericAi: 'No (no persistent tracking)',
    lms: 'No',
    scholarTwin: 'Yes (Dedicated tracker with spaced repetition queue)',
  },
  {
    feature: '100-Point ATS Resume Intelligence',
    description: 'Rubric-based resume scoring, JD matching, and tech role benchmarks.',
    genericAi: 'No (generic text rewrites only)',
    lms: 'No',
    scholarTwin: 'Yes (Deterministic 100-pt rubric & role gap analytics)',
  },
  {
    feature: 'Longitudinal Academic Memory',
    description: 'Retains knowledge gaps, study streaks, and mastery over entire semesters.',
    genericAi: 'No (resets per chat session)',
    lms: 'Partial (grades only, no intelligence)',
    scholarTwin: 'Yes (Persistent cognitive graphs & retention trends)',
  },
  {
    feature: 'Strict Tenant Data Isolation',
    description: 'Personal study materials, notes, and resumes are strictly private.',
    genericAi: 'Varies (may train public models)',
    lms: 'Shared institutional server',
    scholarTwin: 'Yes (Authenticated tenant isolation & private database)',
  },
];

export default function ComparisonMatrix() {
  return (
    <section id="why-scholartwin" className="py-16 sm:py-24 bg-bg-surface border-b border-border-default transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto mb-16 space-y-3">
          <Badge variant="gold" size="sm">
            Product Differentiation
          </Badge>
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-black text-text-primary tracking-tight">
            Why AI ScholarTwin Outperforms Generic Tools
          </h2>
          <p className="text-text-secondary text-sm sm:text-base leading-relaxed">
            See how a dedicated academic intelligence ecosystem compares against general-purpose chatbots and conventional learning management systems.
          </p>
        </div>

        {/* Comparison Table */}
        <div className="max-w-5xl mx-auto rounded-2xl border border-border-default bg-bg-surface overflow-hidden shadow-lg">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="bg-bg-surface-elevated border-b border-border-default text-text-primary font-bold">
                  <th className="py-4 px-5 w-1/3">Capability / Feature</th>
                  <th className="py-4 px-4 w-1/5 text-text-muted">Generic AI (ChatGPT)</th>
                  <th className="py-4 px-4 w-1/5 text-text-muted">Traditional LMS</th>
                  <th className="py-4 px-5 w-1/3 bg-brand-teal/10 text-brand-teal font-extrabold border-l border-brand-teal/30">
                    AI ScholarTwin
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {COMPARISON_ROWS.map((row, idx) => (
                  <tr key={idx} className="hover:bg-bg-surface-hover/50 transition-colors">
                    <td className="py-4 px-5">
                      <p className="font-bold text-text-primary">{row.feature}</p>
                      <p className="text-[11px] text-text-muted mt-0.5">{row.description}</p>
                    </td>
                    <td className="py-4 px-4 text-xs text-text-secondary">
                      <span className="text-red-500 font-semibold mr-1">✕</span> {row.genericAi}
                    </td>
                    <td className="py-4 px-4 text-xs text-text-secondary">
                      <span className="text-red-500 font-semibold mr-1">✕</span> {row.lms}
                    </td>
                    <td className="py-4 px-5 text-xs font-semibold text-brand-teal dark:text-brand-teal-light bg-brand-teal/5 border-l border-brand-teal/20">
                      <span className="text-emerald-500 font-bold mr-1">✓</span> {row.scholarTwin}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}
