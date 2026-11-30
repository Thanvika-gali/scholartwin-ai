import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import {
  fetchDashboardSummary,
  fetchDsaDashboard,
  fetchDsaRevisions,
  fetchCareerDashboardSummary,
  fetchDailyPlanApi,
} from '../services/api';
import KnowledgeItemModal from '../components/KnowledgeItemModal';
import KnowledgeItemViewModal from '../components/KnowledgeItemViewModal';
import DocumentUploadModal from '../components/DocumentUploadModal';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import Alert from '../components/ui/Alert';

export default function DashboardPage() {
  const { user } = useAuth();

  // Metrics states
  const [knowledgeSummary, setKnowledgeSummary] = useState({
    totalItems: 0,
    totalNotes: 0,
    totalLinks: 0,
    totalDocuments: 0,
    recentItems: [],
  });
  const [dsaSummary, setDsaSummary] = useState(null);
  const [dsaRevisions, setDsaRevisions] = useState({ overdue: [], dueToday: [] });
  const [careerSummary, setCareerSummary] = useState(null);
  const [todayTasks, setTodayTasks] = useState([]);

  // UI state
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  // Modals
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [noteModalType, setNoteModalType] = useState('NOTE');
  const [viewingItem, setViewingItem] = useState(null);

  const loadAllMetrics = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    const todayDate = new Date().toISOString().split('T')[0];

    const [kRes, dsaRes, revRes, careerRes, planRes] = await Promise.allSettled([
      fetchDashboardSummary(),
      fetchDsaDashboard(),
      fetchDsaRevisions(),
      fetchCareerDashboardSummary(),
      fetchDailyPlanApi(todayDate),
    ]);

    if (kRes.status === 'fulfilled') {
      setKnowledgeSummary(kRes.value || {});
    }
    if (dsaRes.status === 'fulfilled') {
      setDsaSummary(dsaRes.value || null);
    }
    if (revRes.status === 'fulfilled') {
      setDsaRevisions({
        overdue: revRes.value?.overdue || [],
        dueToday: revRes.value?.dueToday || [],
      });
    }
    if (careerRes.status === 'fulfilled') {
      setCareerSummary(careerRes.value || null);
    }
    if (planRes.status === 'fulfilled' && planRes.value?.tasks) {
      setTodayTasks(planRes.value.tasks);
    }

    setIsLoading(false);
  }, []);

  useEffect(() => {
    loadAllMetrics();
  }, [loadAllMetrics]);

  const handleOpenNote = (type = 'NOTE') => {
    setNoteModalType(type);
    setNoteModalOpen(true);
  };

  const dueRevisionsTotal = (dsaRevisions.overdue.length || 0) + (dsaRevisions.dueToday.length || 0);
  const totalMaterials = (knowledgeSummary.totalDocuments || 0) + (knowledgeSummary.totalNotes || 0) + (knowledgeSummary.totalLinks || 0);

  // Greeting date
  const todayFormatted = new Date().toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  const nextActionItem = dsaRevisions.overdue[0] || dsaRevisions.dueToday[0] || null;

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      {/* 1. Welcoming Student Header */}
      <section className="bg-bg-surface border border-border-default rounded-3xl p-6 sm:p-8 relative overflow-hidden shadow-sm transition-colors">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 relative z-10">
          <div className="space-y-2 min-w-0">
            <div className="flex items-center gap-2 text-xs font-semibold text-text-muted">
              <span>{todayFormatted}</span>
              <span>•</span>
              <span className="text-brand-teal">Active Study Session</span>
            </div>

            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-text-primary tracking-tight">
              Welcome back,{' '}
              <span className="text-brand-teal dark:text-brand-teal-light">
                {user?.fullName?.split(' ')[0] || 'Student'}
              </span>
            </h1>

            <p className="text-xs sm:text-sm text-text-secondary max-w-2xl leading-relaxed">
              Here is your learning summary for today. Review upcoming revisions, continue with your course materials, or practice algorithmic problems.
            </p>
          </div>

          {/* Useful Quick Action Buttons */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Button
              variant="primary"
              size="sm"
              onClick={() => setUploadModalOpen(true)}
              icon={
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                </svg>
              }
            >
              Upload Material
            </Button>

            <Button
              variant="secondary"
              size="sm"
              onClick={() => handleOpenNote('NOTE')}
              icon={
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
              }
            >
              New Note
            </Button>

            <Link to="/ai-twin">
              <Button
                variant="outline"
                size="sm"
                icon={<span>✨</span>}
              >
                Ask AI Twin
              </Button>
            </Link>

            <Link to="/dsa">
              <Button
                variant="outline"
                size="sm"
                icon={
                  <svg className="w-4 h-4 text-brand-teal" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
                  </svg>
                }
              >
                Practice DSA
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {error && (
        <Alert variant="danger" onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {/* 2. Continue Learning Hero Action Card */}
      <section className="bg-gradient-to-r from-brand-navy to-brand-navy-card rounded-2xl p-5 sm:p-6 text-white border border-brand-teal/30 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <div className="flex items-center gap-2">
            <Badge variant="teal" size="xs">
              Continue Learning
            </Badge>
            {dueRevisionsTotal > 0 && (
              <span className="text-xs text-brand-gold font-semibold">
                • {dueRevisionsTotal} algorithm revision{dueRevisionsTotal > 1 ? 's' : ''} due today
              </span>
            )}
          </div>
          <h2 className="text-lg sm:text-xl font-bold tracking-tight text-white truncate">
            {nextActionItem
              ? `Review: ${nextActionItem.problemTitle}`
              : knowledgeSummary.recentItems[0]
              ? `Continue Reading: ${knowledgeSummary.recentItems[0].title}`
              : 'Start your study session with course materials'}
          </h2>
          <p className="text-xs text-slate-300">
            {nextActionItem
              ? `Topic: ${nextActionItem.primaryTopic} • Scheduled spaced revision to prevent forgetting.`
              : knowledgeSummary.recentItems[0]
              ? `Resume where you left off in your study materials.`
              : 'Upload lecture slides, textbooks, or notes to get AI-grounded explanations.'}
          </p>
        </div>

        <div className="shrink-0 flex items-center gap-3">
          {nextActionItem ? (
            <Link to="/dsa">
              <Button variant="primary" size="md" className="font-bold shadow-md">
                Review Problem →
              </Button>
            </Link>
          ) : (
            <Link to="/learning">
              <Button variant="primary" size="md" className="font-bold shadow-md">
                Open Study Materials →
              </Button>
            </Link>
          )}
        </div>
      </section>

      {/* 3. Simple Learning Progress Overview (4 Clean Cards) */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        {/* Card 1: Study Streak */}
        <div className="p-4 sm:p-5 rounded-2xl bg-bg-surface border border-border-default shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-text-muted uppercase tracking-wider">
              Study Streak
            </span>
            <span className="text-lg">🔥</span>
          </div>
          <div className="mt-2">
            <p className="text-2xl sm:text-3xl font-black text-text-primary">
              {isLoading ? '...' : `${dsaSummary?.currentStreakDays || 0} Days`}
            </p>
            <p className="text-[11px] text-text-muted mt-0.5">
              Best: {dsaSummary?.longestStreakDays || 0} days
            </p>
          </div>
        </div>

        {/* Card 2: Study Materials */}
        <div className="p-4 sm:p-5 rounded-2xl bg-bg-surface border border-border-default shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-text-muted uppercase tracking-wider">
              Study Materials
            </span>
            <span className="text-lg">📚</span>
          </div>
          <div className="mt-2">
            <p className="text-2xl sm:text-3xl font-black text-brand-teal">
              {isLoading ? '...' : totalMaterials}
            </p>
            <p className="text-[11px] text-text-muted mt-0.5">
              {knowledgeSummary.totalDocuments || 0} PDFs & Notes
            </p>
          </div>
        </div>

        {/* Card 3: Coding Practice */}
        <div className="p-4 sm:p-5 rounded-2xl bg-bg-surface border border-border-default shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-text-muted uppercase tracking-wider">
              DSA Solved
            </span>
            <span className="text-lg">💻</span>
          </div>
          <div className="mt-2">
            <p className="text-2xl sm:text-3xl font-black text-text-primary">
              {isLoading ? '...' : `${dsaSummary?.solvedProblems || 0}`}
              <span className="text-xs text-text-muted font-normal ml-1">
                / {dsaSummary?.totalProblems || 0}
              </span>
            </p>
            <p className="text-[11px] text-text-muted mt-0.5">
              Across 20 core topics
            </p>
          </div>
        </div>

        {/* Card 4: Career Readiness */}
        <div className="p-4 sm:p-5 rounded-2xl bg-bg-surface border border-border-default shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-text-muted uppercase tracking-wider">
              Career Readiness
            </span>
            <span className="text-lg">🎯</span>
          </div>
          <div className="mt-2">
            <p className="text-2xl sm:text-3xl font-black text-emerald-600 dark:text-emerald-400">
              {isLoading
                ? '...'
                : careerSummary?.primaryResumeScore != null
                ? `${careerSummary.primaryResumeScore}/100`
                : 'Ready'}
            </p>
            <p className="text-[11px] text-text-muted mt-0.5 truncate">
              {careerSummary?.targetRole || 'Software Engineer'}
            </p>
          </div>
        </div>
      </section>

      {/* 4. Two Main Content Columns: Upcoming Activities & Recent Materials */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left Column: Upcoming Learning & Revision Activities */}
        <div className="rounded-2xl border border-border-default bg-bg-surface p-5 sm:p-6 shadow-xs flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-border-subtle">
            <div>
              <h2 className="text-base font-bold text-text-primary">
                Upcoming Learning & Revision
              </h2>
              <p className="text-xs text-text-muted mt-0.5">
                Algorithms and concepts scheduled for review today
              </p>
            </div>
            {dueRevisionsTotal > 0 && (
              <Badge variant="danger" size="xs">
                {dueRevisionsTotal} Due
              </Badge>
            )}
          </div>

          <div className="flex-1">
            {dueRevisionsTotal === 0 && todayTasks.length === 0 ? (
              <div className="py-10 text-center text-xs text-text-muted space-y-2">
                <div className="w-10 h-10 rounded-full bg-emerald-500/10 text-emerald-500 mx-auto flex items-center justify-center text-lg">
                  ✓
                </div>
                <p className="font-semibold text-text-primary text-sm">
                  You're all caught up for today!
                </p>
                <p className="text-xs text-text-secondary max-w-xs mx-auto">
                  No overdue revisions pending. Explore new DSA problems or take a quick assessment in My Learning.
                </p>
                <div className="pt-2">
                  <Link to="/dsa">
                    <Button variant="outline" size="sm">
                      Browse DSA Topics
                    </Button>
                  </Link>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                {/* Overdue Revisions */}
                {dsaRevisions.overdue.map((rev) => (
                  <div
                    key={`overdue-${rev.id}`}
                    className="p-3.5 rounded-xl bg-status-error-bg/30 border border-status-error-border flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-500 text-white uppercase">
                          Overdue
                        </span>
                        <span className="font-semibold text-text-primary truncate">
                          {rev.problemTitle}
                        </span>
                      </div>
                      <p className="text-[11px] text-text-muted mt-0.5">
                        {rev.primaryTopic} • Revision needed
                      </p>
                    </div>
                    <Link to="/dsa">
                      <Button variant="primary" size="xs">
                        Review
                      </Button>
                    </Link>
                  </div>
                ))}

                {/* Due Today Revisions */}
                {dsaRevisions.dueToday.map((rev) => (
                  <div
                    key={`today-${rev.id}`}
                    className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500 text-white uppercase">
                          Due Today
                        </span>
                        <span className="font-semibold text-text-primary truncate">
                          {rev.problemTitle}
                        </span>
                      </div>
                      <p className="text-[11px] text-text-muted mt-0.5">
                        {rev.primaryTopic} • Spaced review
                      </p>
                    </div>
                    <Link to="/dsa">
                      <Button variant="secondary" size="xs">
                        Solve
                      </Button>
                    </Link>
                  </div>
                ))}

                {/* Today's Planner Tasks (if any) */}
                {todayTasks.slice(0, 2).map((task) => (
                  <div
                    key={`task-${task.id}`}
                    className="p-3.5 rounded-xl bg-bg-surface-elevated border border-border-default flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-brand-teal text-white uppercase">
                          Task
                        </span>
                        <span className="font-semibold text-text-primary truncate">
                          {task.title}
                        </span>
                      </div>
                      <p className="text-[11px] text-text-muted mt-0.5">
                        {task.estimatedMinutes} mins • {task.category || 'Study'}
                      </p>
                    </div>
                    <Link to="/learning">
                      <Button variant="secondary" size="xs">
                        Open
                      </Button>
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-border-subtle flex items-center justify-between text-xs">
            <span className="text-text-muted">Retention schedules update automatically</span>
            <Link to="/learning" className="text-brand-teal font-semibold hover:underline">
              All Learning Plans →
            </Link>
          </div>
        </div>

        {/* Right Column: Recently Accessed Study Materials */}
        <div className="rounded-2xl border border-border-default bg-bg-surface p-5 sm:p-6 shadow-xs flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-border-subtle">
            <div>
              <h2 className="text-base font-bold text-text-primary">
                Recently Accessed Materials
              </h2>
              <p className="text-xs text-text-muted mt-0.5">
                Your uploaded textbooks, lecture slides, and notes
              </p>
            </div>
            <Link to="/learning" className="text-xs font-semibold text-brand-teal hover:underline">
              View All ({totalMaterials}) →
            </Link>
          </div>

          <div className="flex-1">
            {!knowledgeSummary.recentItems || knowledgeSummary.recentItems.length === 0 ? (
              <div className="py-10 text-center text-xs text-text-muted space-y-2">
                <div className="w-10 h-10 rounded-full bg-brand-teal/10 text-brand-teal mx-auto flex items-center justify-center text-lg">
                  📁
                </div>
                <p className="font-semibold text-text-primary text-sm">
                  No study materials added yet
                </p>
                <p className="text-xs text-text-secondary max-w-xs mx-auto">
                  Upload lecture slides, textbooks, or course notes to start studying with AI grounding.
                </p>
                <div className="pt-2">
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => setUploadModalOpen(true)}
                  >
                    + Upload First Document
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                {knowledgeSummary.recentItems.slice(0, 4).map((item) => (
                  <div
                    key={item.id}
                    className="p-3.5 rounded-xl bg-bg-surface-elevated/70 border border-border-default flex items-center justify-between gap-3 text-xs hover:border-brand-teal/40 transition-colors"
                  >
                    <div className="min-w-0 flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-brand-teal/10 text-brand-teal flex items-center justify-center shrink-0 text-base">
                        {item.type === 'DOCUMENT' ? '📄' : item.type === 'NOTE' ? '📝' : '🔗'}
                      </div>
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => setViewingItem(item)}
                          className="font-semibold text-text-primary hover:text-brand-teal truncate text-left block max-w-xs cursor-pointer"
                        >
                          {item.title}
                        </button>
                        <p className="text-[11px] text-text-muted mt-0.5">
                          {item.category || item.type}
                        </p>
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="xs"
                      onClick={() => setViewingItem(item)}
                    >
                      View
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-border-subtle flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={() => setUploadModalOpen(true)}
              className="text-brand-teal hover:underline font-semibold cursor-pointer"
            >
              + Upload New PDF or DOCX
            </button>
            <Link to="/learning" className="text-text-muted hover:text-text-primary font-medium">
              Manage Materials →
            </Link>
          </div>
        </div>
      </section>

      {/* Modals */}
      <DocumentUploadModal
        isOpen={uploadModalOpen}
        onClose={() => setUploadModalOpen(false)}
        onUploadSuccess={loadAllMetrics}
      />

      <KnowledgeItemModal
        isOpen={noteModalOpen}
        onClose={() => setNoteModalOpen(false)}
        initialType={noteModalType}
        onSaved={loadAllMetrics}
      />

      <KnowledgeItemViewModal
        isOpen={Boolean(viewingItem)}
        onClose={() => setViewingItem(null)}
        item={viewingItem}
        onItemUpdated={loadAllMetrics}
        onItemDeleted={loadAllMetrics}
      />
    </div>
  );
}
