import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  fetchLearningGapsApi,
  fetchLearningRoadmapsApi,
  createLearningRoadmapApi,
  fetchLearningRoadmapDetailApi,
  updateTaskStatusApi,
  addRoadmapTaskApi,
  deleteLearningRoadmapApi,
  deleteRoadmapTaskApi,
  fetchDailyPlanApi,
  createPlannerTaskApi,
  updatePlannerTaskApi,
  reschedulePlannerTaskApi,
  deletePlannerTaskApi,
  autoPopulateDailyPlanApi,
  logStudySessionApi,
  fetchRevisionQueueApi,
  createRevisionItemApi,
  completeRevisionApi,
  deleteRevisionItemApi,
  fetchAssessmentsApi,
  generateAssessmentApi,
  fetchAssessmentForDeliveryApi,
  submitAssessmentApi,
  fetchAssessmentHistoryApi,
  fetchLearningResourcesApi,
  associateLearningResourceApi,
  markResourceStudiedApi,
  deleteLearningResourceApi,
  fetchKnowledgeResourcesApi,
  // Semester & Subject APIs
  fetchSemestersApi,
  createSemesterApi,
  updateSemesterApi,
  deleteSemesterApi,
  setCurrentSemesterApi,
  fetchSubjectsApi,
  fetchSubjectDetailApi,
  createSubjectApi,
  updateSubjectApi,
  deleteSubjectApi,
  createSubjectTopicApi,
  updateSubjectTopicApi,
  deleteSubjectTopicApi,
} from '../services/api';

import Alert from '../components/ui/Alert';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import Input from '../components/ui/Input';
import DocumentUploadModal from '../components/DocumentUploadModal';
import KnowledgeItemModal from '../components/KnowledgeItemModal';
import DocumentViewModal from '../components/DocumentViewModal';

import LearningRoadmapsTab from '../components/learning/LearningRoadmapsTab';
import DailyPlannerTab from '../components/learning/DailyPlannerTab';
import SpacedRevisionTab from '../components/learning/SpacedRevisionTab';
import AssessmentsTab from '../components/learning/AssessmentsTab';
import LearningGapRadarTab from '../components/learning/LearningGapRadarTab';
import LearningResourcesTab from '../components/learning/LearningResourcesTab';

import SemesterModal from '../components/learning/SemesterModal';
import SubjectModal from '../components/learning/SubjectModal';
import TopicModal from '../components/learning/TopicModal';
import SemesterWorkspaceTab from '../components/learning/SemesterWorkspaceTab';

export default function LearningHubPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const urlTab = searchParams.get('tab') || 'subjects';

  // Map tabs to 6 primary clean sections
  const resolveActiveTab = (tab) => {
    if (tab === 'subjects' || tab === 'semesters') return 'subjects';
    if (tab === 'resources' || tab === 'materials' || tab === 'vault') return 'materials';
    if (tab === 'roadmaps' || tab === 'planner' || tab === 'plan') return 'plan';
    if (tab === 'revision') return 'revision';
    if (tab === 'assessments' || tab === 'quizzes') return 'assessments';
    if (tab === 'radar' || tab === 'analytics' || tab === 'gaps') return 'radar';
    return 'subjects';
  };

  const [activeTab, setActiveTab] = useState(() => resolveActiveTab(urlTab));
  const [planSubView, setPlanSubView] = useState(() => (urlTab === 'planner' ? 'planner' : 'roadmaps'));

  // Loading states: only initial mount triggers full-page skeleton; non-active tabs lazy-load once!
  const [initialLoading, setInitialLoading] = useState(true);
  const [tabLoading, setTabLoading] = useState(false);
  const loadedSectionsRef = useRef(new Set());
  const [error, setError] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);

  // Academic hierarchy states
  const [semesters, setSemesters] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [selectedSemesterId, setSelectedSemesterId] = useState('all');
  const [selectedSubject, setSelectedSubject] = useState(null);

  // Materials tab filters
  const [materialsSearch, setMaterialsSearch] = useState('');
  const [materialsSubjectFilter, setMaterialsSubjectFilter] = useState('all');

  // Modals for academic management
  const [semesterModalOpen, setSemesterModalOpen] = useState(false);
  const [editingSemester, setEditingSemester] = useState(null);

  const [subjectModalOpen, setSubjectModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState(null);

  const [topicModalOpen, setTopicModalOpen] = useState(false);
  const [editingTopic, setEditingTopic] = useState(null);
  const [topicSubjectName, setTopicSubjectName] = useState('');

  const [modalAcademicContext, setModalAcademicContext] = useState({
    semesterId: null,
    subjectId: null,
  });

  // Other feature states
  const [dailyPlan, setDailyPlan] = useState(null);
  const [plannerDate, setPlannerDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [revisionQueue, setRevisionQueue] = useState(null);
  const [activeReviewItem, setActiveReviewItem] = useState(null);
  const [gaps, setGaps] = useState(null);
  const [roadmaps, setRoadmaps] = useState([]);
  const [selectedRoadmap, setSelectedRoadmap] = useState(null);
  const [assessments, setAssessments] = useState([]);
  const [attemptHistory, setAttemptHistory] = useState([]);
  const [activeDelivery, setActiveDelivery] = useState(null);
  const [lastResult, setLastResult] = useState(null);
  const [resources, setResources] = useState([]);
  const [vaultItems, setVaultItems] = useState([]);

  // Modals
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [sessionModalOpen, setSessionModalOpen] = useState(false);
  const [viewingDocId, setViewingDocId] = useState(null);

  const [sessionForm, setSessionForm] = useState({
    durationMinutes: 45,
    category: 'ROADMAP_STUDY',
    title: '',
    notes: '',
  });

  const primaryTabs = [
    { id: 'subjects', label: 'Semesters & Courses', icon: '🎓' },
    { id: 'materials', label: 'Study Materials', icon: '📚' },
    { id: 'plan', label: 'Learning Plan', icon: '🗺️' },
    { id: 'assessments', label: 'Practice & Quizzes', icon: '📝' },
    { id: 'revision', label: 'Spaced Revision', icon: '🔁' },
    { id: 'radar', label: 'Concept Mastery', icon: '📊' },
  ];

  const handleTabChange = (tabId) => {
    setActiveTab(tabId);
    setSearchParams({ tab: tabId });
  };

  const loadRoadmapDetail = useCallback(async (id) => {
    try {
      const detail = await fetchLearningRoadmapDetailApi(id);
      setSelectedRoadmap(detail);
    } catch (err) {
      setError('Failed to load roadmap details: ' + err.message);
    }
  }, []);

  const ensureSectionData = useCallback(async (section) => {
    if (!section || section === 'subjects' || loadedSectionsRef.current.has(section)) {
      return;
    }
    setTabLoading(true);
    try {
      if (section === 'plan') {
        const [roadmapsRes, planRes] = await Promise.allSettled([
          fetchLearningRoadmapsApi(),
          fetchDailyPlanApi(plannerDate),
        ]);
        if (roadmapsRes.status === 'fulfilled') {
          const list = roadmapsRes.value || [];
          setRoadmaps(list);
          loadedSectionsRef.current.add('roadmaps');
          if (list.length > 0) {
            loadRoadmapDetail(list[0].id);
          }
        }
        if (planRes.status === 'fulfilled') {
          setDailyPlan(planRes.value);
        }
        loadedSectionsRef.current.add('plan');
      } else if (section === 'assessments') {
        const historyRes = await fetchAssessmentHistoryApi();
        setAttemptHistory(historyRes || []);
        loadedSectionsRef.current.add('assessments');
      } else if (section === 'revision') {
        const revisionRes = await fetchRevisionQueueApi();
        setRevisionQueue(revisionRes);
        loadedSectionsRef.current.add('revision');
      } else if (section === 'radar') {
        const gapsRes = await fetchLearningGapsApi();
        setGaps(gapsRes);
        loadedSectionsRef.current.add('radar');
      } else if (section === 'materials') {
        const resourcesRes = await fetchLearningResourcesApi();
        setResources(resourcesRes || []);
        loadedSectionsRef.current.add('materials');
      } else if (section === 'subjectDetail') {
        const tasks = [];
        if (!loadedSectionsRef.current.has('roadmaps')) {
          tasks.push(
            fetchLearningRoadmapsApi().then((list) => {
              setRoadmaps(list || []);
              loadedSectionsRef.current.add('roadmaps');
            })
          );
        }
        if (!loadedSectionsRef.current.has('revision')) {
          tasks.push(
            fetchRevisionQueueApi().then((rev) => {
              setRevisionQueue(rev);
              loadedSectionsRef.current.add('revision');
            })
          );
        }
        if (tasks.length > 0) {
          await Promise.allSettled(tasks);
        }
        loadedSectionsRef.current.add('subjectDetail');
      }
    } catch (err) {
      console.warn(`Lazy section load warning (${section}):`, err?.message);
    } finally {
      setTabLoading(false);
    }
  }, [plannerDate, loadRoadmapDetail]);

  // Core Data Loader: fetches only essential initial workspace data + active tab if needed
  const loadAllData = useCallback(async (isInitial = false) => {
    if (isInitial) {
      setInitialLoading(true);
    }
    setError(null);
    try {
      const [semestersRes, subjectsRes, assessmentsRes, vaultRes] = await Promise.allSettled([
        fetchSemestersApi(),
        fetchSubjectsApi(),
        fetchAssessmentsApi(),
        fetchKnowledgeResourcesApi({ size: 100 }),
      ]);

      if (semestersRes.status === 'fulfilled') {
        const semList = semestersRes.value || [];
        setSemesters(semList);
        setSelectedSemesterId((prev) => {
          if (prev && prev !== 'all') return prev;
          const curr = semList.find((s) => s.isCurrent);
          return curr ? String(curr.id) : (semList.length > 0 ? String(semList[0].id) : 'all');
        });
      }
      if (subjectsRes.status === 'fulfilled') setSubjects(subjectsRes.value || []);
      if (assessmentsRes.status === 'fulfilled') setAssessments(assessmentsRes.value || []);
      if (vaultRes.status === 'fulfilled') setVaultItems(vaultRes.value || []);

      if (isInitial && activeTab !== 'subjects') {
        ensureSectionData(activeTab);
      } else if (!isInitial) {
        await Promise.allSettled(
          Array.from(loadedSectionsRef.current).map((sec) => {
            loadedSectionsRef.current.delete(sec);
            return ensureSectionData(sec);
          })
        );
      }
    } catch (err) {
      setError(err.message || 'Failed to load learning workspace.');
    } finally {
      if (isInitial) {
        setInitialLoading(false);
      }
    }
  }, [activeTab, ensureSectionData]);

  useEffect(() => {
    loadAllData(true);
    // Load core workspace once on initial mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    ensureSectionData(activeTab);
  }, [activeTab, ensureSectionData]);

  // Background status refresh when uploaded documents are still processing
  const hasPendingVaultDocs = useMemo(
    () =>
      vaultItems.some(
        (item) => item.resourceType === 'DOCUMENT' && (item.status === 'UPLOADED' || item.status === 'PROCESSING')
      ),
    [vaultItems]
  );

  useEffect(() => {
    if (!hasPendingVaultDocs) return;
    let ticks = 0;
    const timer = setInterval(async () => {
      ticks += 1;
      try {
        const res = await fetchKnowledgeResourcesApi({ size: 100 });
        const list = res || [];
        setVaultItems(list);
        const stillPending = list.some(
          (item) => item.resourceType === 'DOCUMENT' && (item.status === 'UPLOADED' || item.status === 'PROCESSING')
        );
        if (!stillPending || ticks >= 45) {
          clearInterval(timer);
          if (!stillPending) {
            reloadSubjects(selectedSemesterId);
          }
        }
      } catch (err) {
        console.error('Failed to poll pending vault items:', err);
        if (ticks >= 45) {
          clearInterval(timer);
        }
      }
    }, 4000);
    return () => clearInterval(timer);
  }, [hasPendingVaultDocs, selectedSemesterId]);

  // Silent refresh for vault documents after upload
  const reloadVaultItems = async () => {
    try {
      const res = await fetchKnowledgeResourcesApi({ size: 100 });
      setVaultItems(res || []);
    } catch (err) {
      console.error('Failed to reload vault items:', err);
    }
  };

  const reloadSubjects = async (semId = null) => {
    try {
      const res = await fetchSubjectsApi(semId && semId !== 'all' ? semId : null);
      setSubjects(res || []);
    } catch (err) {
      console.error('Failed to reload subjects:', err);
    }
  };

  const reloadSemesters = async () => {
    try {
      const res = await fetchSemestersApi();
      setSemesters(res || []);
    } catch (err) {
      console.error('Failed to reload semesters:', err);
    }
  };

  // Semester Handlers
  const handleOpenSemesterModal = (sem = null) => {
    setEditingSemester(sem);
    setSemesterModalOpen(true);
  };

  const handleSaveSemester = async (formData) => {
    try {
      if (editingSemester && editingSemester.id) {
        await updateSemesterApi(editingSemester.id, formData);
        setSuccessMessage(`Semester "${formData.name}" updated successfully.`);
      } else {
        const created = await createSemesterApi(formData);
        setSuccessMessage(`Semester "${created.name}" created successfully.`);
        setSelectedSemesterId(String(created.id));
      }
      await reloadSemesters();
      await reloadSubjects();
    } catch (err) {
      setError('Failed to save semester: ' + err.message);
      throw err;
    }
  };

  const handleSetCurrentSemester = async (semId) => {
    try {
      await setCurrentSemesterApi(semId);
      setSuccessMessage('Current semester updated.');
      await reloadSemesters();
    } catch (err) {
      setError('Failed to update current semester: ' + err.message);
    }
  };

  const handleDeleteSemester = async (semId) => {
    if (!window.confirm('Delete this semester? Enrolled courses and materials will be safely unlinked without data loss.')) {
      return;
    }
    try {
      await deleteSemesterApi(semId);
      setSuccessMessage('Semester deleted successfully.');
      if (String(selectedSemesterId) === String(semId)) {
        setSelectedSemesterId('all');
      }
      if (selectedSubject && String(selectedSubject.semesterId) === String(semId)) {
        setSelectedSubject(null);
      }
      await reloadSemesters();
      await reloadSubjects();
    } catch (err) {
      setError('Failed to delete semester: ' + err.message);
    }
  };

  // Subject Handlers
  const handleOpenSubjectModal = (sub = null) => {
    setEditingSubject(sub);
    setSubjectModalOpen(true);
  };

  const handleSaveSubject = async (formData) => {
    try {
      if (editingSubject && editingSubject.id) {
        const updated = await updateSubjectApi(editingSubject.id, formData);
        setSuccessMessage(`Subject "${updated.name}" updated successfully.`);
        if (selectedSubject && String(selectedSubject.id) === String(updated.id)) {
          setSelectedSubject(updated);
        }
      } else {
        const created = await createSubjectApi(formData);
        setSuccessMessage(`Subject "${created.name}" created successfully.`);
      }
      await reloadSubjects(selectedSemesterId);
    } catch (err) {
      setError('Failed to save subject: ' + err.message);
      throw err;
    }
  };

  const handleDeleteSubject = async (subId) => {
    if (!window.confirm('Delete this course? All documents, quizzes, and notes will remain intact and safely unlinked.')) {
      return;
    }
    try {
      await deleteSubjectApi(subId);
      setSuccessMessage('Course deleted successfully.');
      if (selectedSubject && String(selectedSubject.id) === String(subId)) {
        setSelectedSubject(null);
      }
      await reloadSubjects(selectedSemesterId);
    } catch (err) {
      setError('Failed to delete subject: ' + err.message);
    }
  };

  const handleSelectSubject = async (sub) => {
    ensureSectionData('subjectDetail');
    try {
      const detail = await fetchSubjectDetailApi(sub.id);
      setSelectedSubject(detail);
    } catch {
      setSelectedSubject(sub);
    }
  };

  // Topic Handlers
  const handleOpenTopicModal = (topic = null, subjectName = '') => {
    setEditingTopic(topic);
    setTopicSubjectName(subjectName || selectedSubject?.name || '');
    setTopicModalOpen(true);
  };

  const handleSaveTopic = async (formData) => {
    if (!selectedSubject) return;
    try {
      if (editingTopic && editingTopic.id) {
        await updateSubjectTopicApi(editingTopic.id, formData);
        setSuccessMessage('Topic updated successfully.');
      } else {
        await createSubjectTopicApi(selectedSubject.id, formData);
        setSuccessMessage('Topic added to course syllabus.');
      }
      const detail = await fetchSubjectDetailApi(selectedSubject.id);
      setSelectedSubject(detail);
      await reloadSubjects(selectedSemesterId);
    } catch (err) {
      setError('Failed to save topic: ' + err.message);
      throw err;
    }
  };

  const handleDeleteTopic = async (topicId) => {
    if (!window.confirm('Delete this topic? Attached materials will be unlinked safely.')) return;
    if (!selectedSubject) return;
    try {
      await deleteSubjectTopicApi(topicId);
      setSuccessMessage('Topic removed.');
      const detail = await fetchSubjectDetailApi(selectedSubject.id);
      setSelectedSubject(detail);
      await reloadSubjects(selectedSemesterId);
    } catch (err) {
      setError('Failed to delete topic: ' + err.message);
    }
  };

  // Context-aware upload & note openers
  const handleOpenUploadWithContext = (ctx = {}) => {
    setModalAcademicContext({
      semesterId: ctx.semesterId || (selectedSemesterId !== 'all' ? selectedSemesterId : null),
      subjectId: ctx.subjectId || selectedSubject?.id || null,
    });
    setUploadModalOpen(true);
  };

  const handleOpenNoteWithContext = (ctx = {}) => {
    setModalAcademicContext({
      semesterId: ctx.semesterId || (selectedSemesterId !== 'all' ? selectedSemesterId : null),
      subjectId: ctx.subjectId || selectedSubject?.id || null,
    });
    setNoteModalOpen(true);
  };

  const handleDocumentUploadedSuccess = async (_doc) => {
    await Promise.allSettled([reloadVaultItems(), reloadSubjects(selectedSemesterId)]);
    setSuccessMessage('Document uploaded and added to your materials.');
  };

  const handleNoteSavedSuccess = async () => {
    await reloadVaultItems();
    setSuccessMessage('Note saved successfully.');
  };

  // Handlers for Roadmaps & Planner
  const handleCreateRoadmap = async (formData) => {
    try {
      const created = await createLearningRoadmapApi(formData);
      setSuccessMessage('New learning roadmap created successfully.');
      const list = await fetchLearningRoadmapsApi();
      setRoadmaps(list);
      loadRoadmapDetail(created.id);
    } catch (err) {
      setError('Failed to create roadmap: ' + err.message);
    }
  };

  const handleUpdateTaskStatus = async (taskId, status) => {
    try {
      await updateTaskStatusApi(taskId, status);
      if (selectedRoadmap) {
        loadRoadmapDetail(selectedRoadmap.id);
      }
      const list = await fetchLearningRoadmapsApi();
      setRoadmaps(list);
    } catch (err) {
      setError('Failed to update task: ' + err.message);
    }
  };

  const handleAddTaskToPhase = async (phaseId, taskData) => {
    try {
      await addRoadmapTaskApi(phaseId, taskData);
      setSuccessMessage('Task added to phase.');
      if (selectedRoadmap) {
        loadRoadmapDetail(selectedRoadmap.id);
      }
    } catch (err) {
      setError('Failed to add task: ' + err.message);
    }
  };

  const handleDeleteRoadmap = async (id) => {
    try {
      await deleteLearningRoadmapApi(id);
      setSuccessMessage('Roadmap removed.');
      const list = await fetchLearningRoadmapsApi();
      setRoadmaps(list);
      setSelectedRoadmap(list.length > 0 ? list[0] : null);
    } catch (err) {
      setError('Failed to delete roadmap: ' + err.message);
    }
  };

  const handleDeleteTask = async (taskId) => {
    try {
      await deleteRoadmapTaskApi(taskId);
      if (selectedRoadmap) {
        loadRoadmapDetail(selectedRoadmap.id);
      }
    } catch (err) {
      setError('Failed to delete task: ' + err.message);
    }
  };

  const handlePlannerDateChange = async (newDate) => {
    setPlannerDate(newDate);
    try {
      const p = await fetchDailyPlanApi(newDate);
      setDailyPlan(p);
    } catch (err) {
      setError('Failed to load plan for ' + newDate + ': ' + err.message);
    }
  };

  const handleCreatePlannerTask = async (taskData) => {
    try {
      await createPlannerTaskApi(taskData);
      setSuccessMessage('Task scheduled for ' + taskData.plannedDate);
      const p = await fetchDailyPlanApi(plannerDate);
      setDailyPlan(p);
    } catch (err) {
      setError('Failed to schedule task: ' + err.message);
    }
  };

  const handleUpdatePlannerTask = async (id, taskData) => {
    try {
      await updatePlannerTaskApi(id, taskData);
      const p = await fetchDailyPlanApi(plannerDate);
      setDailyPlan(p);
    } catch (err) {
      setError('Failed to update planner task: ' + err.message);
    }
  };

  const handleReschedulePlannerTask = async (id, newDate) => {
    try {
      await reschedulePlannerTaskApi(id, newDate);
      setSuccessMessage('Task rescheduled to ' + newDate);
      const p = await fetchDailyPlanApi(plannerDate);
      setDailyPlan(p);
    } catch (err) {
      setError('Failed to reschedule task: ' + err.message);
    }
  };

  const handleDeletePlannerTask = async (id) => {
    try {
      await deletePlannerTaskApi(id);
      const p = await fetchDailyPlanApi(plannerDate);
      setDailyPlan(p);
    } catch (err) {
      setError('Failed to delete task: ' + err.message);
    }
  };

  const handleAutoPopulateDailyPlan = async () => {
    try {
      const res = await autoPopulateDailyPlanApi(plannerDate);
      setDailyPlan(res);
      setSuccessMessage('Daily schedule populated based on active roadmaps & revisions.');
    } catch (err) {
      setError('Failed to auto-populate schedule: ' + err.message);
    }
  };

  // Handlers for Revision Queue
  const handleCreateRevisionItem = async (formData) => {
    try {
      await createRevisionItemApi(formData);
      setSuccessMessage('Item scheduled for spaced repetition.');
      const q = await fetchRevisionQueueApi();
      setRevisionQueue(q);
    } catch (err) {
      setError('Failed to schedule revision: ' + err.message);
    }
  };

  const handleCompleteRevision = async (id, qualityScore, notes) => {
    try {
      await completeRevisionApi(id, { qualityScore, reviewNotes: notes });
      setSuccessMessage('Review completed! Next interval updated.');
      const q = await fetchRevisionQueueApi();
      setRevisionQueue(q);
      setActiveReviewItem(null);
    } catch (err) {
      setError('Failed to record revision: ' + err.message);
    }
  };

  const handleDeleteRevisionItem = async (id) => {
    try {
      await deleteRevisionItemApi(id);
      const q = await fetchRevisionQueueApi();
      setRevisionQueue(q);
    } catch (err) {
      setError('Failed to remove revision item: ' + err.message);
    }
  };

  // Handlers for Assessments
  const handleGenerateAssessment = async (payload) => {
    try {
      const created = await generateAssessmentApi(payload);
      setSuccessMessage(`Assessment "${created.title}" generated from your study materials.`);
      const list = await fetchAssessmentsApi();
      setAssessments(list);
    } catch (err) {
      setError('Failed to generate assessment: ' + err.message);
    }
  };

  const handleStartAssessment = async (id) => {
    try {
      const delivery = await fetchAssessmentForDeliveryApi(id);
      setActiveDelivery(delivery);
      setLastResult(null);
    } catch (err) {
      setError('Failed to start assessment: ' + err.message);
    }
  };

  const handleSubmitAssessment = async (id, answersPayload) => {
    try {
      const result = await submitAssessmentApi(id, answersPayload);
      setLastResult(result);
      setActiveDelivery(null);
      setSuccessMessage(`Assessment scored: ${result.scorePercent}%!`);
      const h = await fetchAssessmentHistoryApi();
      setAttemptHistory(h);
      const aList = await fetchAssessmentsApi();
      setAssessments(aList);
    } catch (err) {
      setError('Failed to submit assessment: ' + err.message);
    }
  };

  // Handlers for Resources
  const handleAssociateResource = async (formData) => {
    try {
      await associateLearningResourceApi(formData);
      setSuccessMessage('Resource attached to learning topic.');
      const list = await fetchLearningResourcesApi();
      setResources(list);
    } catch (err) {
      setError('Failed to attach resource: ' + err.message);
    }
  };

  const handleMarkResourceStudied = async (id, studied) => {
    try {
      await markResourceStudiedApi(id, studied);
      const list = await fetchLearningResourcesApi();
      setResources(list);
    } catch (err) {
      setError('Failed to update studied status: ' + err.message);
    }
  };

  const handleDeleteResource = async (id) => {
    try {
      await deleteLearningResourceApi(id);
      const list = await fetchLearningResourcesApi();
      setResources(list);
    } catch (err) {
      setError('Failed to remove resource: ' + err.message);
    }
  };

  // Study Session Logger
  const handleLogStudySession = async (e) => {
    e.preventDefault();
    try {
      await logStudySessionApi(sessionForm);
      setSuccessMessage(`Logged ${sessionForm.durationMinutes} minutes of focused study.`);
      setSessionModalOpen(false);
      const p = await fetchDailyPlanApi(plannerDate);
      setDailyPlan(p);
    } catch (err) {
      setError('Failed to log study session: ' + err.message);
    }
  };

  // Filtered views across tabs
  const displayedVaultItems = useMemo(() => {
    let list = vaultItems;
    if (selectedSemesterId && selectedSemesterId !== 'all') {
      list = list.filter((item) => String(item.semesterId) === String(selectedSemesterId));
    }
    if (materialsSubjectFilter && materialsSubjectFilter !== 'all') {
      list = list.filter((item) => String(item.subjectId) === String(materialsSubjectFilter));
    }
    if (materialsSearch.trim()) {
      const q = materialsSearch.toLowerCase();
      list = list.filter((item) => item.title?.toLowerCase().includes(q));
    }
    return list;
  }, [vaultItems, selectedSemesterId, materialsSubjectFilter, materialsSearch]);

  const displayedAssessments = useMemo(() => {
    if (!selectedSemesterId || selectedSemesterId === 'all') return assessments;
    return assessments.filter((item) => String(item.semesterId) === String(selectedSemesterId));
  }, [assessments, selectedSemesterId]);

  const displayedRoadmaps = useMemo(() => {
    if (!selectedSemesterId || selectedSemesterId === 'all') return roadmaps;
    return roadmaps.filter((item) => String(item.semesterId) === String(selectedSemesterId));
  }, [roadmaps, selectedSemesterId]);

  const activeSemesterObject = useMemo(() => {
    if (!selectedSemesterId || selectedSemesterId === 'all') return null;
    return semesters.find((s) => String(s.id) === String(selectedSemesterId)) || null;
  }, [semesters, selectedSemesterId]);

  if (initialLoading) {
    return (
      <div className="p-6 sm:p-8 max-w-7xl mx-auto space-y-6">
        <div className="h-10 bg-bg-surface-elevated rounded-2xl w-64 animate-pulse" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-32 bg-bg-surface border border-border-default rounded-2xl animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      {/* 1. Clean, Minimalist Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-bg-surface border border-border-default rounded-2xl p-5 shadow-xs">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-text-primary tracking-tight">
            My Learning
          </h1>
          <p className="text-xs text-text-muted mt-0.5">
            Your university courses, syllabus topics, study documents, and revision schedules.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          <Button
            variant="primary"
            size="sm"
            onClick={() => handleOpenUploadWithContext()}
            className="shadow-xs"
          >
            + Upload Document
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => handleOpenNoteWithContext()}
          >
            + New Note
          </Button>
        </div>
      </div>

      {error && (
        <Alert variant="danger" onClose={() => setError(null)}>
          {error}
        </Alert>
      )}
      {successMessage && (
        <Alert variant="success" onClose={() => setSuccessMessage(null)}>
          {successMessage}
        </Alert>
      )}

      {/* 2. Primary Navigation Tabs */}
      <div className="bg-bg-surface border border-border-default rounded-2xl p-1.5 shadow-xs flex items-center gap-1.5 overflow-x-auto scrollbar-thin">
        {primaryTabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => handleTabChange(tab.id)}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === tab.id
                ? 'bg-brand-teal text-white shadow-xs font-bold'
                : 'text-text-secondary hover:text-text-primary hover:bg-bg-surface-elevated'
            }`}
          >
            <span>{tab.icon}</span>
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* 3. Tab Content Panels */}
      {tabLoading && (
        <div className="px-3.5 py-2 rounded-xl bg-bg-surface-elevated border border-border-subtle text-xs text-text-muted flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-brand-teal animate-pulse" />
          <span>Loading section data...</span>
        </div>
      )}

      {/* TAB 1: SEMESTERS & COURSES (Primary Academic Workspace) */}
      {activeTab === 'subjects' && (
        <SemesterWorkspaceTab
          semesters={semesters}
          subjects={subjects}
          selectedSemesterId={selectedSemesterId}
          onSelectSemester={setSelectedSemesterId}
          onOpenSemesterModal={handleOpenSemesterModal}
          onOpenSubjectModal={handleOpenSubjectModal}
          onOpenTopicModal={handleOpenTopicModal}
          onSetCurrentSemester={handleSetCurrentSemester}
          onDeleteSemester={handleDeleteSemester}
          onDeleteSubject={handleDeleteSubject}
          onDeleteTopic={handleDeleteTopic}
          selectedSubject={selectedSubject}
          onSelectSubject={handleSelectSubject}
          onBackToSubjects={() => setSelectedSubject(null)}
          vaultItems={vaultItems}
          assessments={assessments}
          revisionItems={revisionQueue?.items || []}
          roadmaps={roadmaps}
          onUploadMaterial={handleOpenUploadWithContext}
          onAddNote={handleOpenNoteWithContext}
          onGenerateQuiz={() => {
            setActiveTab('assessments');
            setSearchParams({ tab: 'assessments' });
          }}
          onScheduleRevision={() => {
            setActiveTab('revision');
            setSearchParams({ tab: 'revision' });
          }}
          onViewDocument={(docId) => setViewingDocId(docId)}
          onTakeAssessment={(assId) => {
            setActiveTab('assessments');
            handleStartAssessment(assId);
          }}
        />
      )}

      {/* TAB 2: STUDY MATERIALS & VAULT */}
      {activeTab === 'materials' && (
        <div className="space-y-6">
          {/* Controls Bar: Search and Filters */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-bg-surface border border-border-default rounded-2xl p-4 shadow-xs">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="text-xs font-bold text-text-primary">Filter:</span>
              <select
                value={selectedSemesterId}
                onChange={(e) => setSelectedSemesterId(e.target.value)}
                className="px-3 py-1.5 text-xs rounded-xl border border-border-default bg-bg-surface-elevated text-text-primary font-medium cursor-pointer"
              >
                <option value="all">All Semesters</option>
                {semesters.map((s) => (
                  <option key={s.id} value={String(s.id)}>
                    {s.name} {s.isCurrent ? '(Current)' : ''}
                  </option>
                ))}
              </select>

              <select
                value={materialsSubjectFilter}
                onChange={(e) => setMaterialsSubjectFilter(e.target.value)}
                className="px-3 py-1.5 text-xs rounded-xl border border-border-default bg-bg-surface-elevated text-text-primary font-medium cursor-pointer"
              >
                <option value="all">All Courses</option>
                {subjects
                  .filter((sub) => selectedSemesterId === 'all' || String(sub.semesterId) === String(selectedSemesterId))
                  .map((sub) => (
                    <option key={sub.id} value={String(sub.id)}>
                      {sub.name}
                    </option>
                  ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <Input
                placeholder="Search materials..."
                value={materialsSearch}
                onChange={(e) => setMaterialsSearch(e.target.value)}
                className="w-48 sm:w-56 text-xs"
              />
              <Button
                variant="primary"
                size="xs"
                onClick={() => handleOpenUploadWithContext()}
                className="shrink-0"
              >
                + Upload
              </Button>
              <Link to="/knowledge-hub">
                <Button variant="outline" size="xs" className="shrink-0">
                  Vault Library →
                </Button>
              </Link>
            </div>
          </div>

          {/* Uploaded Documents List */}
          <div className="rounded-2xl border border-border-default bg-bg-surface p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-text-primary">
                Your Course Materials ({displayedVaultItems.length})
              </h3>
              {activeSemesterObject && (
                <span className="text-xs text-brand-teal font-semibold">
                  Showing {activeSemesterObject.name}
                </span>
              )}
            </div>

            {displayedVaultItems.length === 0 ? (
              <div className="py-12 text-center text-xs text-text-muted space-y-2">
                <div className="w-12 h-12 rounded-xl bg-brand-teal/10 text-brand-teal mx-auto flex items-center justify-center text-xl font-bold">
                  📄
                </div>
                <p className="font-semibold text-text-primary text-sm">No study materials found</p>
                <p className="text-xs max-w-sm mx-auto">
                  Upload textbook chapters, lecture slides, or markdown notes to ground the AI assistant.
                </p>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => handleOpenUploadWithContext()}
                  className="mt-2"
                >
                  + Upload First Document
                </Button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {displayedVaultItems.map((item) => {
                  const itemSub = subjects.find((s) => String(s.id) === String(item.subjectId));
                  return (
                    <div
                      key={item.id}
                      className="p-4 rounded-xl border border-border-default bg-bg-surface-elevated/40 flex flex-col justify-between hover:border-brand-teal/40 transition-all gap-3 shadow-xs"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <span className="text-xl shrink-0 mt-0.5">
                          {item.type === 'DOCUMENT' ? '📄' : item.type === 'NOTE' ? '📝' : '🔗'}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold text-text-primary truncate" title={item.title}>
                            {item.title}
                          </p>
                          <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                            <span className="text-[10px] text-text-muted font-mono uppercase">
                              {item.type}
                            </span>
                            {itemSub && (
                              <span
                                className="px-1.5 py-0.2 rounded text-[10px] font-semibold text-white truncate"
                                style={{ backgroundColor: itemSub.color || '#178582' }}
                              >
                                {itemSub.code || itemSub.name}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-border-subtle text-xs">
                        <span className="text-[11px] text-text-muted">
                          {item.fileSize ? item.fileSize : 'Saved note'}
                        </span>
                        {item.type === 'DOCUMENT' && (
                          <button
                            type="button"
                            onClick={() => setViewingDocId(item.id)}
                            className="text-brand-teal font-semibold hover:underline cursor-pointer text-xs"
                          >
                            View Document →
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Attached Subject Resources */}
          <LearningResourcesTab
            resources={resources}
            onAssociateResource={handleAssociateResource}
            onMarkStudied={handleMarkResourceStudied}
            onDeleteResource={handleDeleteResource}
          />
        </div>
      )}

      {/* TAB 3: LEARNING PLAN & ROADMAPS */}
      {activeTab === 'plan' && (
        <div className="space-y-6">
          {/* Sub-navigation between Roadmaps and Daily Planner */}
          <div className="flex items-center justify-between pb-2 border-b border-border-subtle">
            <div className="inline-flex p-1 rounded-xl bg-bg-surface-elevated border border-border-default text-xs font-semibold">
              <button
                type="button"
                onClick={() => setPlanSubView('roadmaps')}
                className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                  planSubView === 'roadmaps' ? 'bg-brand-teal text-white shadow-xs' : 'text-text-muted hover:text-text-primary'
                }`}
              >
                🗺️ Curricula & Roadmaps ({displayedRoadmaps.length})
              </button>
              <button
                type="button"
                onClick={() => setPlanSubView('planner')}
                className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                  planSubView === 'planner' ? 'bg-brand-teal text-white shadow-xs' : 'text-text-muted hover:text-text-primary'
                }`}
              >
                📅 Daily Study Schedule
              </button>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="xs"
                onClick={() => setSessionModalOpen(true)}
              >
                ⏱️ Log Study Session
              </Button>
              <Button
                variant="outline"
                size="xs"
                onClick={handleAutoPopulateDailyPlan}
              >
                ⚡ Auto-populate Plan
              </Button>
            </div>
          </div>

          {planSubView === 'roadmaps' ? (
            <LearningRoadmapsTab
              roadmaps={displayedRoadmaps}
              selectedRoadmap={selectedRoadmap}
              onSelectRoadmap={loadRoadmapDetail}
              onCreateRoadmap={handleCreateRoadmap}
              onUpdateTaskStatus={handleUpdateTaskStatus}
              onAddTaskToPhase={handleAddTaskToPhase}
              onDeleteRoadmap={handleDeleteRoadmap}
              onDeleteTask={handleDeleteTask}
              onOpenResourceModal={() => setActiveTab('materials')}
            />
          ) : (
            <DailyPlannerTab
              dailyPlan={dailyPlan}
              currentDate={plannerDate}
              onDateChange={handlePlannerDateChange}
              onCreateTask={handleCreatePlannerTask}
              onUpdateTask={handleUpdatePlannerTask}
              onRescheduleTask={handleReschedulePlannerTask}
              onDeleteTask={handleDeletePlannerTask}
              onAutoPopulate={handleAutoPopulateDailyPlan}
              onOpenStudySessionModal={() => setSessionModalOpen(true)}
            />
          )}
        </div>
      )}

      {/* TAB 4: PRACTICE & QUIZZES */}
      {activeTab === 'assessments' && (
        <AssessmentsTab
          assessments={displayedAssessments}
          attemptHistory={attemptHistory}
          onGenerateAssessment={handleGenerateAssessment}
          onStartAssessment={handleStartAssessment}
          activeDelivery={activeDelivery}
          onSubmitAssessment={handleSubmitAssessment}
          lastResult={lastResult}
          onClearDeliveryAndResult={() => {
            setActiveDelivery(null);
            setLastResult(null);
          }}
        />
      )}

      {/* TAB 5: SPACED REVISION */}
      {activeTab === 'revision' && (
        <SpacedRevisionTab
          revisionQueue={revisionQueue}
          onCreateRevisionItem={handleCreateRevisionItem}
          onCompleteRevision={handleCompleteRevision}
          onDeleteRevisionItem={handleDeleteRevisionItem}
          activeReviewItem={activeReviewItem}
          setActiveReviewItem={setActiveReviewItem}
        />
      )}

      {/* TAB 6: CONCEPT MASTERY & RADAR */}
      {activeTab === 'radar' && (
        <LearningGapRadarTab gaps={gaps} onNavigateTab={handleTabChange} />
      )}

      {/* SEMESTER, SUBJECT, AND TOPIC MODALS */}
      <SemesterModal
        isOpen={semesterModalOpen}
        onClose={() => setSemesterModalOpen(false)}
        onSave={handleSaveSemester}
        initialSemester={editingSemester}
        nextSemesterNumber={semesters.length + 1}
      />

      <SubjectModal
        isOpen={subjectModalOpen}
        onClose={() => setSubjectModalOpen(false)}
        onSave={handleSaveSubject}
        initialSubject={editingSubject}
        activeSemesterId={selectedSemesterId !== 'all' ? selectedSemesterId : (semesters[0]?.id || null)}
        allSemesters={semesters}
      />

      <TopicModal
        isOpen={topicModalOpen}
        onClose={() => setTopicModalOpen(false)}
        onSave={handleSaveTopic}
        initialTopic={editingTopic}
        subjectName={topicSubjectName}
      />

      {/* DOCUMENT & NOTE MODALS WITH SEMESTER/SUBJECT CONTEXT */}
      <DocumentUploadModal
        isOpen={uploadModalOpen}
        onClose={() => setUploadModalOpen(false)}
        onUploadSuccess={handleDocumentUploadedSuccess}
        semesterId={modalAcademicContext.semesterId || (selectedSemesterId !== 'all' ? selectedSemesterId : null)}
        subjectId={modalAcademicContext.subjectId || selectedSubject?.id || null}
        allSemesters={semesters}
        allSubjects={subjects}
      />

      <KnowledgeItemModal
        isOpen={noteModalOpen}
        onClose={() => setNoteModalOpen(false)}
        onSaved={handleNoteSavedSuccess}
        semesterId={modalAcademicContext.semesterId || (selectedSemesterId !== 'all' ? selectedSemesterId : null)}
        subjectId={modalAcademicContext.subjectId || selectedSubject?.id || null}
        allSemesters={semesters}
        allSubjects={subjects}
      />

      {viewingDocId && (
        <DocumentViewModal
          isOpen={Boolean(viewingDocId)}
          onClose={() => setViewingDocId(null)}
          documentId={viewingDocId}
        />
      )}

      {/* Log Study Session Modal */}
      <Modal
        isOpen={sessionModalOpen}
        onClose={() => setSessionModalOpen(false)}
        title="Log Focused Study Session"
        subtitle="Track actual learning minutes to update streaks and study statistics."
      >
        <form onSubmit={handleLogStudySession} className="space-y-4">
          <Input
            label="Study Duration (Minutes)"
            type="number"
            min="5"
            max="480"
            value={sessionForm.durationMinutes}
            onChange={(e) => setSessionForm({ ...sessionForm, durationMinutes: Number(e.target.value) })}
            required
          />

          <div>
            <label className="block text-xs font-semibold text-text-secondary mb-1">
              Category
            </label>
            <select
              value={sessionForm.category}
              onChange={(e) => setSessionForm({ ...sessionForm, category: e.target.value })}
              className="w-full px-3 py-2 text-xs rounded-xl border border-border-default bg-bg-surface text-text-primary"
            >
              <option value="ROADMAP_STUDY">Curriculum / Roadmap</option>
              <option value="DSA_PRACTICE">DSA / Coding</option>
              <option value="DOCUMENT_READING">Textbook / Document Reading</option>
              <option value="EXAM_REVISION">Exam Revision</option>
              <option value="PROJECT_WORK">Project Implementation</option>
            </select>
          </div>

          <Input
            label="Session Title / Topic"
            placeholder="e.g., Dynamic Programming memoization"
            value={sessionForm.title}
            onChange={(e) => setSessionForm({ ...sessionForm, title: e.target.value })}
            required
          />

          <div className="pt-2 flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setSessionModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Save Session
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
