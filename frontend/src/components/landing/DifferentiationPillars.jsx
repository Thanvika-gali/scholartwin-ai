import React from 'react';
import Badge from '../ui/Badge';

const PILLARS = [
  {
    id: 'personal-ai-knowledge',
    title: 'Personal AI Knowledge',
    tagline: 'Grounded RAG with Exact Page Citations',
    description:
      'Turn dense textbooks, research papers, and lecture slides into an interactive knowledge vault. With OCR support for scanned notes and multi-format extraction up to 100MB, every answer is verified against your actual course materials.',
    badge: 'Zero Hallucination',
    badgeVariant: 'teal',
    icon: (
      <svg className="w-6 h-6 text-brand-teal" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
      </svg>
    ),
    highlights: [
      'PDF & DOCX ingestion up to 100MB',
      'Tesseract OCR for diagrams and handwritten scans',
      'Exact page number & paragraph citations',
      'User-isolated private document vector index',
    ],
  },
  {
    id: 'learning-insights',
    title: 'Intelligent Learning Insights',
    tagline: 'Cognitive Knowledge Graph & Memory Decay',
    description:
      'Map your conceptual understanding across courses. Our cognitive engine models prerequisite dependencies, tracks forgetting curves, and schedules automated spaced revision before memory decays.',
    badge: 'Cognitive Science',
    badgeVariant: 'gold',
    icon: (
      <svg className="w-6 h-6 text-brand-gold" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
      </svg>
    ),
    highlights: [
      'Automated conceptual prerequisite graphs',
      'Forgetting curve tracking & decay reminders',
      'Study priority ranking across semester topics',
      'Longitudinal academic retention metrics',
    ],
  },
  {
    id: 'adaptive-intelligence',
    title: 'Adaptive Academic Intelligence',
    tagline: 'Weak Area Diagnostics & Targeted Quizzes',
    description:
      'Identify conceptual blind spots before exam day. AI ScholarTwin continuously analyzes your study sessions and assessment scores to generate targeted practice questions grounded directly in your syllabus.',
    badge: 'Exam Mastery',
    badgeVariant: 'teal',
    icon: (
      <svg className="w-6 h-6 text-brand-teal" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
      </svg>
    ),
    highlights: [
      'Automatic knowledge gap identification',
      'Personalized adaptive practice exams',
      'Detailed rationale with curriculum citations',
      'Course-wide retention and mastery trends',
    ],
  },
  {
    id: 'dsa-intelligence',
    title: 'DSA & Algorithmic Intelligence',
    tagline: '20 Canonical Topics & Spaced Revision',
    description:
      'Conquer technical interview preparation with structured mastery. Track 20 foundational computer science topics—from Two Pointers to Dynamic Programming—with automated spaced repetition so you never forget problem patterns.',
    badge: 'Interview Ready',
    badgeVariant: 'gold',
    icon: (
      <svg className="w-6 h-6 text-brand-gold" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
      </svg>
    ),
    highlights: [
      '20 standard data structures & algorithms topics',
      'Automated spaced repetition review queues',
      'Time & space complexity auditing',
      'LeetCode and custom problem attempt tracking',
    ],
  },
  {
    id: 'career-intelligence',
    title: 'Career & Resume Intelligence',
    tagline: '100-Point ATS Scoring & Role Benchmarks',
    description:
      'Bridge the gap between academic theory and industry hiring standards. Evaluate your resume against a rigorous 100-point rubric, analyze skill gaps against target roles (SDE, Backend, DevOps, AI), and receive prioritized action roadmaps.',
    badge: 'Industry Aligned',
    badgeVariant: 'teal',
    icon: (
      <svg className="w-6 h-6 text-emerald-600 dark:text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
      </svg>
    ),
    highlights: [
      '100-point rubric ATS diagnostic scanner',
      'Target role benchmark simulator (SDE, AI, Cloud)',
      'Job description skill gap matcher',
      'High-impact keyword & project recommendations',
    ],
  },
  {
    id: 'learning-planner',
    title: 'Personalized Learning Planner',
    tagline: 'Dynamic Roadmaps & Cognitive Load Balancing',
    description:
      'Transform overwhelming semesters into structured, achievable milestones. Our intelligent planner balances homework, exam prep, and coding practice dynamically according to your real performance data.',
    badge: 'Adaptive Schedule',
    badgeVariant: 'gold',
    icon: (
      <svg className="w-6 h-6 text-brand-gold" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
      </svg>
    ),
    highlights: [
      'Multi-week adaptive study roadmaps',
      'Real-time cognitive workload balancing',
      'Automated milestone adjustments based on progress',
      'Seamless sync between exams and coding goals',
    ],
  },
];

export default function DifferentiationPillars() {
  return (
    <section id="features" className="py-16 sm:py-24 bg-bg-surface-elevated/40 border-b border-border-default transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-16 space-y-3">
          <Badge variant="teal" size="sm">
            Core Differentiation
          </Badge>
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-black text-text-primary tracking-tight">
            Engineered Specifically for Computer Science Scholars
          </h2>
          <p className="text-text-secondary text-sm sm:text-base leading-relaxed">
            Unlike generic chatbots or static learning management systems, AI ScholarTwin creates a persistent, unified cognitive architecture connecting your notes, code, and career goals.
          </p>
        </div>

        {/* 6 Pillars Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {PILLARS.map((pillar) => (
            <div
              key={pillar.id}
              className="rounded-2xl border border-border-default bg-bg-surface p-6 flex flex-col justify-between hover:border-brand-teal/50 hover:shadow-lg transition-all duration-200 group"
            >
              <div>
                <div className="flex items-center justify-between gap-3 mb-4">
                  <div className="w-12 h-12 rounded-xl bg-bg-surface-elevated border border-border-subtle flex items-center justify-center group-hover:scale-105 transition-transform">
                    {pillar.icon}
                  </div>
                  <Badge variant={pillar.badgeVariant} size="xs">
                    {pillar.badge}
                  </Badge>
                </div>

                <h3 className="text-lg font-bold text-text-primary group-hover:text-brand-teal transition-colors">
                  {pillar.title}
                </h3>
                <p className="text-xs font-semibold text-brand-gold mt-1">
                  {pillar.tagline}
                </p>
                <p className="text-xs text-text-secondary leading-relaxed mt-2.5">
                  {pillar.description}
                </p>
              </div>

              <div className="pt-5 mt-5 border-t border-border-subtle space-y-2">
                {pillar.highlights.map((highlight, idx) => (
                  <div key={idx} className="flex items-center gap-2 text-xs text-text-primary">
                    <svg className="w-3.5 h-3.5 text-brand-teal shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                    </svg>
                    <span>{highlight}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
