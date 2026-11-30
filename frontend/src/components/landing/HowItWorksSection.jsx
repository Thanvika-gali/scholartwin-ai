import React from 'react';
import Badge from '../ui/Badge';

const STEPS = [
  {
    step: '01',
    title: 'Ingest & Ground',
    subtitle: 'Upload your syllabus, lecture notes, textbook PDFs, or slides.',
    description:
      'Our high-performance extraction pipeline parses up to 100MB documents, extracts text with OCR, splits into semantic chunks, and builds a dedicated knowledge graph strictly isolated to your profile.',
    icon: (
      <svg className="w-6 h-6 text-brand-teal" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
      </svg>
    ),
    artifact: 'Knowledge Chunks & OCR Embeddings',
  },
  {
    step: '02',
    title: 'Learn & Practice',
    subtitle: 'Converse with your AI Twin and conquer canonical algorithms.',
    description:
      'Study with an AI tutor that cites the exact page number of your professor’s slides. Solve problems across 20 standard DSA categories with automated spaced repetition schedules that prevent forgetting.',
    icon: (
      <svg className="w-6 h-6 text-brand-gold" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
      </svg>
    ),
    artifact: 'Grounded Citations & Spaced Queue',
  },
  {
    step: '03',
    title: 'Track & Elevate',
    subtitle: 'Audit resume readiness and close conceptual gaps before finals.',
    description:
      'Watch your 100-point ATS resume score climb, identify missing technical skills for top software engineering roles, and track memory retention across your entire computer science degree.',
    icon: (
      <svg className="w-6 h-6 text-emerald-600 dark:text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
      </svg>
    ),
    artifact: '100-Point ATS Score & Retention Graph',
  },
];

export default function HowItWorksSection() {
  return (
    <section id="how-it-works" className="py-16 sm:py-24 bg-bg-surface border-b border-border-default transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto mb-16 space-y-3">
          <Badge variant="gold" size="sm">
            Intuitive Academic Workflow
          </Badge>
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-black text-text-primary tracking-tight">
            How AI ScholarTwin Accelerates Your Learning
          </h2>
          <p className="text-text-secondary text-sm sm:text-base leading-relaxed">
            From raw textbook uploads to technical interview mastery in three cohesive, automated stages.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 relative">
          {STEPS.map((stepItem, idx) => (
            <div
              key={stepItem.step}
              className="relative rounded-2xl border border-border-default bg-bg-surface-elevated/40 p-6 sm:p-8 flex flex-col justify-between hover:border-brand-teal/40 hover:shadow-md transition-all"
            >
              <div>
                <div className="flex items-center justify-between mb-6">
                  <div className="w-12 h-12 rounded-xl bg-bg-surface border border-border-subtle flex items-center justify-center shadow-sm">
                    {stepItem.icon}
                  </div>
                  <span className="text-3xl font-black text-brand-gold/40 dark:text-brand-gold/30 font-mono">
                    {stepItem.step}
                  </span>
                </div>

                <h3 className="text-xl font-bold text-text-primary">
                  {stepItem.title}
                </h3>
                <p className="text-xs font-semibold text-brand-teal mt-1">
                  {stepItem.subtitle}
                </p>
                <p className="text-xs sm:text-sm text-text-secondary leading-relaxed mt-3">
                  {stepItem.description}
                </p>
              </div>

              <div className="pt-6 mt-6 border-t border-border-subtle">
                <span className="text-[10px] font-bold text-text-muted uppercase tracking-wider block">
                  Output Artifact
                </span>
                <span className="text-xs font-semibold text-text-primary mt-0.5 inline-block">
                  ✓ {stepItem.artifact}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
