import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bell,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  Download,
  ExternalLink,
  Eye,
  LayoutDashboard,
  Lock,
  LogOut,
  Megaphone,
  Menu,
  PlusCircle,
  ShieldCheck,
  Unlock,
  Upload,
  User,
  Users,
  Video,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ApiError, apiRequest, uploadClassVideoFile, uploadSlideFile } from '../lib/api';
import { BrandLogo } from '../components/BrandLogo';
import { QuizPreviewModal } from '../components/QuizPreviewModal';
import { StudentProgressionModal } from '../components/StudentProgressionModal';
import { TopicStudioModal, type ModuleTopicItem } from '../components/TopicStudioModal';
import {
  downloadQuizExcelTemplate,
  parseQuizSpreadsheet,
  type ParsedQuizQuestion,
} from '../lib/quizExcel';

interface TutorCohort {
  id: string;
  name: string;
  code: string;
  track: string;
  courseOutlineUrl?: string | null;
  startDate: string;
  endDate: string;
  isActive: boolean;
  _count: { students: number; modules: number; assessments: number };
}

interface TutorStudent {
  id: string;
  fullName: string;
  email: string;
  track: string;
  enrollmentStatus: string;
  cohortId: string | null;
  courseStartDate?: string | null;
  assignedAdvisorId?: string | null;
  assignedAdvisor?: { id: string; fullName: string; email: string } | null;
  lastLoginAt: string | null;
  createdAt: string;
  cohort: { name: string; code: string } | null;
}

interface TutorModule {
  id: string;
  cohortId: string;
  weekNumber: number;
  title: string;
  summary: string;
  zoomJoinUrl: string | null;
  scheduledAt: string | null;
  replayVideoUrl: string | null;
  slideResourceUrl: string | null;
  isPublished: boolean;
  isLocked?: boolean;
  isCompleted?: boolean;
  cohort: { id: string; name: string; code: string };
  topics?: ModuleTopicItem[];
  _count: { assignments: number };
}

interface TutorSubmission {
  id: string;
  repoUrl: string | null;
  liveUrl: string | null;
  documentUrl: string | null;
  screenshotUrl?: string | null;
  studentNotes: string | null;
  status: 'SUBMITTED' | 'REVISION_REQUIRED' | 'APPROVED';
  score: number | null;
  adminFeedback: string | null;
  createdAt: string;
  user: { id: string; fullName: string; email: string };
  assignment: {
    id: string;
    title: string;
    maxScore: number;
    deadline: string;
    module: {
      weekNumber: number;
      title: string;
      cohort: { id: string; name: string; code: string };
    };
  };
}

interface TutorAssessment {
  id: string;
  title: string;
  durationMinutes: number;
  passingScorePercent: number;
  cohort: { name: string; code: string };
  _count: { questions: number; attempts: number };
}

interface TutorAnnouncement {
  id: string;
  title: string;
  body: string;
  priority: 'NORMAL' | 'URGENT';
  createdAt: string;
  cohort: { name: string; code: string };
  author: { fullName: string };
}

interface TutorOverview {
  cohorts: TutorCohort[];
  students: TutorStudent[];
  engagement: {
    total: number;
    active7d: number;
    inactive8to30d: number;
    dormant30dPlus: number;
  };
  modules: TutorModule[];
  submissions: TutorSubmission[];
  assessments: TutorAssessment[];
  announcements: TutorAnnouncement[];
}

type TutorView =
  | 'dashboard'
  | 'schedule'
  | 'courses'
  | 'students'
  | 'grading'
  | 'assessments'
  | 'noticeboard'
  | 'account';

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function getInitials(name?: string): string {
  if (!name) return 'TU';
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');
}

export const TutorDashboardPage: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [activeView, setActiveView] = useState<TutorView>('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [data, setData] = useState<TutorOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [banner, setBanner] = useState('');

  // Module upsert form
  const [modForm, setModForm] = useState({
    cohortId: '',
    weekNumber: 1,
    title: '',
    summary: '',
    zoomJoinUrl: '',
    scheduledAt: '',
    replayVideoUrl: '',
    slideResourceUrl: '',
  });
  const [savingMod, setSavingMod] = useState(false);

  // Announcement form
  const [annForm, setAnnForm] = useState({
    cohortId: '',
    title: '',
    body: '',
    priority: 'NORMAL' as 'NORMAL' | 'URGENT',
  });
  const [savingAnn, setSavingAnn] = useState(false);

  // Tutor Assignment creation form
  const [asgForm, setAsgForm] = useState({
    moduleId: '',
    type: 'ASSIGNMENT' as 'ASSIGNMENT' | 'MINI_PROJECT' | 'FINAL_PROJECT',
    title: '',
    instructions: '',
    deadline: '',
    maxScore: '100',
  });
  const [savingAsg, setSavingAsg] = useState(false);
  const [uploadingSlide, setUploadingSlide] = useState(false);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [uploadingOutline, setUploadingOutline] = useState(false);
  const slideFileInputRef = useRef<HTMLInputElement | null>(null);
  const videoFileInputRef = useRef<HTMLInputElement | null>(null);
  const outlineFileInputRef = useRef<HTMLInputElement | null>(null);
  const quizExcelInputRef = useRef<HTMLInputElement | null>(null);

  // Tutor Post-Class Quiz / Topic Test + Question form
  const [quizForm, setQuizForm] = useState({
    cohortId: '',
    moduleId: '',
    topicId: '',
    kind: 'QUIZ' as 'QUIZ' | 'TEST',
    title: '',
    description: '',
    durationMinutes: '15',
    passingScorePercent: '70',
  });
  const [savingQuiz, setSavingQuiz] = useState(false);
  const [selectedQuizId, setSelectedQuizId] = useState('');
  const [quizQuestions, setQuizQuestions] = useState<
    Array<{
      id: string;
      questionText: string;
      codeSnippet?: string | null;
      optionsJson: string[];
      correctOptionIndex: number;
      points: number;
    }>
  >([]);
  const [stagedExcelQuestions, setStagedExcelQuestions] = useState<ParsedQuizQuestion[]>([]);
  const [topicStudio, setTopicStudio] = useState<{
    cohortCode: string;
    moduleId: string;
    weekNumber: number;
    moduleTitle: string;
    existingTopic: ModuleTopicItem | null;
    nextOrderIndex: number;
  } | null>(null);
  const [importingExcel, setImportingExcel] = useState(false);
  const [showQuizPreview, setShowQuizPreview] = useState(false);
  const [progressionStudent, setProgressionStudent] = useState<{
    id: string;
    fullName: string;
  } | null>(null);
  const [qForm, setQForm] = useState({
    questionText: '',
    optionA: '',
    optionB: '',
    optionC: '',
    optionD: '',
    correctOptionIndex: '0',
    points: '10',
  });

  // Submission review form state
  const [reviewDrafts, setReviewDrafts] = useState<
    Record<string, { score: string; feedback: string }>
  >({});
  const [reviewingId, setReviewingId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<TutorOverview>('/tutor/overview');
      setData(res);
      if (res.cohorts.length > 0) {
        setModForm((prev) => ({ ...prev, cohortId: prev.cohortId || res.cohorts[0].id }));
        setAnnForm((prev) => ({ ...prev, cohortId: prev.cohortId || res.cohorts[0].id }));
        setQuizForm((prev) => ({ ...prev, cohortId: prev.cohortId || res.cohorts[0].id }));
      }
      if (res.modules.length > 0) {
        setAsgForm((prev) => ({ ...prev, moduleId: prev.moduleId || res.modules[0].id }));
      }
      const drafts: Record<string, { score: string; feedback: string }> = {};
      for (const s of res.submissions) {
        drafts[s.id] = {
          score: s.score !== null ? String(s.score) : '',
          feedback: s.adminFeedback || '',
        };
      }
      setReviewDrafts(drafts);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load Tutor Dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSaveModule = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingMod(true);
    setBanner('');
    setError('');
    try {
      await apiRequest('/tutor/modules', {
        method: 'POST',
        body: JSON.stringify({
          ...modForm,
          weekNumber: Number(modForm.weekNumber),
          isPublished: true,
        }),
      });
      setBanner(`Week ${modForm.weekNumber} module saved and published.`);
      setModForm((prev) => ({
        ...prev,
        weekNumber: prev.weekNumber + 1,
        title: '',
        summary: '',
        zoomJoinUrl: '',
        scheduledAt: '',
        replayVideoUrl: '',
        slideResourceUrl: '',
      }));
      await loadData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to save module.');
    } finally {
      setSavingMod(false);
    }
  };

  const handlePostAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAnn(true);
    setBanner('');
    setError('');
    try {
      await apiRequest('/tutor/announcements', {
        method: 'POST',
        body: JSON.stringify(annForm),
      });
      setBanner('Announcement posted to cohort students.');
      setAnnForm((prev) => ({ ...prev, title: '', body: '' }));
      await loadData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to post announcement.');
    } finally {
      setSavingAnn(false);
    }
  };

  const handleUploadCourseOutline = async (cohortId: string, file?: File | null) => {
    if (!file || !cohortId) return;
    setUploadingOutline(true);
    setBanner('');
    setError('');
    try {
      const uploaded = await uploadSlideFile('/tutor/uploads/slide', file);
      await apiRequest(`/tutor/cohorts/${cohortId}/outline`, {
        method: 'PATCH',
        body: JSON.stringify({ courseOutlineUrl: uploaded.url }),
      });
      setBanner(`Course Outline "${uploaded.originalName}" uploaded and published to students.`);
      await loadData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to upload course outline.');
    } finally {
      setUploadingOutline(false);
    }
  };

  const handleUploadClassVideo = async (file?: File | null) => {
    if (!file) return;
    setUploadingVideo(true);
    setBanner('');
    setError('');
    try {
      const res = await uploadClassVideoFile('/tutor/uploads/video', file);
      setModForm((prev) => ({ ...prev, replayVideoUrl: res.url }));
      setBanner(
        `Uploaded "${res.originalName}". Video stays live for 48 hours, then auto-deletes leaving only PDF slides.`
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to upload class video.');
    } finally {
      setUploadingVideo(false);
    }
  };

  const handleUploadSlidePdf = async (file?: File | null) => {
    if (!file) return;
    setUploadingSlide(true);
    setBanner('');
    setError('');
    try {
      const res = await uploadSlideFile('/tutor/uploads/slide', file);
      setModForm((prev) => ({ ...prev, slideResourceUrl: res.url }));
      setBanner(`Uploaded "${res.originalName}". Click Save & Publish Module to attach.`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to upload slide file.');
    } finally {
      setUploadingSlide(false);
    }
  };

  const loadTutorQuizQuestions = async (quizId: string) => {
    setSelectedQuizId(quizId);
    if (!quizId) {
      setQuizQuestions([]);
      return;
    }
    try {
      const res = await apiRequest<{
        questions: Array<{
          id: string;
          questionText: string;
          codeSnippet?: string | null;
          optionsJson: string[];
          correctOptionIndex: number;
          points: number;
        }>;
      }>(`/tutor/assessments/${quizId}/questions`);
      setQuizQuestions(res.questions);
    } catch {
      setQuizQuestions([]);
    }
  };

  const handleTutorExcelFile = async (file?: File | null) => {
    if (!file) return;
    setError('');
    setBanner('');
    try {
      const parsed = await parseQuizSpreadsheet(file);
      if (parsed.questions.length === 0) {
        setError('No valid question rows found. Download the Excel template for the exact columns.');
        setStagedExcelQuestions([]);
        return;
      }
      setStagedExcelQuestions(parsed.questions);
      setBanner(`Parsed ${parsed.questions.length} question(s) from "${file.name}". Click Import below.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to read spreadsheet.');
    }
  };

  const handleImportTutorExcel = async () => {
    if (!selectedQuizId || stagedExcelQuestions.length === 0) return;
    setImportingExcel(true);
    setError('');
    setBanner('');
    try {
      const res = await apiRequest<{ importedCount: number }>(
        `/tutor/assessments/${selectedQuizId}/questions/bulk`,
        {
          method: 'POST',
          body: JSON.stringify({ questions: stagedExcelQuestions }),
        }
      );
      setBanner(`Imported ${res.importedCount} question(s) into the quiz.`);
      setStagedExcelQuestions([]);
      await loadTutorQuizQuestions(selectedQuizId);
      await loadData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Bulk import failed.');
    } finally {
      setImportingExcel(false);
    }
  };

  const handleDeleteTutorQuestion = async (questionId: string) => {
    try {
      await apiRequest(`/tutor/questions/${questionId}`, { method: 'DELETE' });
      if (selectedQuizId) await loadTutorQuizQuestions(selectedQuizId);
      await loadData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to delete question.');
    }
  };

  const handleCreateAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAsg(true);
    setBanner('');
    setError('');
    try {
      await apiRequest('/tutor/assignments', {
        method: 'POST',
        body: JSON.stringify({
          moduleId: asgForm.moduleId,
          type: asgForm.type,
          title: asgForm.title,
          instructions: asgForm.instructions,
          deadline: asgForm.deadline,
          maxScore: Number(asgForm.maxScore || 100),
          isRequired: true,
        }),
      });
      setBanner('Deliverable published to cohort students.');
      setAsgForm((prev) => ({ ...prev, title: '', instructions: '', deadline: '' }));
      await loadData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to create assignment.');
    } finally {
      setSavingAsg(false);
    }
  };

  const handleCreateQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingQuiz(true);
    setBanner('');
    setError('');
    try {
      const res = await apiRequest<{ assessment: { id: string; title: string } }>(
        '/tutor/assessments',
        {
          method: 'POST',
          body: JSON.stringify({
            cohortId: quizForm.cohortId,
            moduleId: quizForm.moduleId || undefined,
            topicId: quizForm.topicId || undefined,
            kind: quizForm.kind,
            title: quizForm.title,
            description: quizForm.description,
            durationMinutes: Number(quizForm.durationMinutes || 15),
            passingScorePercent: Number(quizForm.passingScorePercent || 70),
          }),
        }
      );
      let importedCount = 0;
      if (stagedExcelQuestions.length > 0) {
        const bulkRes = await apiRequest<{ importedCount: number }>(
          `/tutor/assessments/${res.assessment.id}/questions/bulk`,
          {
            method: 'POST',
            body: JSON.stringify({ questions: stagedExcelQuestions }),
          }
        );
        importedCount = bulkRes.importedCount;
        setStagedExcelQuestions([]);
      }
      setBanner(
        importedCount > 0
          ? `Post-class quiz "${res.assessment.title}" created with ${importedCount} imported question(s)!`
          : `Post-class quiz "${res.assessment.title}" created! Add questions below.`
      );
      setQuizForm((prev) => ({ ...prev, title: '', description: '' }));
      await loadData();
      await loadTutorQuizQuestions(res.assessment.id);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to create quiz.');
    } finally {
      setSavingQuiz(false);
    }
  };

  const handleAddQuizQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedQuizId) return;
    const options = [qForm.optionA, qForm.optionB, qForm.optionC, qForm.optionD]
      .map((s) => s.trim())
      .filter(Boolean);
    if (options.length < 2) {
      setError('Provide at least 2 options.');
      return;
    }
    setBanner('');
    setError('');
    try {
      await apiRequest(`/tutor/assessments/${selectedQuizId}/questions`, {
        method: 'POST',
        body: JSON.stringify({
          questionText: qForm.questionText,
          options,
          correctOptionIndex: Math.min(Number(qForm.correctOptionIndex), options.length - 1),
          points: Number(qForm.points || 10),
        }),
      });
      setBanner('Question added to quiz.');
      setQForm({
        questionText: '',
        optionA: '',
        optionB: '',
        optionC: '',
        optionD: '',
        correctOptionIndex: '0',
        points: '10',
      });
      await loadTutorQuizQuestions(selectedQuizId);
      await loadData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to add question.');
    }
  };

  const handleReviewSubmission = async (
    submissionId: string,
    status: 'APPROVED' | 'REVISION_REQUIRED'
  ) => {
    const draft = reviewDrafts[submissionId] || { score: '', feedback: '' };
    setReviewingId(submissionId);
    setBanner('');
    setError('');
    try {
      await apiRequest(`/tutor/submissions/${submissionId}/review`, {
        method: 'PATCH',
        body: JSON.stringify({
          status,
          ...(draft.score ? { score: Number(draft.score) } : {}),
          adminFeedback: draft.feedback,
        }),
      });
      setBanner(`Submission marked ${status.replace('_', ' ')}.`);
      await loadData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to update submission.');
    } finally {
      setReviewingId(null);
    }
  };

  const handleSignOut = async () => {
    await logout();
    navigate('/login');
  };

  const pendingSubmissions = useMemo(
    () => (data?.submissions || []).filter((s) => s.status === 'SUBMITTED'),
    [data]
  );
  const approvedSubmissions = useMemo(
    () => (data?.submissions || []).filter((s) => s.status === 'APPROVED'),
    [data]
  );

  const firstName = user?.fullName?.split(' ')[0] || 'Tutor';
  const todayFormatted = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  const navGroups: Array<{
    label: string;
    items: Array<{
      key: TutorView;
      label: string;
      icon: React.ComponentType<{ className?: string }>;
      badge?: number;
    }>;
  }> = [
    {
      label: 'Main menu',
      items: [
        { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
        { key: 'schedule', label: 'Events calendar', icon: Calendar },
      ],
    },
    {
      label: 'Education',
      items: [
        { key: 'courses', label: 'My cohorts & modules', icon: BookOpen },
        { key: 'students', label: 'Students', icon: Users },
      ],
    },
    {
      label: 'Evaluation',
      items: [
        {
          key: 'grading',
          label: 'Assignments',
          icon: ClipboardCheck,
          badge: pendingSubmissions.length || undefined,
        },
        { key: 'assessments', label: 'Assessments', icon: ShieldCheck },
      ],
    },
    {
      label: 'Communications',
      items: [{ key: 'noticeboard', label: 'Noticeboard', icon: Megaphone }],
    },
    {
      label: 'User',
      items: [{ key: 'account', label: 'My profile', icon: User }],
    },
  ];

  const viewTitles: Record<TutorView, string> = {
    dashboard: 'Instructor Dashboard',
    schedule: 'Live Classes & Schedule',
    courses: 'Assigned Cohorts & Modules',
    students: 'Enrolled Students',
    grading: 'Grading Queue',
    assessments: 'Cohort Assessments',
    noticeboard: 'Noticeboard',
    account: 'Tutor Profile',
  };

  const selectView = (view: TutorView) => {
    setActiveView(view);
    setSidebarOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f6f8fb] text-sm text-slate-600">
        Loading Instructor Dashboard...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f6f8fb] text-[#0a192f] flex">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#0a192f]/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* LEFT SIDEBAR */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-slate-200 flex flex-col transition-transform duration-200 lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-5 border-b border-slate-200 flex items-center justify-between">
          <Link to="/" className="flex items-center">
            <BrandLogo theme="light" />
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {navGroups.map((group) => (
            <div key={group.label}>
              <div className="px-3 mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                {group.label}
              </div>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = activeView === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => selectView(item.key)}
                      className={`w-full flex items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#0a192f] text-white'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-[#0a192f]'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon
                          className={`w-4 h-4 ${active ? 'text-[#00ff88]' : 'text-slate-400'}`}
                        />
                        {item.label}
                      </span>
                      {item.badge !== undefined && item.badge > 0 && (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            active
                              ? 'bg-[#00ff88] text-[#0a192f]'
                              : 'bg-[#00994d]/10 text-[#00994d]'
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          <div className="pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={handleSignOut}
              className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold text-slate-600 hover:bg-red-50 hover:text-red-700 cursor-pointer"
            >
              <LogOut className="w-4 h-4 text-slate-400" />
              Sign out
            </button>
          </div>
        </nav>

        <div className="p-3.5 border-t border-slate-200 flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-[#0a192f] text-[#00ff88] flex items-center justify-center text-xs font-bold">
            {getInitials(user?.fullName)}
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold text-[#0a192f] truncate">{user?.fullName}</div>
            <div className="text-[11px] text-slate-500">Instructor</div>
          </div>
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-200 text-[#0a192f] cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>
            <h1 className="text-sm sm:text-base font-bold text-[#0a192f]">
              {viewTitles[activeView]}
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => selectView('noticeboard')}
              className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:text-[#0a192f] cursor-pointer"
            >
              <Bell className="w-4 h-4" />
            </button>
            <div className="hidden sm:flex items-center gap-2.5 pl-2 border-l border-slate-200">
              <div className="w-8 h-8 rounded-full bg-[#0a192f] text-[#00ff88] flex items-center justify-center text-[11px] font-bold">
                {getInitials(user?.fullName)}
              </div>
              <div className="leading-tight">
                <div className="text-xs font-bold text-[#0a192f]">{user?.fullName}</div>
                <div className="text-[10px] text-slate-500">Instructor</div>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1320px] w-full mx-auto space-y-6">
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
              {error}
            </div>
          )}
          {banner && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
              {banner}
            </div>
          )}

          {/* VIEW 1: INSTRUCTOR BENTO DASHBOARD */}
          {activeView === 'dashboard' && data && (
            <div className="space-y-6">
              <div>
                <div className="text-xs text-slate-500">{todayFormatted}</div>
                <h2 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-[#0a192f]">
                  {getGreeting()}, {firstName}
                </h2>
                <p className="mt-1 text-xs sm:text-sm text-slate-600">
                  You are assigned to {data.cohorts.length} cohort(s) with {data.students.length}{' '}
                  student(s) and {pendingSubmissions.length} submission(s) waiting for review.
                </p>
              </div>

              {/* Waiting for you + Top Cohorts */}
              <div className="grid lg:grid-cols-3 gap-5">
                <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-bold text-[#0a192f]">Assigned Cohorts</h3>
                      <p className="text-xs text-slate-500">Courses you currently teach</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => selectView('courses')}
                      className="text-xs font-bold text-[#00994d] hover:underline cursor-pointer"
                    >
                      Manage modules
                    </button>
                  </div>

                  <div className="mt-4 grid sm:grid-cols-2 gap-3">
                    {data.cohorts.map((c) => (
                      <div
                        key={c.id}
                        className="rounded-xl border border-slate-200 bg-[#f8fafc] p-4 flex flex-col justify-between"
                      >
                        <div>
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[#00994d]">
                            {c.code}
                          </span>
                          <div className="mt-1 text-sm font-bold text-[#0a192f]">{c.name}</div>
                        </div>
                        <div className="mt-3 pt-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
                          <span>{c._count.students} students</span>
                          <span>{c._count.modules} modules</span>
                        </div>
                      </div>
                    ))}
                    {data.cohorts.length === 0 && (
                      <div className="sm:col-span-2 py-6 text-center text-xs text-slate-500">
                        No cohorts assigned yet. Contact Admin to assign your courses.
                      </div>
                    )}
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-[#0a192f]">Waiting for you</span>
                    <span className="w-7 h-7 rounded-full bg-[#0a192f] text-[#00ff88] text-xs font-bold flex items-center justify-center">
                      {pendingSubmissions.length}
                    </span>
                  </div>
                  <div className="mt-4 space-y-2.5">
                    <button
                      type="button"
                      onClick={() => selectView('grading')}
                      className="w-full flex items-center justify-between rounded-xl border border-slate-200 bg-[#f8fafc] px-3.5 py-3 text-left hover:border-[#0a192f] cursor-pointer"
                    >
                      <div>
                        <div className="text-xs font-bold text-[#0a192f]">
                          {pendingSubmissions.length} assignments to grade
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {approvedSubmissions.length} approved so far
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-400" />
                    </button>

                    <button
                      type="button"
                      onClick={() => selectView('students')}
                      className="w-full flex items-center justify-between rounded-xl border border-slate-200 bg-[#f8fafc] px-3.5 py-3 text-left hover:border-[#0a192f] cursor-pointer"
                    >
                      <div>
                        <div className="text-xs font-bold text-[#0a192f]">
                          {data.engagement.dormant30dPlus} inactive students
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {data.engagement.active7d} active in last 7 days
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-400" />
                    </button>
                  </div>
                </div>
              </div>

              {/* 5-KPI Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                  <div className="text-[11px] text-slate-500">Assigned cohorts</div>
                  <div className="mt-1.5 text-2xl font-bold text-[#0a192f]">
                    {data.cohorts.length}
                  </div>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                  <div className="text-[11px] text-slate-500">Total students</div>
                  <div className="mt-1.5 text-2xl font-bold text-[#0a192f]">
                    {data.students.length}
                  </div>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                  <div className="text-[11px] text-slate-500">Published modules</div>
                  <div className="mt-1.5 text-2xl font-bold text-[#0a192f]">
                    {data.modules.length}
                  </div>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                  <div className="text-[11px] text-slate-500">To grade</div>
                  <div className="mt-1.5 text-2xl font-bold text-[#00994d]">
                    {pendingSubmissions.length}
                  </div>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4 col-span-2 sm:col-span-1">
                  <div className="text-[11px] text-slate-500">Assessments</div>
                  <div className="mt-1.5 text-2xl font-bold text-[#0a192f]">
                    {data.assessments.length}
                  </div>
                </div>
              </div>

              {/* Student Engagement + Grading Queue */}
              <div className="grid lg:grid-cols-2 gap-5">
                <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
                  <h3 className="text-sm font-bold text-[#0a192f]">Student engagement</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {data.engagement.total} students by last sign-in
                  </p>
                  <div className="mt-5 grid grid-cols-3 gap-3 text-center">
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5">
                      <div className="text-[10px] font-bold uppercase text-emerald-800">
                        Active (7d)
                      </div>
                      <div className="mt-1 text-xl font-bold text-emerald-900">
                        {data.engagement.active7d}
                      </div>
                    </div>
                    <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5">
                      <div className="text-[10px] font-bold uppercase text-amber-800">
                        8–30 days
                      </div>
                      <div className="mt-1 text-xl font-bold text-amber-900">
                        {data.engagement.inactive8to30d}
                      </div>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                      <div className="text-[10px] font-bold uppercase text-slate-600">Dormant</div>
                      <div className="mt-1 text-xl font-bold text-slate-800">
                        {data.engagement.dormant30dPlus}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-sm font-bold text-[#0a192f]">Grading queue</h3>
                        <p className="text-xs text-slate-500">Latest student submissions</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => selectView('grading')}
                        className="text-xs font-bold text-[#00994d] hover:underline cursor-pointer"
                      >
                        Grade now
                      </button>
                    </div>
                    <div className="mt-4 divide-y divide-slate-100">
                      {pendingSubmissions.slice(0, 4).map((sub) => (
                        <div key={sub.id} className="py-2.5 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#0a192f] truncate">
                              {sub.assignment.title}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {sub.user.fullName} · {sub.assignment.module.cohort.code}
                            </div>
                          </div>
                          <span className="rounded bg-blue-100 text-blue-800 px-2 py-0.5 text-[10px] font-bold uppercase">
                            Submitted
                          </span>
                        </div>
                      ))}
                      {pendingSubmissions.length === 0 && (
                        <div className="py-6 text-center text-xs text-slate-400">
                          All caught up — no pending submissions.
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* VIEW 2: SCHEDULE */}
          {activeView === 'schedule' && data && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
              <h2 className="text-sm font-bold text-[#0a192f]">Scheduled Live Classes</h2>
              <div className="space-y-3">
                {data.modules
                  .filter((m) => m.scheduledAt || m.zoomJoinUrl)
                  .map((mod) => (
                    <div
                      key={mod.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-slate-200 p-4"
                    >
                      <div>
                        <span className="text-[10px] font-bold uppercase text-[#00994d]">
                          {mod.cohort.code} · Week {mod.weekNumber}
                        </span>
                        <div className="text-sm font-bold text-[#0a192f]">{mod.title}</div>
                        {mod.scheduledAt && (
                          <div className="text-xs text-slate-500">
                            {new Date(mod.scheduledAt).toLocaleString()}
                          </div>
                        )}
                      </div>
                      {mod.zoomJoinUrl && (
                        <a
                          href={mod.zoomJoinUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#0a192f] px-4 py-2 text-xs font-bold text-white hover:bg-[#00994d]"
                        >
                          <Video className="w-3.5 h-3.5 text-[#00ff88]" />
                          Launch Zoom
                        </a>
                      )}
                    </div>
                  ))}
                {data.modules.filter((m) => m.scheduledAt || m.zoomJoinUrl).length === 0 && (
                  <p className="text-xs text-slate-500">No live classes scheduled yet.</p>
                )}
              </div>
            </div>
          )}

          {/* VIEW 3: MY COHORTS & MODULE PUBLISHING */}
          {activeView === 'courses' && data && (
            <div className="space-y-6">
              <form
                onSubmit={handleSaveModule}
                className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4 h-fit"
              >
                <div className="flex items-center gap-2 text-sm font-bold text-[#0a192f]">
                  <PlusCircle className="w-4 h-4 text-[#00994d]" />
                  Publish / Update Weekly Module
                </div>
                {modForm.cohortId && (
                  <div className="rounded-xl border border-slate-200 bg-[#f8fafc] p-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="text-[11px]">
                      <div className="font-bold text-[#0a192f]">Course Outline PDF</div>
                      <div className="text-slate-500">
                        {data.cohorts.find((c) => c.id === modForm.cohortId)?.courseOutlineUrl
                          ? 'Outline uploaded'
                          : 'Not uploaded yet'}
                      </div>
                    </div>
                    <input
                      ref={outlineFileInputRef}
                      type="file"
                      accept="application/pdf,.pdf"
                      className="sr-only"
                      onChange={(e) => {
                        const picked = e.target.files?.[0] ?? null;
                        e.target.value = '';
                        if (picked) void handleUploadCourseOutline(modForm.cohortId, picked);
                      }}
                    />
                    <button
                      type="button"
                      disabled={uploadingOutline}
                      onClick={() => outlineFileInputRef.current?.click()}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#0a192f] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#00994d] cursor-pointer"
                    >
                      <Upload className="w-3 h-3" />
                      {uploadingOutline ? 'Uploading...' : 'Upload Outline PDF'}
                    </button>
                  </div>
                )}
                <div className="grid sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Cohort
                    </label>
                    <select
                      value={modForm.cohortId}
                      onChange={(e) => setModForm({ ...modForm, cohortId: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-[#0a192f]"
                    >
                      {data.cohorts.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Week #
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={52}
                      required
                      value={modForm.weekNumber}
                      onChange={(e) =>
                        setModForm({ ...modForm, weekNumber: Number(e.target.value) })
                      }
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-[#0a192f]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Module Title
                  </label>
                  <input
                    type="text"
                    required
                    value={modForm.title}
                    onChange={(e) => setModForm({ ...modForm, title: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-[#0a192f]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Summary
                  </label>
                  <textarea
                    rows={2}
                    required
                    value={modForm.summary}
                    onChange={(e) => setModForm({ ...modForm, summary: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-[#0a192f]"
                  />
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <input
                    type="url"
                    placeholder="Zoom Join URL"
                    value={modForm.zoomJoinUrl}
                    onChange={(e) => setModForm({ ...modForm, zoomJoinUrl: e.target.value })}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                  <input
                    type="datetime-local"
                    value={modForm.scheduledAt}
                    onChange={(e) => setModForm({ ...modForm, scheduledAt: e.target.value })}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
                <div className="rounded-xl border border-slate-200 bg-[#f8fafc] p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-[#0a192f]">
                      Class Replay Video (48h Auto-Delete)
                    </span>
                    <input
                      ref={videoFileInputRef}
                      type="file"
                      accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov,.m4v"
                      className="sr-only"
                      onChange={(e) => {
                        const picked = e.target.files?.[0] ?? null;
                        e.target.value = '';
                        if (picked) void handleUploadClassVideo(picked);
                      }}
                    />
                    <button
                      type="button"
                      disabled={uploadingVideo}
                      onClick={() => videoFileInputRef.current?.click()}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#0a192f] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#00994d] cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5 text-[#00ff88]" />
                      {uploadingVideo ? 'Uploading...' : 'Upload Video'}
                    </button>
                  </div>
                  <input
                    type="text"
                    placeholder="Uploaded video path or external URL"
                    value={modForm.replayVideoUrl}
                    onChange={(e) => setModForm({ ...modForm, replayVideoUrl: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                </div>
                <div className="rounded-xl border border-slate-200 bg-[#f8fafc] p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-[#0a192f]">Class Slides PDF</span>
                    <input
                      ref={slideFileInputRef}
                      type="file"
                      accept="application/pdf,.pdf,.ppt,.pptx"
                      className="sr-only"
                      onChange={(e) => {
                        const picked = e.target.files?.[0] ?? null;
                        e.target.value = '';
                        if (picked) void handleUploadSlidePdf(picked);
                      }}
                    />
                    <button
                      type="button"
                      disabled={uploadingSlide}
                      onClick={() => slideFileInputRef.current?.click()}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#00994d] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#007d3f] cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      {uploadingSlide ? 'Uploading...' : 'Choose & Upload PDF'}
                    </button>
                  </div>
                  <input
                    type="text"
                    placeholder="Uploaded PDF path or external link"
                    value={modForm.slideResourceUrl}
                    onChange={(e) => setModForm({ ...modForm, slideResourceUrl: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                </div>
                <button
                  type="submit"
                  disabled={savingMod || data.cohorts.length === 0}
                  className="w-full rounded-xl bg-[#0a192f] py-2.5 text-xs font-bold text-white hover:bg-[#00994d] disabled:opacity-60 cursor-pointer"
                >
                  {savingMod ? 'Saving...' : 'Save & Publish Module'}
                </button>
              </form>

              <div className="space-y-6">
                <form
                  onSubmit={handleCreateAssignment}
                  className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3.5"
                >
                  <div className="text-sm font-bold text-[#0a192f]">
                    Add Assignment / Mini-Project / Final Project
                  </div>
                  <select
                    value={asgForm.type}
                    onChange={(e) =>
                      setAsgForm({
                        ...asgForm,
                        type: e.target.value as 'ASSIGNMENT' | 'MINI_PROJECT' | 'FINAL_PROJECT',
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-[#0a192f]"
                  >
                    <option value="ASSIGNMENT">Weekly Assignment</option>
                    <option value="MINI_PROJECT">Mini-Project (In-Between Milestone)</option>
                    <option value="FINAL_PROJECT">Final Project (Overall Capstone)</option>
                  </select>
                  <select
                    required
                    value={asgForm.moduleId}
                    onChange={(e) => setAsgForm({ ...asgForm, moduleId: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  >
                    <option value="">-- Select Module --</option>
                    {data.modules.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.cohort.code} · Week {m.weekNumber}: {m.title}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    required
                    placeholder="Assignment title"
                    value={asgForm.title}
                    onChange={(e) => setAsgForm({ ...asgForm, title: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                  <textarea
                    rows={2}
                    required
                    placeholder="Instructions for students..."
                    value={asgForm.instructions}
                    onChange={(e) => setAsgForm({ ...asgForm, instructions: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      type="datetime-local"
                      required
                      value={asgForm.deadline}
                      onChange={(e) => setAsgForm({ ...asgForm, deadline: e.target.value })}
                      className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                    />
                    <input
                      type="number"
                      min={1}
                      value={asgForm.maxScore}
                      onChange={(e) => setAsgForm({ ...asgForm, maxScore: e.target.value })}
                      placeholder="Max Score"
                      className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={savingAsg || data.modules.length === 0}
                    className="w-full rounded-xl bg-[#00994d] py-2.5 text-xs font-bold text-white hover:bg-[#007d3f] disabled:opacity-60 cursor-pointer"
                  >
                    {savingAsg ? 'Publishing...' : 'Publish Assignment'}
                  </button>
                </form>

                <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3">
                  <h3 className="text-sm font-bold text-[#0a192f]">
                    Published Modules ({data.modules.length})
                  </h3>
                <div className="space-y-2.5 max-h-[520px] overflow-y-auto">
                  {data.modules.map((m) => (
                    <div key={m.id} className="rounded-xl border border-slate-200 p-3.5 text-xs space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-[#00994d]">
                          {m.cohort.code} · Week {m.weekNumber}
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-slate-500">{m._count.assignments} tasks</span>
                          <button
                            type="button"
                            onClick={async () => {
                              setError('');
                              try {
                                await apiRequest(`/tutor/modules/${m.id}/status`, {
                                  method: 'PATCH',
                                  body: JSON.stringify({ isLocked: !m.isLocked }),
                                });
                                setBanner(
                                  `Week ${m.weekNumber} ${m.isLocked ? 'unlocked' : 'locked'} for ${m.cohort.code}.`
                                );
                                await loadData();
                              } catch (err) {
                                setError(
                                  err instanceof ApiError
                                    ? err.message
                                    : 'Unable to update week lock.'
                                );
                              }
                            }}
                            className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-bold border cursor-pointer ${
                              m.isLocked
                                ? 'border-amber-300 bg-amber-50 text-amber-900'
                                : 'border-slate-300 bg-white text-slate-700 hover:border-[#0a192f]'
                            }`}
                          >
                            {m.isLocked ? (
                              <>
                                <Unlock className="w-3 h-3" /> Unlock
                              </>
                            ) : (
                              <>
                                <Lock className="w-3 h-3" /> Lock
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              setError('');
                              try {
                                await apiRequest(`/tutor/modules/${m.id}/status`, {
                                  method: 'PATCH',
                                  body: JSON.stringify({ isCompleted: !m.isCompleted }),
                                });
                                setBanner(
                                  `Week ${m.weekNumber} marked ${m.isCompleted ? 'In Progress' : 'Completed'} for ${m.cohort.code}.`
                                );
                                await loadData();
                              } catch (err) {
                                setError(
                                  err instanceof ApiError
                                    ? err.message
                                    : 'Unable to update week completion.'
                                );
                              }
                            }}
                            className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-bold cursor-pointer ${
                              m.isCompleted
                                ? 'bg-emerald-600 text-white'
                                : 'border border-emerald-300 bg-emerald-50 text-emerald-900'
                            }`}
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            {m.isCompleted ? 'Completed' : 'Mark Done'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setTopicStudio({
                                cohortCode: m.cohort.code,
                                moduleId: m.id,
                                weekNumber: m.weekNumber,
                                moduleTitle: m.title,
                                existingTopic: null,
                                nextOrderIndex: (m.topics?.length ?? 0) + 1,
                              })
                            }
                            className="rounded bg-[#00994d] px-2.5 py-0.5 text-[10px] font-bold text-white hover:bg-[#007d3f] cursor-pointer"
                          >
                            + Add Topic
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setModForm({
                                cohortId: m.cohortId,
                                weekNumber: m.weekNumber,
                                title: m.title,
                                summary: m.summary,
                                zoomJoinUrl: m.zoomJoinUrl || '',
                                scheduledAt: m.scheduledAt
                                  ? new Date(m.scheduledAt).toISOString().slice(0, 16)
                                  : '',
                                replayVideoUrl: m.replayVideoUrl || '',
                                slideResourceUrl: m.slideResourceUrl || '',
                              });
                              setBanner(`Loaded Week ${m.weekNumber} ("${m.title}") for editing.`);
                              window.scrollTo({ top: 0, behavior: 'smooth' });
                            }}
                            className="rounded border border-[#0a192f] px-2 py-0.5 text-[10px] font-bold text-[#0a192f] hover:bg-[#0a192f] hover:text-white cursor-pointer"
                          >
                            Edit Week
                          </button>
                        </div>
                      </div>
                      <div className="font-bold text-[#0a192f]">{m.title}</div>
                      <div className="text-slate-500 line-clamp-2">{m.summary}</div>

                      {/* Topics under this Week */}
                      <div className="pl-3 border-l-2 border-[#0a192f]/20 space-y-1.5 pt-1">
                        {m.topics && m.topics.length > 0 ? (
                          m.topics.map((topic) => {
                            const imgCount = Array.isArray(topic.slideImagesJson)
                              ? topic.slideImagesJson.length
                              : 0;
                            return (
                              <div
                                key={topic.id}
                                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-[#f8fafc] px-3 py-2 text-[11px]"
                              >
                                <div className="min-w-0">
                                  <span className="font-bold text-[#00994d] mr-1.5">
                                    Topic {topic.orderIndex}:
                                  </span>
                                  <span className="font-semibold text-[#0a192f]">{topic.title}</span>
                                  {(() => {
                                    const totalSec = Math.max(1, topic.totalSections ?? 1);
                                    const doneSec = topic.isCompleted
                                      ? totalSec
                                      : Math.max(0, Math.min(totalSec, topic.completedSections ?? 0));
                                    const pct = Math.round((doneSec / totalSec) * 100);
                                    return (
                                      <span
                                        className={`ml-2 inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-bold ${
                                          topic.isCompleted || pct >= 100
                                            ? 'bg-emerald-100 text-emerald-800'
                                            : 'bg-[#0a192f]/10 text-[#0a192f]'
                                        }`}
                                      >
                                        {doneSec}/{totalSec} sections · {pct}%
                                      </span>
                                    );
                                  })()}
                                  <div className="mt-0.5 flex flex-wrap gap-2 text-[10px] text-slate-500">
                                    {topic.slideResourceUrl && (
                                      <span className="text-[#00994d] font-semibold">PDF Slide</span>
                                    )}
                                    {imgCount > 0 && (
                                      <span className="text-[#0a192f] font-semibold">
                                        {imgCount} Slide {imgCount === 1 ? 'Image' : 'Images'}
                                      </span>
                                    )}
                                    {topic.videoUrl && <span>Video</span>}
                                  </div>
                                </div>
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {(() => {
                                    const totalSec = Math.max(1, topic.totalSections ?? 1);
                                    const doneSec = topic.isCompleted
                                      ? totalSec
                                      : Math.max(0, Math.min(totalSec, topic.completedSections ?? 0));
                                    const saveSections = async (
                                      nextTotal: number,
                                      nextDone: number
                                    ) => {
                                      setError('');
                                      try {
                                        await apiRequest(`/tutor/topics/${topic.id}/status`, {
                                          method: 'PATCH',
                                          body: JSON.stringify({
                                            totalSections: nextTotal,
                                            completedSections: nextDone,
                                          }),
                                        });
                                        const nextPct = Math.round((nextDone / nextTotal) * 100);
                                        setBanner(
                                          `Topic "${topic.title}": ${nextDone}/${nextTotal} sections covered (${nextPct}%).`
                                        );
                                        await loadData();
                                      } catch (err) {
                                        setError(
                                          err instanceof ApiError
                                            ? err.message
                                            : 'Unable to update topic sections.'
                                        );
                                      }
                                    };
                                    return (
                                      <div
                                        className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-1.5 py-0.5 text-[10px]"
                                        title="Set sections covered / total sections"
                                      >
                                        <button
                                          type="button"
                                          disabled={doneSec <= 0}
                                          onClick={() =>
                                            void saveSections(totalSec, Math.max(0, doneSec - 1))
                                          }
                                          className="px-1 font-bold text-[#0a192f] hover:bg-slate-200 rounded disabled:opacity-40 cursor-pointer"
                                        >
                                          −
                                        </button>
                                        <span className="font-bold text-[#0a192f]">{doneSec}</span>
                                        <span className="text-slate-400">/</span>
                                        <select
                                          aria-label="Total sections"
                                          value={totalSec}
                                          onChange={(e) => {
                                            const nt = Math.max(1, Number(e.target.value) || 1);
                                            void saveSections(nt, Math.min(doneSec, nt));
                                          }}
                                          className="bg-transparent font-bold text-[#0a192f] focus:outline-none cursor-pointer"
                                        >
                                          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 15, 20].map((n) => (
                                            <option key={n} value={n}>
                                              {n}
                                            </option>
                                          ))}
                                        </select>
                                        <button
                                          type="button"
                                          disabled={doneSec >= totalSec}
                                          onClick={() =>
                                            void saveSections(
                                              totalSec,
                                              Math.min(totalSec, doneSec + 1)
                                            )
                                          }
                                          className="px-1 font-bold text-[#0a192f] hover:bg-slate-200 rounded disabled:opacity-40 cursor-pointer"
                                        >
                                          +
                                        </button>
                                      </div>
                                    );
                                  })()}
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      setError('');
                                      try {
                                        await apiRequest(`/tutor/topics/${topic.id}/status`, {
                                          method: 'PATCH',
                                          body: JSON.stringify({ isLocked: !topic.isLocked }),
                                        });
                                        setBanner(
                                          `Topic "${topic.title}" ${topic.isLocked ? 'unlocked' : 'locked'} for ${m.cohort.code}.`
                                        );
                                        await loadData();
                                      } catch (err) {
                                        setError(
                                          err instanceof ApiError
                                            ? err.message
                                            : 'Unable to update topic lock.'
                                        );
                                      }
                                    }}
                                    className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-bold border cursor-pointer ${
                                      topic.isLocked
                                        ? 'border-amber-300 bg-amber-50 text-amber-900'
                                        : 'border-slate-300 bg-white text-slate-700 hover:border-[#0a192f]'
                                    }`}
                                  >
                                    {topic.isLocked ? (
                                      <>
                                        <Unlock className="w-3 h-3" /> Unlock
                                      </>
                                    ) : (
                                      <>
                                        <Lock className="w-3 h-3" /> Lock
                                      </>
                                    )}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      setError('');
                                      try {
                                        await apiRequest(`/tutor/topics/${topic.id}/status`, {
                                          method: 'PATCH',
                                          body: JSON.stringify({
                                            isCompleted: !topic.isCompleted,
                                          }),
                                        });
                                        setBanner(
                                          `Topic "${topic.title}" marked ${topic.isCompleted ? 'In Progress' : 'Completed'} for ${m.cohort.code}.`
                                        );
                                        await loadData();
                                      } catch (err) {
                                        setError(
                                          err instanceof ApiError
                                            ? err.message
                                            : 'Unable to update topic completion.'
                                        );
                                      }
                                    }}
                                    className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-bold cursor-pointer ${
                                      topic.isCompleted
                                        ? 'bg-emerald-600 text-white'
                                        : 'border border-emerald-300 bg-emerald-50 text-emerald-900'
                                    }`}
                                  >
                                    <CheckCircle2 className="w-3 h-3" />
                                    {topic.isCompleted ? 'Done' : 'Mark Done'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setQuizForm((prev) => ({
                                        ...prev,
                                        cohortId: m.cohortId,
                                        moduleId: m.id,
                                        topicId: topic.id,
                                        kind: 'QUIZ',
                                        title: `Week ${m.weekNumber} · Topic ${topic.orderIndex} Quiz — ${topic.title}`,
                                      }));
                                      selectView('assessments');
                                    }}
                                    className="rounded bg-emerald-50 border border-emerald-300 px-2 py-0.5 text-[10px] font-bold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                                  >
                                    + Quiz
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setQuizForm((prev) => ({
                                        ...prev,
                                        cohortId: m.cohortId,
                                        moduleId: m.id,
                                        topicId: topic.id,
                                        kind: 'TEST',
                                        title: `Week ${m.weekNumber} · Topic ${topic.orderIndex} Test — ${topic.title}`,
                                      }));
                                      selectView('assessments');
                                    }}
                                    className="rounded bg-[#0a192f] px-2 py-0.5 text-[10px] font-bold text-[#00ff88] hover:bg-[#1e3a5f] cursor-pointer"
                                  >
                                    + Test
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setTopicStudio({
                                        cohortCode: m.cohort.code,
                                        moduleId: m.id,
                                        weekNumber: m.weekNumber,
                                        moduleTitle: m.title,
                                        existingTopic: topic,
                                        nextOrderIndex: topic.orderIndex,
                                      })
                                    }
                                    className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[10px] font-bold text-[#0a192f] hover:border-[#0a192f] cursor-pointer"
                                  >
                                    Edit &amp; Preview
                                  </button>
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      if (!window.confirm(`Delete Topic "${topic.title}"?`)) return;
                                      try {
                                        await apiRequest(`/tutor/topics/${topic.id}`, {
                                          method: 'DELETE',
                                        });
                                        setBanner(`Topic "${topic.title}" deleted.`);
                                        await loadData();
                                      } catch (err) {
                                        setError(
                                          err instanceof ApiError
                                            ? err.message
                                            : 'Unable to delete topic.'
                                        );
                                      }
                                    }}
                                    className="text-[10px] font-bold text-red-600 hover:underline cursor-pointer"
                                  >
                                    Remove
                                  </button>
                                </div>
                              </div>
                            );
                          })
                        ) : (
                          <div className="text-[11px] text-slate-400 italic">
                            No topics added yet — click &ldquo;+ Add Topic&rdquo; to upload topic slides &amp; images.
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                  {data.modules.length === 0 && (
                    <p className="text-xs text-slate-400">No modules published yet.</p>
                  )}
                </div>
                </div>
              </div>
            </div>
          )}

          {/* VIEW 4: STUDENTS */}
          {activeView === 'students' && data && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 overflow-x-auto">
              <h2 className="text-sm font-bold text-[#0a192f] mb-4">
                Students in Your Cohorts ({data.students.length})
              </h2>
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 uppercase">
                    <th className="py-2.5 pr-4">Student</th>
                    <th className="py-2.5 pr-4">Cohort</th>
                    <th className="py-2.5 pr-4">Start Date</th>
                    <th className="py-2.5 pr-4">Status</th>
                    <th className="py-2.5 pr-4">Last Sign-In</th>
                    <th className="py-2.5 text-right">Controls</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.students.map((s) => (
                    <tr key={s.id}>
                      <td className="py-3 pr-4">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-[#0a192f]">{s.fullName}</span>
                          {s.assignedAdvisorId === user?.id && (
                            <span className="rounded bg-[#00994d]/10 text-[#00994d] px-1.5 py-0.5 text-[10px] font-bold">
                              1-on-1 Advisee
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500">{s.email}</div>
                      </td>
                      <td className="py-3 pr-4 text-slate-700">{s.cohort?.name || '—'}</td>
                      <td className="py-3 pr-4 text-slate-700 whitespace-nowrap">
                        {s.courseStartDate
                          ? new Date(s.courseStartDate).toLocaleDateString('en-NG', {
                              month: 'short',
                              day: 'numeric',
                              year: 'numeric',
                            })
                          : 'Not set'}
                      </td>
                      <td className="py-3 pr-4">
                        <span className="rounded bg-emerald-100 text-emerald-800 px-2 py-0.5 text-[10px] font-bold uppercase">
                          {s.enrollmentStatus}
                        </span>
                      </td>
                      <td className="py-3 pr-4 text-slate-500">
                        {s.lastLoginAt ? new Date(s.lastLoginAt).toLocaleDateString() : 'Never'}
                      </td>
                      <td className="py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() =>
                            setProgressionStudent({ id: s.id, fullName: s.fullName })
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-[#0a192f] bg-white px-2.5 py-1 text-[11px] font-bold text-[#0a192f] hover:bg-[#0a192f] hover:text-white cursor-pointer"
                        >
                          <Lock className="w-3 h-3" />
                          Progress &amp; Locks
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* VIEW 5: GRADING QUEUE */}
          {activeView === 'grading' && data && (
            <div className="space-y-4">
              {data.submissions.map((sub) => {
                const draft = reviewDrafts[sub.id] || { score: '', feedback: '' };
                return (
                  <div key={sub.id} className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-bold uppercase text-[#00994d]">
                          {sub.assignment.module.cohort.code} · Week {sub.assignment.module.weekNumber}
                        </span>
                        <h3 className="text-sm font-bold text-[#0a192f]">{sub.assignment.title}</h3>
                        <div className="text-xs text-slate-500">
                          {sub.user.fullName} ({sub.user.email})
                        </div>
                      </div>
                      <span className="rounded px-2.5 py-1 text-[10px] font-bold uppercase bg-slate-100 text-[#0a192f] w-fit">
                        {sub.status.replace('_', ' ')}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-3 text-xs">
                      {sub.repoUrl && (
                        <a
                          href={sub.repoUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-[#00994d] hover:underline"
                        >
                          GitHub Repo <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                      {sub.liveUrl && (
                        <a
                          href={sub.liveUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-[#00994d] hover:underline"
                        >
                          Live URL <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                      {sub.documentUrl && (
                        <a
                          href={sub.documentUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-[#00994d] hover:underline"
                        >
                          Document <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                      {sub.screenshotUrl && (
                        <a
                          href={sub.screenshotUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-[#0a192f] hover:underline"
                        >
                          View Screenshot <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>

                    {sub.screenshotUrl && (
                      <a
                        href={sub.screenshotUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block w-fit rounded-xl border border-slate-200 overflow-hidden bg-[#f8fafc] hover:border-[#0a192f]"
                      >
                        <img
                          src={sub.screenshotUrl}
                          alt="Student submission screenshot"
                          className="max-h-48 w-auto object-contain"
                        />
                      </a>
                    )}

                    <div className="grid sm:grid-cols-[120px_1fr_auto] gap-3 items-end pt-2 border-t border-slate-100">
                      <div>
                        <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                          Score (/{sub.assignment.maxScore})
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={sub.assignment.maxScore}
                          value={draft.score}
                          onChange={(e) =>
                            setReviewDrafts((prev) => ({
                              ...prev,
                              [sub.id]: { ...draft, score: e.target.value },
                            }))
                          }
                          className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                          Feedback
                        </label>
                        <input
                          type="text"
                          value={draft.feedback}
                          onChange={(e) =>
                            setReviewDrafts((prev) => ({
                              ...prev,
                              [sub.id]: { ...draft, feedback: e.target.value },
                            }))
                          }
                          placeholder="Write concise review notes..."
                          className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                        />
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={reviewingId === sub.id}
                          onClick={() => handleReviewSubmission(sub.id, 'APPROVED')}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#00994d] px-3 py-2 text-xs font-bold text-white hover:bg-[#007d3f] cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Approve
                        </button>
                        <button
                          type="button"
                          disabled={reviewingId === sub.id}
                          onClick={() => handleReviewSubmission(sub.id, 'REVISION_REQUIRED')}
                          className="rounded-lg border border-amber-400 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900 hover:bg-amber-100 cursor-pointer"
                        >
                          Revision
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
              {data.submissions.length === 0 && (
                <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
                  No submissions yet.
                </div>
              )}
            </div>
          )}

          {/* VIEW 6: ASSESSMENTS & POST-CLASS QUIZ BUILDER */}
          {activeView === 'assessments' && data && (
            <div className="grid lg:grid-cols-2 gap-6">
              <div className="space-y-5">
                <form
                  onSubmit={handleCreateQuiz}
                  className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3.5"
                >
                  <h3 className="text-sm font-bold text-[#0a192f]">Create Topic Quiz or Test</h3>
                  <div className="grid grid-cols-2 gap-2.5">
                    <select
                      value={quizForm.kind}
                      onChange={(e) =>
                        setQuizForm({ ...quizForm, kind: e.target.value as 'QUIZ' | 'TEST' })
                      }
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-[#0a192f]"
                    >
                      <option value="QUIZ">Topic Quiz</option>
                      <option value="TEST">Topic Test</option>
                    </select>
                    <select
                      value={quizForm.topicId}
                      onChange={(e) => {
                        const pickedTopicId = e.target.value;
                        const parentMod = data.modules.find((m) =>
                          m.topics?.some((t) => t.id === pickedTopicId)
                        );
                        setQuizForm({
                          ...quizForm,
                          topicId: pickedTopicId,
                          moduleId: parentMod?.id || quizForm.moduleId,
                          cohortId: parentMod?.cohortId || quizForm.cohortId,
                        });
                      }}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                    >
                      <option value="">-- Whole Week / General --</option>
                      {data.modules.flatMap((m) =>
                        (m.topics || []).map((t) => (
                          <option key={t.id} value={t.id}>
                            Week {m.weekNumber} · Topic {t.orderIndex}: {t.title}
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                  <select
                    value={quizForm.cohortId}
                    onChange={(e) => setQuizForm({ ...quizForm, cohortId: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  >
                    {data.cohorts.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    required
                    placeholder="Quiz title (e.g. Week 1 Post-Class Quiz)"
                    value={quizForm.title}
                    onChange={(e) => setQuizForm({ ...quizForm, title: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                  <textarea
                    rows={2}
                    required
                    placeholder="Quiz instructions..."
                    value={quizForm.description}
                    onChange={(e) => setQuizForm({ ...quizForm, description: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      type="number"
                      min={2}
                      value={quizForm.durationMinutes}
                      onChange={(e) =>
                        setQuizForm({ ...quizForm, durationMinutes: e.target.value })
                      }
                      placeholder="Duration (min)"
                      className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                    />
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={quizForm.passingScorePercent}
                      onChange={(e) =>
                        setQuizForm({ ...quizForm, passingScorePercent: e.target.value })
                      }
                      placeholder="Pass Mark (%)"
                      className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                    />
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-[#f8fafc] p-3 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-[#0a192f]">
                        Upload Questions via Excel / CSV (Optional)
                      </span>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={downloadQuizExcelTemplate}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-bold text-[#0a192f] cursor-pointer"
                        >
                          <Download className="w-3 h-3" />
                          Template (.xlsx)
                        </button>
                        <button
                          type="button"
                          onClick={() => quizExcelInputRef.current?.click()}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#00994d] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#007d3f] cursor-pointer"
                        >
                          <Upload className="w-3 h-3" />
                          Upload Excel / CSV
                        </button>
                      </div>
                    </div>
                    <input
                      ref={quizExcelInputRef}
                      type="file"
                      accept=".xlsx,.xls,.csv"
                      className="sr-only"
                      onChange={(e) => {
                        const picked = e.target.files?.[0] ?? null;
                        e.target.value = '';
                        if (picked) void handleTutorExcelFile(picked);
                      }}
                    />
                    {stagedExcelQuestions.length > 0 && (
                      <div className="rounded bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-[11px] font-bold text-emerald-900">
                        {stagedExcelQuestions.length} question(s) attached — will publish with this quiz.
                      </div>
                    )}
                  </div>
                  <button
                    type="submit"
                    disabled={savingQuiz || data.cohorts.length === 0}
                    className="w-full rounded-xl bg-[#0a192f] py-2.5 text-xs font-bold text-white hover:bg-[#00994d] cursor-pointer"
                  >
                    {savingQuiz
                      ? 'Creating...'
                      : stagedExcelQuestions.length > 0
                        ? `Create & Publish Quiz (${stagedExcelQuestions.length} Qs)`
                        : 'Create & Publish Quiz'}
                  </button>
                </form>

                <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-[#0a192f]">Manage &amp; Preview Questions</h3>
                    {selectedQuizId && (
                      <button
                        type="button"
                        onClick={() => setShowQuizPreview(true)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#0a192f] px-2.5 py-1 text-[11px] font-bold text-[#0a192f] hover:bg-[#0a192f] hover:text-white cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Preview ({quizQuestions.length})
                      </button>
                    )}
                  </div>
                  <select
                    required
                    value={selectedQuizId}
                    onChange={(e) => void loadTutorQuizQuestions(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold"
                  >
                    <option value="">-- Select Quiz --</option>
                    {data.assessments.map((ex) => (
                      <option key={ex.id} value={ex.id}>
                        {ex.cohort.code} · {ex.title} ({ex._count.questions} Qs)
                      </option>
                    ))}
                  </select>
                  {selectedQuizId && (
                    <>
                      <div className="rounded-xl border border-slate-200 bg-[#f8fafc] p-3 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] font-bold text-[#0a192f]">
                            Bulk Upload via Excel / CSV
                          </span>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={downloadQuizExcelTemplate}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-bold text-[#0a192f] cursor-pointer"
                            >
                              <Download className="w-3 h-3" />
                              Template (.xlsx)
                            </button>
                            <label className="inline-flex items-center gap-1 rounded-lg bg-[#0a192f] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#00994d] cursor-pointer">
                              <Upload className="w-3 h-3" />
                              Upload
                              <input
                                type="file"
                                accept=".xlsx,.xls,.csv"
                                className="hidden"
                                onChange={(e) => {
                                  void handleTutorExcelFile(e.target.files?.[0]);
                                  e.target.value = '';
                                }}
                              />
                            </label>
                          </div>
                        </div>
                        {stagedExcelQuestions.length > 0 && (
                          <div className="flex items-center justify-between rounded bg-emerald-50 border border-emerald-200 px-3 py-2 text-[11px]">
                            <span className="font-bold text-emerald-900">
                              {stagedExcelQuestions.length} question(s) ready
                            </span>
                            <button
                              type="button"
                              disabled={importingExcel}
                              onClick={handleImportTutorExcel}
                              className="rounded bg-[#00994d] px-2.5 py-1 font-bold text-white cursor-pointer"
                            >
                              {importingExcel ? 'Importing...' : 'Import Now'}
                            </button>
                          </div>
                        )}
                      </div>

                      <form onSubmit={handleAddQuizQuestion} className="space-y-2.5">
                        <textarea
                          rows={2}
                          required
                          placeholder="Question text..."
                          value={qForm.questionText}
                          onChange={(e) => setQForm({ ...qForm, questionText: e.target.value })}
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                        />
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="text"
                            required
                            placeholder="Option A"
                            value={qForm.optionA}
                            onChange={(e) => setQForm({ ...qForm, optionA: e.target.value })}
                            className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                          />
                          <input
                            type="text"
                            required
                            placeholder="Option B"
                            value={qForm.optionB}
                            onChange={(e) => setQForm({ ...qForm, optionB: e.target.value })}
                            className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                          />
                          <input
                            type="text"
                            placeholder="Option C"
                            value={qForm.optionC}
                            onChange={(e) => setQForm({ ...qForm, optionC: e.target.value })}
                            className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                          />
                          <input
                            type="text"
                            placeholder="Option D"
                            value={qForm.optionD}
                            onChange={(e) => setQForm({ ...qForm, optionD: e.target.value })}
                            className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                          />
                        </div>
                        <select
                          value={qForm.correctOptionIndex}
                          onChange={(e) =>
                            setQForm({ ...qForm, correctOptionIndex: e.target.value })
                          }
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                        >
                          <option value="0">Correct: Option A</option>
                          <option value="1">Correct: Option B</option>
                          <option value="2">Correct: Option C</option>
                          <option value="3">Correct: Option D</option>
                        </select>
                        <button
                          type="submit"
                          className="w-full rounded-xl bg-[#00994d] py-2.5 text-xs font-bold text-white hover:bg-[#007d3f] cursor-pointer"
                        >
                          Add Question
                        </button>
                      </form>

                      {quizQuestions.length > 0 && (
                        <div className="pt-3 border-t border-slate-200 space-y-2 max-h-72 overflow-y-auto">
                          {quizQuestions.map((q, idx) => (
                            <div
                              key={q.id}
                              className="rounded-lg border border-slate-200 bg-[#f8fafc] p-3 text-xs space-y-1.5"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <span className="font-bold text-[#0a192f]">
                                  Q{idx + 1}. {q.questionText}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteTutorQuestion(q.id)}
                                  className="text-[10px] font-bold text-red-600 hover:underline cursor-pointer"
                                >
                                  Remove
                                </button>
                              </div>
                              <div className="grid grid-cols-2 gap-1">
                                {q.optionsJson.map((opt, oIdx) => (
                                  <div
                                    key={oIdx}
                                    className={`rounded px-2 py-1 text-[10px] border ${
                                      oIdx === q.correctOptionIndex
                                        ? 'border-emerald-400 bg-emerald-50 text-emerald-950 font-semibold'
                                        : 'border-slate-200 bg-white text-slate-600'
                                    }`}
                                  >
                                    {['A', 'B', 'C', 'D'][oIdx]}. {opt}
                                  </div>
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>

              <div className="space-y-3">
                {data.assessments.map((ex) => (
                  <div key={ex.id} className="rounded-2xl border border-slate-200 bg-white p-5">
                    <div className="text-[10px] font-bold uppercase text-[#00994d]">
                      {ex.cohort.code} · {ex.durationMinutes} min · Pass {ex.passingScorePercent}%
                    </div>
                    <div className="mt-1 text-base font-bold text-[#0a192f]">{ex.title}</div>
                    <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
                      <span>
                        {ex._count.questions} questions · {ex._count.attempts} attempts
                      </span>
                      <button
                        type="button"
                        onClick={() => void loadTutorQuizQuestions(ex.id)}
                        className="font-bold text-[#00994d] hover:underline cursor-pointer"
                      >
                        Manage / Preview
                      </button>
                    </div>
                  </div>
                ))}
                {data.assessments.length === 0 && (
                  <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
                    No quizzes created yet.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* VIEW 7: NOTICEBOARD */}
          {activeView === 'noticeboard' && data && (
            <div className="grid lg:grid-cols-2 gap-6">
              <form
                onSubmit={handlePostAnnouncement}
                className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4 h-fit"
              >
                <h3 className="text-sm font-bold text-[#0a192f]">Post Cohort Announcement</h3>
                <select
                  value={annForm.cohortId}
                  onChange={(e) => setAnnForm({ ...annForm, cohortId: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                >
                  {data.cohorts.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  required
                  placeholder="Announcement title"
                  value={annForm.title}
                  onChange={(e) => setAnnForm({ ...annForm, title: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
                <textarea
                  rows={3}
                  required
                  placeholder="Write announcement for students..."
                  value={annForm.body}
                  onChange={(e) => setAnnForm({ ...annForm, body: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  disabled={savingAnn || data.cohorts.length === 0}
                  className="w-full rounded-xl bg-[#0a192f] py-2.5 text-xs font-bold text-white hover:bg-[#00994d] cursor-pointer"
                >
                  {savingAnn ? 'Posting...' : 'Publish Announcement'}
                </button>
              </form>

              <div className="space-y-3">
                {data.announcements.map((a) => (
                  <div key={a.id} className="rounded-2xl border border-slate-200 bg-white p-5">
                    <div className="text-[10px] font-bold uppercase text-[#00994d]">
                      {a.cohort.code} · {new Date(a.createdAt).toLocaleDateString()}
                    </div>
                    <div className="mt-1 text-sm font-bold text-[#0a192f]">{a.title}</div>
                    <p className="mt-1 text-xs text-slate-600 whitespace-pre-line">{a.body}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* VIEW 8: ACCOUNT */}
          {activeView === 'account' && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 max-w-xl divide-y divide-slate-100 text-xs">
              <div className="py-3 flex justify-between">
                <span className="text-slate-500">Full Name</span>
                <span className="font-bold text-[#0a192f]">{user?.fullName}</span>
              </div>
              <div className="py-3 flex justify-between">
                <span className="text-slate-500">Email</span>
                <span className="font-bold text-[#0a192f]">{user?.email}</span>
              </div>
              <div className="py-3 flex justify-between">
                <span className="text-slate-500">Role</span>
                <span className="font-bold text-[#00994d]">Instructor / Tutor</span>
              </div>
            </div>
          )}
        </main>
      </div>

      {showQuizPreview && selectedQuizId && (
        <QuizPreviewModal
          title={data?.assessments.find((a) => a.id === selectedQuizId)?.title || 'Quiz Preview'}
          durationMinutes={data?.assessments.find((a) => a.id === selectedQuizId)?.durationMinutes}
          passingScorePercent={
            data?.assessments.find((a) => a.id === selectedQuizId)?.passingScorePercent
          }
          questions={quizQuestions}
          onClose={() => setShowQuizPreview(false)}
        />
      )}

      {topicStudio && (
        <TopicStudioModal
          role="tutor"
          cohortCode={topicStudio.cohortCode}
          moduleId={topicStudio.moduleId}
          weekNumber={topicStudio.weekNumber}
          moduleTitle={topicStudio.moduleTitle}
          existingTopic={topicStudio.existingTopic}
          nextOrderIndex={topicStudio.nextOrderIndex}
          onClose={() => setTopicStudio(null)}
          onSaved={async (msg) => {
            setTopicStudio(null);
            setBanner(msg);
            await loadData();
          }}
        />
      )}
      {progressionStudent && (
        <StudentProgressionModal
          role="tutor"
          studentId={progressionStudent.id}
          studentName={progressionStudent.fullName}
          onClose={() => setProgressionStudent(null)}
        />
      )}
    </div>
  );
};
