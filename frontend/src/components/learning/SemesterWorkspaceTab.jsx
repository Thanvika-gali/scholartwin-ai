import React, { useState, useMemo } from 'react';
import Button from '../ui/Button';
import Input from '../ui/Input';

export default function SemesterWorkspaceTab({
  semesters = [],
  subjects = [],
  selectedSemesterId,
  onSelectSemester,
  onOpenSemesterModal,
  onOpenSubjectModal,
  onOpenTopicModal,
  onSetCurrentSemester,
  onDeleteSemester,
  onDeleteSubject,
  onDeleteTopic,
  // Subject deep-dive props & callbacks
  selectedSubject,
  onSelectSubject,
  onBackToSubjects,
  // Materials & action triggers
  vaultItems = [],
  assessments = [],
  revisionItems = [],
  roadmaps = [],
  onUploadMaterial,
  onAddNote,
  onGenerateQuiz,
  onScheduleRevision,
  onViewDocument,
  onTakeAssessment,
}) {
  const [subjectSearch, setSubjectSearch] = useState('');
  const [activeSubjectSection, setActiveSubjectSection] = useState('topics');
  const [selectedTopicIdFilter, setSelectedTopicIdFilter] = useState('all');

  // Currently active semester object
  const activeSemester = useMemo(() => {
    if (!selectedSemesterId || selectedSemesterId === 'all') return null;
    return semesters.find((s) => String(s.id) === String(selectedSemesterId)) || null;
  }, [semesters, selectedSemesterId]);

  // Filtered subjects in the active semester
  const filteredSubjects = useMemo(() => {
    let list = subjects;
    if (selectedSemesterId && selectedSemesterId !== 'all') {
      list = list.filter((s) => String(s.semesterId) === String(selectedSemesterId));
    }
    if (subjectSearch.trim()) {
      const q = subjectSearch.toLowerCase();
      list = list.filter(
        (s) =>
          s.name?.toLowerCase().includes(q) ||
          s.code?.toLowerCase().includes(q) ||
          s.instructor?.toLowerCase().includes(q)
      );
    }
    return list;
  }, [subjects, selectedSemesterId, subjectSearch]);

  // Overall semester stats
  const semesterStats = useMemo(() => {
    const semSubjects = selectedSemesterId && selectedSemesterId !== 'all'
      ? subjects.filter((s) => String(s.semesterId) === String(selectedSemesterId))
      : subjects;

    const totalSubjects = semSubjects.length;
    const totalCredits = semSubjects.reduce((acc, s) => acc + (Number(s.credits) || 0), 0);
    const totalTopics = semSubjects.reduce((acc, s) => acc + (s.topics?.length || s.topicCount || 0), 0);

    const semSubjectIds = new Set(semSubjects.map((s) => String(s.id)));
    const totalMaterials = vaultItems.filter((v) =>
      v.subjectId && semSubjectIds.has(String(v.subjectId))
    ).length;

    const totalQuizzes = assessments.filter((a) =>
      a.subjectId && semSubjectIds.has(String(a.subjectId))
    ).length;

    return { totalSubjects, totalCredits, totalTopics, totalMaterials, totalQuizzes };
  }, [subjects, selectedSemesterId, vaultItems, assessments]);

  // Materials for selected subject
  const subjectMaterials = useMemo(() => {
    if (!selectedSubject) return [];
    return vaultItems.filter((item) => {
      const matchSubject = String(item.subjectId) === String(selectedSubject.id);
      if (!matchSubject) return false;
      if (selectedTopicIdFilter !== 'all') {
        return String(item.topicId) === String(selectedTopicIdFilter);
      }
      return true;
    });
  }, [selectedSubject, vaultItems, selectedTopicIdFilter]);

  // Quizzes for selected subject
  const subjectAssessments = useMemo(() => {
    if (!selectedSubject) return [];
    return assessments.filter((a) => String(a.subjectId) === String(selectedSubject.id));
  }, [selectedSubject, assessments]);

  // Revisions for selected subject
  const subjectRevisions = useMemo(() => {
    if (!selectedSubject) return [];
    return revisionItems.filter((r) => String(r.subjectId) === String(selectedSubject.id));
  }, [selectedSubject, revisionItems]);

  // Roadmaps for selected subject
  const subjectRoadmaps = useMemo(() => {
    if (!selectedSubject) return [];
    return roadmaps.filter((rm) => String(rm.subjectId) === String(selectedSubject.id));
  }, [selectedSubject, roadmaps]);

  // ==========================================
  // CASE 1: EMPTY STATE - NO SEMESTERS
  // ==========================================
  if (!semesters || semesters.length === 0) {
    return (
      <div className="bg-bg-surface border border-border-default rounded-2xl p-8 sm:p-12 text-center max-w-xl mx-auto shadow-xs space-y-5">
        <div className="w-14 h-14 rounded-2xl bg-brand-teal/15 text-brand-teal mx-auto flex items-center justify-center text-2xl font-bold">
          🎓
        </div>
        <div className="space-y-1.5">
          <h2 className="text-xl font-black text-text-primary tracking-tight">
            Structure Your Academic Journey
          </h2>
          <p className="text-xs text-text-muted leading-relaxed">
            Organize your university courses, lecture notes, textbook PDFs, and practice quizzes semester by semester.
          </p>
        </div>

        <div className="pt-2">
          <Button
            variant="primary"
            size="md"
            onClick={() => onOpenSemesterModal(null)}
            className="shadow-xs"
          >
            + Create First Semester
          </Button>
        </div>
      </div>
    );
  }

  // ==========================================
  // CASE 2: SUBJECT DEEP-DIVE WORKSPACE
  // ==========================================
  if (selectedSubject) {
    const topicsList = selectedSubject.topics || [];

    return (
      <div className="space-y-6">
        {/* Breadcrumb Navigation */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-text-muted">
            <button
              type="button"
              onClick={onBackToSubjects}
              className="text-brand-teal hover:underline font-semibold cursor-pointer flex items-center gap-1"
            >
              ← Back to Courses
            </button>
            <span>/</span>
            <span>{activeSemester ? activeSemester.name : 'All Semesters'}</span>
            <span>/</span>
            <span className="text-text-primary font-bold">{selectedSubject.name}</span>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="xs"
              onClick={() => onOpenSubjectModal(selectedSubject)}
            >
              Edit Course
            </Button>
            <Button
              variant="danger"
              size="xs"
              onClick={() => onDeleteSubject(selectedSubject.id)}
            >
              Delete
            </Button>
          </div>
        </div>

        {/* Subject Header Banner */}
        <div
          className="rounded-2xl border border-border-default p-5 sm:p-6 shadow-xs relative overflow-hidden"
          style={{
            background: `linear-gradient(135deg, ${selectedSubject.color || '#178582'}15 0%, rgba(10, 24, 40, 0.4) 100%)`,
            borderLeft: `4px solid ${selectedSubject.color || '#178582'}`,
          }}
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className="w-3.5 h-3.5 rounded-full inline-block shadow-xs shrink-0"
                  style={{ backgroundColor: selectedSubject.color || '#178582' }}
                />
                <h1 className="text-xl sm:text-2xl font-black text-text-primary tracking-tight">
                  {selectedSubject.name}
                </h1>
                {selectedSubject.code && (
                  <span className="px-2 py-0.5 rounded-md text-[11px] font-mono font-bold bg-bg-surface-elevated text-brand-teal border border-border-default">
                    {selectedSubject.code}
                  </span>
                )}
                {selectedSubject.credits != null && (
                  <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-bg-surface-elevated text-brand-gold border border-border-default">
                    {selectedSubject.credits} Credits
                  </span>
                )}
              </div>

              {selectedSubject.instructor && (
                <p className="text-xs text-text-secondary">
                  Faculty: <span className="text-text-primary font-medium">{selectedSubject.instructor}</span>
                </p>
              )}

              {selectedSubject.description && (
                <p className="text-xs text-text-muted max-w-3xl pt-0.5">
                  {selectedSubject.description}
                </p>
              )}
            </div>

            {/* Quick Actions */}
            <div className="flex flex-wrap items-center gap-2 self-start md:self-auto shrink-0">
              <Button
                variant="primary"
                size="sm"
                onClick={() => onUploadMaterial({ semesterId: selectedSubject.semesterId, subjectId: selectedSubject.id })}
              >
                + Upload Document
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => onAddNote({ semesterId: selectedSubject.semesterId, subjectId: selectedSubject.id })}
              >
                + Add Note
              </Button>
            </div>
          </div>

          {/* Quick Metrics Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4 pt-3 border-t border-border-subtle/50 text-xs">
            <div>
              <p className="text-[11px] text-text-muted">Syllabus Topics</p>
              <p className="text-sm sm:text-base font-bold text-text-primary">{topicsList.length}</p>
            </div>
            <div>
              <p className="text-[11px] text-text-muted">Course Documents</p>
              <p className="text-sm sm:text-base font-bold text-text-primary">{subjectMaterials.length}</p>
            </div>
            <div>
              <p className="text-[11px] text-text-muted">Practice Quizzes</p>
              <p className="text-sm sm:text-base font-bold text-text-primary">{subjectAssessments.length}</p>
            </div>
            <div>
              <p className="text-[11px] text-text-muted">Revision Items</p>
              <p className="text-sm sm:text-base font-bold text-text-primary">{subjectRevisions.length}</p>
            </div>
          </div>
        </div>

        {/* Section Navigation Tabs */}
        <div className="bg-bg-surface border border-border-default rounded-xl p-1 shadow-xs flex items-center gap-1 overflow-x-auto scrollbar-thin">
          {[
            { id: 'topics', label: `Topics & Syllabus (${topicsList.length})`, icon: '📑' },
            { id: 'materials', label: `Course Materials (${subjectMaterials.length})`, icon: '📚' },
            { id: 'quizzes', label: `Practice Quizzes (${subjectAssessments.length})`, icon: '📝' },
            { id: 'revision', label: `Spaced Revision (${subjectRevisions.length})`, icon: '🔁' },
            { id: 'roadmaps', label: `Curricula (${subjectRoadmaps.length})`, icon: '🗺️' },
          ].map((sec) => (
            <button
              key={sec.id}
              type="button"
              onClick={() => setActiveSubjectSection(sec.id)}
              className={`px-3 py-2 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                activeSubjectSection === sec.id
                  ? 'bg-brand-teal text-white shadow-xs font-bold'
                  : 'text-text-secondary hover:text-text-primary hover:bg-bg-surface-elevated'
              }`}
            >
              <span>{sec.icon}</span>
              <span>{sec.label}</span>
            </button>
          ))}
        </div>

        {/* SECTION 1: TOPICS & SYLLABUS */}
        {activeSubjectSection === 'topics' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-bold text-text-primary">Course Topics & Chapters</h3>
                <p className="text-[11px] text-text-muted">
                  Break down your syllabus into units to structure study materials and quiz generation.
                </p>
              </div>
              <Button
                variant="primary"
                size="xs"
                onClick={() => onOpenTopicModal(null, selectedSubject.name)}
              >
                + Add Topic
              </Button>
            </div>

            {topicsList.length === 0 ? (
              <div className="p-8 text-center border border-dashed border-border-default rounded-2xl bg-bg-surface/50 space-y-2">
                <p className="text-xs text-text-muted">No syllabus topics created for this course yet.</p>
                <Button
                  variant="outline"
                  size="xs"
                  onClick={() => onOpenTopicModal(null, selectedSubject.name)}
                >
                  + Add First Topic (e.g. Unit 1: Introduction)
                </Button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {topicsList.map((topic, idx) => {
                  const topicDocsCount = vaultItems.filter(
                    (v) => String(v.subjectId) === String(selectedSubject.id) && String(v.topicId) === String(topic.id)
                  ).length;

                  return (
                    <div
                      key={topic.id}
                      className="p-4 rounded-xl border border-border-default bg-bg-surface hover:border-brand-teal/40 transition-all flex flex-col justify-between gap-3 shadow-xs"
                    >
                      <div className="space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="w-5 h-5 rounded-md bg-brand-teal/15 text-brand-teal font-mono text-[11px] font-bold flex items-center justify-center shrink-0">
                              {idx + 1}
                            </span>
                            <h4 className="text-xs font-bold text-text-primary">{topic.name}</h4>
                          </div>
                          <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-bg-surface-elevated text-text-muted shrink-0">
                            {topicDocsCount} item{topicDocsCount === 1 ? '' : 's'}
                          </span>
                        </div>
                        {topic.description && (
                          <p className="text-[11px] text-text-muted pl-7">{topic.description}</p>
                        )}
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-border-subtle text-[11px]">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedTopicIdFilter(String(topic.id));
                            setActiveSubjectSection('materials');
                          }}
                          className="text-brand-teal font-semibold hover:underline cursor-pointer"
                        >
                          View Materials →
                        </button>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenTopicModal(topic, selectedSubject.name)}
                            className="text-text-muted hover:text-text-primary cursor-pointer"
                          >
                            Edit
                          </button>
                          <span className="text-border-default">|</span>
                          <button
                            type="button"
                            onClick={() => onDeleteTopic(topic.id)}
                            className="text-red-400 hover:text-red-300 cursor-pointer"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* SECTION 2: STUDY MATERIALS */}
        {activeSubjectSection === 'materials' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-bg-surface p-3 sm:p-4 rounded-xl border border-border-default">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-semibold text-text-secondary">Topic Filter:</span>
                <select
                  value={selectedTopicIdFilter}
                  onChange={(e) => setSelectedTopicIdFilter(e.target.value)}
                  className="px-2.5 py-1 text-xs rounded-lg border border-border-default bg-bg-surface-elevated text-text-primary cursor-pointer"
                >
                  <option value="all">All Topics ({subjectMaterials.length})</option>
                  {topicsList.map((t) => (
                    <option key={t.id} value={String(t.id)}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  variant="primary"
                  size="xs"
                  onClick={() => onUploadMaterial({ semesterId: selectedSubject.semesterId, subjectId: selectedSubject.id })}
                >
                  + Upload Document
                </Button>
                <Button
                  variant="secondary"
                  size="xs"
                  onClick={() => onAddNote({ semesterId: selectedSubject.semesterId, subjectId: selectedSubject.id })}
                >
                  + Add Note
                </Button>
              </div>
            </div>

            {subjectMaterials.length === 0 ? (
              <div className="p-8 text-center border border-dashed border-border-default rounded-2xl bg-bg-surface/50 space-y-2">
                <p className="text-xs text-text-muted font-medium">No materials attached to this course yet.</p>
                <p className="text-[11px] text-text-muted max-w-sm mx-auto">
                  Upload textbook PDFs or lecture slides to ground AI answers and practice questions.
                </p>
                <Button
                  variant="primary"
                  size="xs"
                  onClick={() => onUploadMaterial({ semesterId: selectedSubject.semesterId, subjectId: selectedSubject.id })}
                  className="mt-2"
                >
                  Upload First Document
                </Button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {subjectMaterials.map((item) => (
                  <div
                    key={item.id}
                    className="p-4 rounded-xl border border-border-default bg-bg-surface flex flex-col justify-between hover:border-brand-teal/40 transition-all gap-3 shadow-xs"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <span className="text-xl shrink-0 mt-0.5">
                        {item.type === 'DOCUMENT' ? '📄' : item.type === 'NOTE' ? '📝' : '🔗'}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-text-primary truncate" title={item.title}>
                          {item.title}
                        </p>
                        <p className="text-[11px] text-text-muted mt-0.5 truncate">
                          {item.category || item.type}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-border-subtle text-xs">
                      <span className="text-[10px] text-text-muted font-mono uppercase">
                        {item.type}
                      </span>
                      {item.type === 'DOCUMENT' ? (
                        <button
                          type="button"
                          onClick={() => onViewDocument(item.id)}
                          className="text-brand-teal font-semibold hover:underline cursor-pointer text-xs"
                        >
                          View Document →
                        </button>
                      ) : (
                        <span className="text-[11px] text-brand-gold font-medium">Saved Note</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* SECTION 3: PRACTICE QUIZZES */}
        {activeSubjectSection === 'quizzes' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-bold text-text-primary">Practice Quizzes</h3>
                <p className="text-[11px] text-text-muted">
                  Test your mastery with AI-generated quizzes grounded in your course materials.
                </p>
              </div>
              <Button
                variant="primary"
                size="xs"
                onClick={() => onGenerateQuiz({ semesterId: selectedSubject.semesterId, subjectId: selectedSubject.id })}
              >
                ✨ Generate Quiz
              </Button>
            </div>

            {subjectAssessments.length === 0 ? (
              <div className="p-8 text-center border border-dashed border-border-default rounded-2xl bg-bg-surface/50 space-y-2">
                <p className="text-xs text-text-muted font-medium">No practice quizzes generated for this course yet.</p>
                <Button
                  variant="primary"
                  size="xs"
                  onClick={() => onGenerateQuiz({ semesterId: selectedSubject.semesterId, subjectId: selectedSubject.id })}
                  className="mt-2"
                >
                  ✨ Generate Practice Quiz
                </Button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {subjectAssessments.map((quiz) => (
                  <div
                    key={quiz.id}
                    className="p-4 rounded-xl border border-border-default bg-bg-surface flex flex-col justify-between gap-3 shadow-xs"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="text-xs font-bold text-text-primary">{quiz.title}</h4>
                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-brand-teal/15 text-brand-teal">
                          {quiz.assessmentType || 'QUIZ'}
                        </span>
                      </div>
                      <p className="text-[11px] text-text-muted mt-1">
                        {quiz.questionCount || quiz.questions?.length || 5} Questions • Difficulty: {quiz.difficulty || 'INTERMEDIATE'}
                      </p>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-border-subtle text-xs">
                      <span className="text-[11px] text-text-muted">
                        {quiz.lastScore != null ? `Score: ${quiz.lastScore}%` : 'Not attempted'}
                      </span>
                      <Button
                        variant="primary"
                        size="xs"
                        onClick={() => onTakeAssessment(quiz.id)}
                      >
                        Start Quiz →
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* SECTION 4: SPACED REVISION */}
        {activeSubjectSection === 'revision' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-bold text-text-primary">Spaced Repetition</h3>
                <p className="text-[11px] text-text-muted">
                  Active recall queue for formulas, definitions, and core concepts.
                </p>
              </div>
              <Button
                variant="primary"
                size="xs"
                onClick={() => onScheduleRevision({ semesterId: selectedSubject.semesterId, subjectId: selectedSubject.id })}
              >
                + Schedule Revision
              </Button>
            </div>

            {subjectRevisions.length === 0 ? (
              <div className="p-8 text-center border border-dashed border-border-default rounded-2xl bg-bg-surface/50 space-y-2">
                <p className="text-xs text-text-muted font-medium">No revision items scheduled for this course.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {subjectRevisions.map((rev) => (
                  <div
                    key={rev.id}
                    className="p-4 rounded-xl border border-border-default bg-bg-surface flex flex-col justify-between gap-2 shadow-xs"
                  >
                    <div>
                      <p className="text-xs font-bold text-text-primary">{rev.topic || rev.question || rev.title}</p>
                      <p className="text-[11px] text-text-muted mt-0.5">
                        Interval: {rev.intervalDays || 1} day(s)
                      </p>
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-border-subtle text-[11px]">
                      <span className="text-text-muted">
                        Due: {rev.nextReviewDate ? rev.nextReviewDate.split('T')[0] : 'Upcoming'}
                      </span>
                      <span className="font-semibold text-brand-teal">Scheduled</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* SECTION 5: ROADMAPS */}
        {activeSubjectSection === 'roadmaps' && (
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-text-primary">Curricula & Roadmaps</h3>
            {subjectRoadmaps.length === 0 ? (
              <div className="p-8 text-center border border-dashed border-border-default rounded-2xl bg-bg-surface/50">
                <p className="text-xs text-text-muted">No roadmaps directly mapped to this course.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {subjectRoadmaps.map((rm) => (
                  <div
                    key={rm.id}
                    className="p-4 rounded-xl border border-border-default bg-bg-surface shadow-xs space-y-1"
                  >
                    <h4 className="text-xs font-bold text-text-primary">{rm.title}</h4>
                    <p className="text-[11px] text-text-muted">{rm.description}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  // ==========================================
  // CASE 3: COURSES GRID & SEMESTER SELECTOR
  // ==========================================
  return (
    <div className="space-y-6">
      {/* Unified Semester Selector Bar */}
      <div className="bg-bg-surface border border-border-default rounded-2xl p-4 shadow-xs space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Semester Selector Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-thin">
            <button
              type="button"
              onClick={() => onSelectSemester('all')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer shrink-0 ${
                selectedSemesterId === 'all'
                  ? 'bg-brand-teal text-white shadow-xs'
                  : 'bg-bg-surface-elevated/70 text-text-secondary hover:text-text-primary hover:bg-bg-surface-elevated border border-border-subtle'
              }`}
            >
              All Courses ({subjects.length})
            </button>

            {semesters.map((sem) => {
              const isSelected = String(sem.id) === String(selectedSemesterId);
              return (
                <button
                  key={sem.id}
                  type="button"
                  onClick={() => onSelectSemester(String(sem.id))}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer shrink-0 flex items-center gap-1.5 ${
                    isSelected
                      ? 'bg-brand-teal text-white shadow-xs'
                      : 'bg-bg-surface-elevated/70 text-text-secondary hover:text-text-primary hover:bg-bg-surface-elevated border border-border-subtle'
                  }`}
                >
                  <span>{sem.name}</span>
                  {sem.isCurrent && (
                    <span className={`px-1.5 py-0.2 rounded text-[10px] font-semibold ${
                      isSelected ? 'bg-white/20 text-white' : 'bg-brand-gold/20 text-brand-gold'
                    }`}>
                      Current
                    </span>
                  )}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => onOpenSemesterModal(null)}
              className="px-2.5 py-1.5 rounded-xl text-xs font-semibold text-brand-teal hover:bg-brand-teal/10 transition-colors whitespace-nowrap cursor-pointer shrink-0 border border-dashed border-brand-teal/40"
            >
              + Add Semester
            </button>
          </div>

          {/* Search Courses & Add Course Action */}
          <div className="flex items-center gap-2 self-start md:self-auto shrink-0">
            <Input
              placeholder="Search courses..."
              value={subjectSearch}
              onChange={(e) => setSubjectSearch(e.target.value)}
              className="w-40 sm:w-48 text-xs"
            />
            <Button
              variant="primary"
              size="xs"
              onClick={() => onOpenSubjectModal(null)}
              className="shrink-0"
            >
              + Add Course
            </Button>
          </div>
        </div>

        {/* Selected Semester Compact Status Line */}
        {activeSemester && (
          <div className="pt-2.5 border-t border-border-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-bold text-text-primary">{activeSemester.name}</span>
              {activeSemester.academicYear && (
                <span className="text-text-muted">• {activeSemester.academicYear}</span>
              )}
              <span className="text-border-default">•</span>
              <span className="text-text-muted">
                {semesterStats.totalSubjects} Courses • {semesterStats.totalCredits} Credits • {semesterStats.totalMaterials} Materials
              </span>
            </div>

            <div className="flex items-center gap-3">
              {!activeSemester.isCurrent && (
                <button
                  type="button"
                  onClick={() => onSetCurrentSemester(activeSemester.id)}
                  className="text-brand-teal hover:underline font-semibold cursor-pointer text-[11px]"
                >
                  Set as Current
                </button>
              )}
              <button
                type="button"
                onClick={() => onOpenSemesterModal(activeSemester)}
                className="text-text-muted hover:text-text-primary cursor-pointer text-[11px]"
              >
                Edit Semester
              </button>
              <button
                type="button"
                onClick={() => onDeleteSemester(activeSemester.id)}
                className="text-red-400 hover:text-red-300 cursor-pointer text-[11px]"
              >
                Delete Semester
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Courses Grid */}
      {filteredSubjects.length === 0 ? (
        <div className="p-8 sm:p-12 text-center border border-dashed border-border-default rounded-2xl bg-bg-surface/50 space-y-3">
          <div className="w-12 h-12 rounded-xl bg-brand-teal/10 text-brand-teal mx-auto flex items-center justify-center text-xl font-bold">
            📚
          </div>
          <p className="text-xs font-semibold text-text-primary">
            {subjectSearch ? 'No courses match your search.' : 'No courses enrolled in this semester yet.'}
          </p>
          <p className="text-[11px] text-text-muted max-w-sm mx-auto">
            Add your semester subjects (e.g., Database Systems, Operating Systems, Computer Networks) to organize your syllabus.
          </p>
          <Button
            variant="primary"
            size="xs"
            onClick={() => onOpenSubjectModal(null)}
            className="mt-2"
          >
            + Add First Course
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredSubjects.map((sub) => {
            const subMaterialsCount = vaultItems.filter(
              (v) => String(v.subjectId) === String(sub.id)
            ).length;
            const subQuizCount = assessments.filter(
              (a) => String(a.subjectId) === String(sub.id)
            ).length;
            const subTopicCount = sub.topics?.length || sub.topicCount || 0;

            return (
              <div
                key={sub.id}
                className="rounded-2xl border border-border-default bg-bg-surface hover:border-brand-teal/40 transition-all p-5 shadow-xs flex flex-col justify-between gap-4 group"
                style={{
                  borderLeft: `4px solid ${sub.color || '#178582'}`,
                }}
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: sub.color || '#178582' }}
                        />
                        <h4
                          onClick={() => onSelectSubject(sub)}
                          className="text-sm font-bold text-text-primary group-hover:text-brand-teal transition-colors cursor-pointer truncate"
                          title={sub.name}
                        >
                          {sub.name}
                        </h4>
                      </div>
                      {sub.code && (
                        <span className="inline-block mt-1 px-2 py-0.2 rounded text-[10px] font-mono font-bold bg-bg-surface-elevated text-brand-teal border border-border-subtle">
                          {sub.code}
                        </span>
                      )}
                    </div>

                    {sub.credits != null && (
                      <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-bg-surface-elevated text-brand-gold shrink-0 border border-border-subtle">
                        {sub.credits} cr
                      </span>
                    )}
                  </div>

                  {sub.instructor && (
                    <p className="text-[11px] text-text-secondary truncate">
                      👤 {sub.instructor}
                    </p>
                  )}

                  {sub.description && (
                    <p className="text-[11px] text-text-muted line-clamp-2">
                      {sub.description}
                    </p>
                  )}
                </div>

                {/* Metrics */}
                <div className="grid grid-cols-3 gap-2 py-2 px-3 rounded-xl bg-bg-surface-elevated/40 border border-border-subtle text-center text-[11px]">
                  <div>
                    <p className="text-text-muted text-[10px]">Topics</p>
                    <p className="font-bold text-text-primary">{subTopicCount}</p>
                  </div>
                  <div className="border-l border-border-subtle">
                    <p className="text-text-muted text-[10px]">Materials</p>
                    <p className="font-bold text-text-primary">{subMaterialsCount}</p>
                  </div>
                  <div className="border-l border-border-subtle">
                    <p className="text-text-muted text-[10px]">Quizzes</p>
                    <p className="font-bold text-text-primary">{subQuizCount}</p>
                  </div>
                </div>

                {/* Card Actions Footer */}
                <div className="flex items-center justify-between pt-2 border-t border-border-subtle text-xs">
                  <button
                    type="button"
                    onClick={() => onSelectSubject(sub)}
                    className="text-brand-teal font-bold hover:underline cursor-pointer flex items-center gap-1 text-xs"
                  >
                    Open Course →
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenSubjectModal(sub)}
                      className="text-text-muted hover:text-text-primary cursor-pointer text-[11px]"
                    >
                      Edit
                    </button>
                    <span className="text-border-default">|</span>
                    <button
                      type="button"
                      onClick={() => onDeleteSubject(sub.id)}
                      className="text-red-400 hover:text-red-300 cursor-pointer text-[11px]"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
