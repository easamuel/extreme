import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Award,
  Bell,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Clock,
  CreditCard,
  Download,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  LayoutDashboard,
  Lock,
  LogOut,
  Maximize2,
  Megaphone,
  Menu,
  MessageSquare,
  PlayCircle,
  Printer,
  ShieldCheck,
  Upload,
  User,
  Video,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ApiError, apiRequest, formatNgn, uploadSlideImageFile } from '../lib/api';
import { BrandLogo } from '../components/BrandLogo';

interface TopicSlideImage {
  url: string;
  caption?: string;
}

interface ModuleTopicItem {
  id: string;
  moduleId: string;
  orderIndex: number;
  title: string;
  content: string;
  slideResourceUrl: string | null;
  slideImages?: TopicSlideImage[];
  videoUrl: string | null;
  videoExpiresAt?: string | null;
}

interface ModuleItem {
  id: string;
  weekNumber: number;
  title: string;
  summary: string;
  zoomJoinUrl: string | null;
  scheduledAt: string | null;
  replayVideoUrl: string | null;
  replayExpiresAt?: string | null;
  slideResourceUrl: string | null;
  topics?: ModuleTopicItem[];
}

interface AnnouncementItem {
  id: string;
  title: string;
  body: string;
  priority: 'NORMAL' | 'URGENT';
  createdAt: string;
  author: { fullName: string };
}

interface OverviewResponse {
  cohort: {
    id: string;
    name: string;
    code: string;
    track: string;
    startDate: string;
    endDate: string;
    courseOutlineUrl?: string | null;
    slackOrDiscordUrl: string | null;
  };
  progress: {
    overallProgressPercent: number;
    publishedProgressPercent?: number;
    plannedWeeks?: number;
    modulesTotal: number;
    modulesPublished?: number;
    modulesCompleted: number;
    topicsTotal?: number;
    topicsCompleted?: number;
    assessmentsTotal?: number;
    assignmentsTotal: number;
    assignmentsApproved: number;
    averageAssessmentScore: number | null;
    passedAssessmentsCount: number;
  };
  graduationChecklist: {
    tuitionFullySettled?: boolean;
    allRequiredAssignmentsApproved: boolean;
    requiredApprovedCount: number;
    requiredTotalCount: number;
    finalAssessmentPassed: boolean;
    certificateIssued: boolean;
  };
  billing?: {
    netTuitionNgn: number;
    totalPaidNgn: number;
    remainingBalanceNgn: number;
    isFullyPaid: boolean;
  } | null;
  nextLiveClass: {
    moduleId: string;
    weekNumber: number;
    title: string;
    scheduledAt: string | null;
    zoomJoinUrl: string | null;
  } | null;
  modules: ModuleItem[];
  completedModuleIds?: string[];
  completedTopicIds?: string[];
  topicsProgress?: { total: number; completed: number };
  announcements: AnnouncementItem[];
}

interface AssignmentRow {
  id: string;
  type?: 'ASSIGNMENT' | 'MINI_PROJECT' | 'FINAL_PROJECT';
  weekNumber: number;
  moduleTitle: string;
  title: string;
  instructions: string;
  deadline: string;
  maxScore: number;
  isRequired: boolean;
  submission: {
    id: string;
    repoUrl: string | null;
    liveUrl: string | null;
    documentUrl: string | null;
    screenshotUrl?: string | null;
    studentNotes: string | null;
    status: 'SUBMITTED' | 'REVISION_REQUIRED' | 'APPROVED';
    score: number | null;
    adminFeedback: string | null;
    reviewedAt: string | null;
  } | null;
}

interface AssessmentRow {
  id: string;
  moduleId?: string | null;
  topicId?: string | null;
  kind?: 'QUIZ' | 'TEST';
  title: string;
  description: string;
  durationMinutes: number;
  passingScorePercent: number;
  startWindow: string;
  endWindow: string;
  maxTabViolations: number;
  questionCount: number;
  attempt: {
    id: string;
    status: string;
    scorePercent: number | null;
    passed: boolean;
    tabViolationCount: number;
  } | null;
}

interface StudentCertificate {
  id: string;
  serialNumber: string;
  capstoneTitle: string;
  capstoneLiveUrl: string | null;
  issuedAt: string;
  isRevoked: boolean;
  verifyUrl: string;
  qrDataUrl: string;
  user: { fullName: string; track: string };
  cohort: { name: string; code: string; startDate: string; endDate: string };
}

type PanelView =
  | 'dashboard'
  | 'schedule'
  | 'modules'
  | 'assignments'
  | 'exams'
  | 'certificate'
  | 'financial'
  | 'notices'
  | 'account';

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function getInitials(name?: string): string {
  if (!name) return 'ST';
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');
}

function sameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export const StudentDashboardPage: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [activeView, setActiveView] = useState<PanelView>('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [desktopSidebarCollapsed, setDesktopSidebarCollapsed] = useState(false);
  const [syllabusCollapsed, setSyllabusCollapsed] = useState(false);
  const [selectedDayOffset, setSelectedDayOffset] = useState(0);

  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [assignments, setAssignments] = useState<AssignmentRow[]>([]);
  const [assessments, setAssessments] = useState<AssessmentRow[]>([]);
  const [certificate, setCertificate] = useState<StudentCertificate | null>(null);
  const [certMissing, setCertMissing] = useState<string[]>([]);
  const [selectedReplay, setSelectedReplay] = useState<ModuleItem | null>(null);
  const [selectedTopic, setSelectedTopic] = useState<ModuleTopicItem | null>(null);
  const [courseStageMode, setCourseStageMode] = useState<'outline' | 'notes' | 'pdf' | 'video'>('pdf');
  const [completedModuleIds, setCompletedModuleIds] = useState<string[]>([]);
  const [completedTopicIds, setCompletedTopicIds] = useState<string[]>([]);
  const [markingComplete, setMarkingComplete] = useState(false);
  const [completionStatusMsg, setCompletionStatusMsg] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [expandedWeeks, setExpandedWeeks] = useState<Record<string, boolean>>({});
  const pdfContainerRef = useRef<HTMLDivElement | null>(null);
  const [assignmentTypeFilter, setAssignmentTypeFilter] = useState<
    'ALL' | 'ASSIGNMENT' | 'MINI_PROJECT' | 'FINAL_PROJECT'
  >('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Assignment submission state
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [uploadingScreenshotId, setUploadingScreenshotId] = useState<string | null>(null);
  const [formState, setFormState] = useState<
    Record<
      string,
      {
        repoUrl: string;
        liveUrl: string;
        documentUrl: string;
        screenshotUrl: string;
        studentNotes: string;
      }
    >
  >({});
  const [lockNotice, setLockNotice] = useState('');
  const [feedbackBanner, setFeedbackBanner] = useState('');

  const loadAll = useCallback(async (opts?: { silent?: boolean }) => {
    if (!opts?.silent) {
      setLoading(true);
    }
    setError('');
    try {
      const [ov, asg, exm, cert] = await Promise.all([
        apiRequest<OverviewResponse>('/student/overview'),
        apiRequest<{ assignments: AssignmentRow[] }>('/student/assignments'),
        apiRequest<{ assessments: AssessmentRow[] }>('/exams'),
        apiRequest<{
          certificate: StudentCertificate | null;
          eligibleForDownload?: boolean;
          missingRequirements?: string[];
        }>('/certificates/my'),
      ]);
      setOverview(ov);
      setCompletedModuleIds(ov.completedModuleIds || []);
      setCompletedTopicIds(ov.completedTopicIds || []);
      setAssignments(asg.assignments);
      setAssessments(exm.assessments);
      setCertificate(cert.certificate);
      setCertMissing(cert.missingRequirements || []);

      const firstReplay =
        ov.modules.find((m) => (m.topics && m.topics.length > 0) || m.slideResourceUrl || m.replayVideoUrl) ??
        ov.modules[0] ??
        null;
      setSelectedReplay((prev) => {
        if (prev) {
          const freshMatch = ov.modules.find((m) => m.id === prev.id);
          if (freshMatch) return freshMatch;
        }
        return firstReplay;
      });
      const allTopics = ov.modules.flatMap((m) => m.topics || []);
      setSelectedTopic((prev) => {
        if (prev) {
          const freshTopic = allTopics.find((t) => t.id === prev.id);
          if (freshTopic) return freshTopic;
        }
        return firstReplay?.topics?.[0] ?? null;
      });
      if (firstReplay && !opts?.silent) {
        const firstTopic = firstReplay.topics?.[0] ?? null;
        if (firstTopic) {
          setCourseStageMode(
            firstTopic.slideResourceUrl
              ? 'pdf'
              : firstTopic.content || (firstTopic.slideImages && firstTopic.slideImages.length > 0)
                ? 'notes'
                : 'video'
          );
        } else {
          setCourseStageMode(firstReplay.slideResourceUrl ? 'pdf' : 'video');
        }
        setExpandedWeeks((prev) =>
          Object.keys(prev).length > 0 ? prev : { [firstReplay.id]: true }
        );
      }

      const initialForms: Record<
        string,
        {
          repoUrl: string;
          liveUrl: string;
          documentUrl: string;
          screenshotUrl: string;
          studentNotes: string;
        }
      > = {};
      for (const a of asg.assignments) {
        initialForms[a.id] = {
          repoUrl: a.submission?.repoUrl || '',
          liveUrl: a.submission?.liveUrl || '',
          documentUrl: a.submission?.documentUrl || '',
          screenshotUrl: a.submission?.screenshotUrl || '',
          studentNotes: a.submission?.studentNotes || '',
        };
      }
      setFormState(initialForms);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load student portal data.');
    } finally {
      if (!opts?.silent) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleAssignmentSubmit = async (assignmentId: string, e: React.FormEvent) => {
    e.preventDefault();
    const values = formState[assignmentId];
    if (!values) return;
    setSubmittingId(assignmentId);
    setFeedbackBanner('');
    setError('');
    try {
      await apiRequest(`/student/assignments/${assignmentId}/submit`, {
        method: 'POST',
        body: JSON.stringify(values),
      });
      setFeedbackBanner('Assignment submitted successfully. Your mentor will review it shortly.');
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to submit assignment.');
    } finally {
      setSubmittingId(null);
    }
  };

  const handleUploadAssignmentScreenshot = async (assignmentId: string, file?: File | null) => {
    if (!file) return;
    setUploadingScreenshotId(assignmentId);
    setError('');
    try {
      const uploaded = await uploadSlideImageFile('/student/uploads/assignment-screenshot', file);
      setFormState((prev) => {
        const cur = prev[assignmentId] || {
          repoUrl: '',
          liveUrl: '',
          documentUrl: '',
          screenshotUrl: '',
          studentNotes: '',
        };
        return {
          ...prev,
          [assignmentId]: { ...cur, screenshotUrl: uploaded.url },
        };
      });
      setFeedbackBanner(`Screenshot "${uploaded.originalName}" attached. Click Submit Assignment to send it to your tutor.`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to upload screenshot.');
    } finally {
      setUploadingScreenshotId(null);
    }
  };

  const handleToggleModuleComplete = async (moduleId: string) => {
    const isCurrentlyDone = completedModuleIds.includes(moduleId);
    setMarkingComplete(true);
    setCompletionStatusMsg(null);
    setError('');
    try {
      const res = await apiRequest<{
        completed: boolean;
        completedModuleIds: string[];
        lessonProgressPercent: number;
        modulesCompleted: number;
        modulesTotal: number;
        overallProgressPercent: number;
      }>(`/student/modules/${moduleId}/complete`, {
        method: 'POST',
        body: JSON.stringify({ completed: !isCurrentlyDone }),
      });
      setCompletedModuleIds(res.completedModuleIds);
      setOverview((prev) =>
        prev
          ? {
              ...prev,
              completedModuleIds: res.completedModuleIds,
              progress: {
                ...prev.progress,
                modulesCompleted: res.modulesCompleted,
                modulesTotal: res.modulesTotal,
                overallProgressPercent: res.overallProgressPercent,
              },
            }
          : prev
      );
      const msg = res.completed
        ? `Lesson marked complete! Course reading progress: ${res.lessonProgressPercent}%.`
        : 'Lesson marked incomplete.';
      setFeedbackBanner(msg);
      setCompletionStatusMsg({ type: 'success', text: msg });
      await loadAll({ silent: true });
    } catch (err) {
      const errMsg =
        err instanceof ApiError ? err.message : 'Unable to update lesson completion.';
      setError(errMsg);
      setCompletionStatusMsg({ type: 'error', text: errMsg });
    } finally {
      setMarkingComplete(false);
    }
  };

  const handleToggleTopicComplete = async (topicId: string) => {
    const isCurrentlyDone = completedTopicIds.includes(topicId);
    setMarkingComplete(true);
    setCompletionStatusMsg(null);
    setError('');
    try {
      const res = await apiRequest<{
        completed: boolean;
        completedTopicIds: string[];
        completedModuleIds: string[];
        lessonProgressPercent: number;
        modulesCompleted: number;
        modulesTotal: number;
        overallProgressPercent: number;
      }>(`/student/topics/${topicId}/complete`, {
        method: 'POST',
        body: JSON.stringify({ completed: !isCurrentlyDone }),
      });
      setCompletedTopicIds(res.completedTopicIds);
      setCompletedModuleIds(res.completedModuleIds);
      setOverview((prev) =>
        prev
          ? {
              ...prev,
              completedTopicIds: res.completedTopicIds,
              completedModuleIds: res.completedModuleIds,
              progress: {
                ...prev.progress,
                modulesCompleted: res.modulesCompleted,
                modulesTotal: res.modulesTotal,
                overallProgressPercent: res.overallProgressPercent,
              },
            }
          : prev
      );
      const msg = res.completed
        ? `Topic completed! Course progress: ${res.lessonProgressPercent}%.`
        : 'Topic marked incomplete.';
      setFeedbackBanner(msg);
      setCompletionStatusMsg({ type: 'success', text: msg });
      await loadAll({ silent: true });
    } catch (err) {
      const errMsg =
        err instanceof ApiError ? err.message : 'Unable to update topic completion.';
      setError(errMsg);
      setCompletionStatusMsg({ type: 'error', text: errMsg });
    } finally {
      setMarkingComplete(false);
    }
  };

  const handleSignOut = async () => {
    await logout();
    navigate('/login');
  };

  // Derived metrics (100% real data)
  const assignmentStats = useMemo(() => {
    const approved = assignments.filter((a) => a.submission?.status === 'APPROVED').length;
    const submitted = assignments.filter((a) => a.submission?.status === 'SUBMITTED').length;
    const revision = assignments.filter((a) => a.submission?.status === 'REVISION_REQUIRED').length;
    const notSubmitted = assignments.filter((a) => !a.submission).length;
    const graded = assignments.filter(
      (a) => a.submission?.score !== null && a.submission?.score !== undefined
    );
    const avgScore =
      graded.length > 0
        ? Math.round(
            graded.reduce((sum, a) => sum + ((a.submission?.score ?? 0) / a.maxScore) * 100, 0) /
              graded.length
          )
        : null;
    return { approved, submitted, revision, notSubmitted, avgScore };
  }, [assignments]);

  const examStats = useMemo(() => {
    const open = assessments.filter((e) => !e.attempt || e.attempt.status === 'IN_PROGRESS');
    const passed = assessments.filter((e) => e.attempt?.passed);
    const failed = assessments.filter(
      (e) => e.attempt && e.attempt.status !== 'IN_PROGRESS' && !e.attempt.passed
    );
    return { open, passed, failed };
  }, [assessments]);

  // 7-day calendar strip centered around today
  const weekDays = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const dayOfWeek = today.getDay(); // 0 = Sun
    const startOfWeek = new Date(today);
    startOfWeek.setDate(today.getDate() - dayOfWeek);
    return Array.from({ length: 7 }, (_, idx) => {
      const d = new Date(startOfWeek);
      d.setDate(startOfWeek.getDate() + idx);
      return d;
    });
  }, []);

  const today = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);

  const selectedDate = useMemo(() => {
    const d = new Date(today);
    d.setDate(today.getDate() + selectedDayOffset);
    return d;
  }, [today, selectedDayOffset]);

  const eventsOnSelectedDay = useMemo(() => {
    const items: Array<{
      id: string;
      type: 'Live Class' | 'Deadline';
      title: string;
      time: string;
      actionUrl?: string | null;
    }> = [];
    for (const mod of overview?.modules || []) {
      if (mod.scheduledAt && sameDay(new Date(mod.scheduledAt), selectedDate)) {
        items.push({
          id: `mod-${mod.id}`,
          type: 'Live Class',
          title: `Week ${mod.weekNumber}: ${mod.title}`,
          time: new Date(mod.scheduledAt).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          }),
          actionUrl: mod.zoomJoinUrl,
        });
      }
    }
    for (const asg of assignments) {
      if (asg.deadline && sameDay(new Date(asg.deadline), selectedDate)) {
        items.push({
          id: `asg-${asg.id}`,
          type: 'Deadline',
          title: asg.title,
          time: 'Due',
        });
      }
    }
    return items;
  }, [overview, assignments, selectedDate]);

  const waitingCount =
    (overview?.nextLiveClass ? 1 : 0) +
    assignmentStats.notSubmitted +
    assignmentStats.revision +
    examStats.open.length;

  const firstName = user?.fullName?.split(' ')[0] || 'Student';
  const todayFormatted = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  const navGroups: Array<{
    label: string;
    items: Array<{ key: PanelView; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number }>;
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
      items: [{ key: 'modules', label: 'My modules', icon: BookOpen }],
    },
    {
      label: 'Evaluation',
      items: [
        {
          key: 'assignments',
          label: 'Assignments',
          icon: ClipboardCheck,
          badge: assignmentStats.notSubmitted + assignmentStats.revision || undefined,
        },
        {
          key: 'exams',
          label: 'Assessments',
          icon: ShieldCheck,
          badge: examStats.open.length || undefined,
        },
        { key: 'certificate', label: 'Certificates', icon: Award },
      ],
    },
    {
      label: 'Financial',
      items: [{ key: 'financial', label: 'Tuition & payments', icon: CreditCard }],
    },
    {
      label: 'Communications',
      items: [
        {
          key: 'notices',
          label: 'Noticeboard',
          icon: Megaphone,
          badge: overview?.announcements.length || undefined,
        },
      ],
    },
    {
      label: 'User',
      items: [{ key: 'account', label: 'Account settings', icon: User }],
    },
  ];

  const viewTitles: Record<PanelView, string> = {
    dashboard: 'Dashboard',
    schedule: 'Events Calendar',
    modules: 'My Modules & Replays',
    assignments: 'Assignments',
    exams: 'Proctored Assessments',
    certificate: 'Certificates',
    financial: 'Tuition & Payments',
    notices: 'Noticeboard',
    account: 'Account Settings',
  };

  const selectView = (view: PanelView) => {
    setActiveView(view);
    setSidebarOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f8fafc] text-sm text-slate-600">
        Loading Student Portal...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f6f8fb] text-[#0a192f] flex">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#0a192f]/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* LEFT SIDEBAR (Rocket LMS Layout, Collapsible on Desktop & Mobile) */}
      <aside
        className={`no-print fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-slate-200 flex flex-col transition-transform duration-200 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        } ${desktopSidebarCollapsed ? 'lg:-translate-x-full' : 'lg:translate-x-0'}`}
      >
        <div className="h-16 px-4 border-b border-slate-200 flex items-center justify-between flex-shrink-0">
          <Link to="/" className="flex items-center" aria-label="ExtremeSolutions Academy">
            <img
              src="/images/es-mark.png"
              alt="ExtremeSolutions"
              className="h-9 w-auto object-contain"
            />
          </Link>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setDesktopSidebarCollapsed(true)}
              className="hidden lg:inline-flex p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-[#0a192f] hover:bg-slate-100 cursor-pointer"
              title="Collapse menu"
              aria-label="Collapse menu"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              aria-label="Close menu"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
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
              className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold text-slate-600 hover:bg-red-50 hover:text-red-700 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4 text-slate-400" />
              Sign out
            </button>
          </div>
        </nav>

        {/* Bottom Student Profile Pill */}
        <div className="p-3.5 border-t border-slate-200 flex items-center gap-3 flex-shrink-0">
          <div className="w-9 h-9 rounded-full bg-[#0a192f] text-[#00ff88] flex items-center justify-center text-xs font-bold flex-shrink-0">
            {getInitials(user?.fullName)}
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold text-[#0a192f] truncate">{user?.fullName}</div>
            <div className="text-[11px] text-slate-500">Student</div>
          </div>
        </div>
      </aside>

      {/* MAIN CONTENT SHELL */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-all duration-200 ${
          desktopSidebarCollapsed ? 'lg:pl-0' : 'lg:pl-64'
        }`}
      >
        {/* TOP BAR */}
        <header className="no-print sticky top-0 z-30 h-16 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-200 text-[#0a192f] hover:bg-slate-50 cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setDesktopSidebarCollapsed((prev) => !prev)}
              className="hidden lg:inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0a192f] hover:border-[#0a192f] hover:bg-slate-50 cursor-pointer"
              title={desktopSidebarCollapsed ? 'Expand sidebar menu' : 'Collapse sidebar menu'}
            >
              {desktopSidebarCollapsed ? (
                <>
                  <ChevronRight className="w-4 h-4 text-[#00994d]" />
                  <span>Menu</span>
                </>
              ) : (
                <ChevronLeft className="w-4 h-4 text-slate-500" />
              )}
            </button>
            <h1 className="text-sm sm:text-base font-bold text-[#0a192f]">
              {viewTitles[activeView]}
            </h1>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => window.dispatchEvent(new Event('es:open-support-chat'))}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-[#0a192f] hover:border-[#00994d] hover:text-[#00994d] transition-colors cursor-pointer"
            >
              <MessageSquare className="w-3.5 h-3.5 text-[#00994d]" />
              <span className="hidden sm:inline">Need Help?</span>
            </button>
            {overview?.billing && overview.billing.remainingBalanceNgn > 0 && (
              <Link
                to="/checkout"
                className="hidden sm:inline-flex items-center gap-1.5 rounded-lg bg-[#00994d]/10 border border-[#00994d]/25 px-3 py-1.5 text-xs font-bold text-[#00994d] hover:bg-[#00994d] hover:text-white transition-colors"
              >
                Balance: {formatNgn(overview.billing.remainingBalanceNgn)}
              </Link>
            )}
            <button
              type="button"
              onClick={() => selectView('notices')}
              className="relative p-2 rounded-lg border border-slate-200 text-slate-600 hover:text-[#0a192f] hover:bg-slate-50 cursor-pointer"
              aria-label="Noticeboard"
            >
              <Bell className="w-4 h-4" />
              {(overview?.announcements.length ?? 0) > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#00994d] text-white text-[9px] font-bold flex items-center justify-center">
                  {overview?.announcements.length}
                </span>
              )}
            </button>
            <div className="hidden sm:flex items-center gap-2.5 pl-2 border-l border-slate-200">
              <div className="w-8 h-8 rounded-full bg-[#0a192f] text-[#00ff88] flex items-center justify-center text-[11px] font-bold">
                {getInitials(user?.fullName)}
              </div>
              <div className="leading-tight">
                <div className="text-xs font-bold text-[#0a192f]">{user?.fullName}</div>
                <div className="text-[10px] text-slate-500">Student</div>
              </div>
            </div>
          </div>
        </header>

        {/* WORKSPACE CANVAS */}
        <main
          className={`flex-1 px-4 sm:px-6 lg:px-8 py-6 w-full mx-auto space-y-6 transition-all ${
            activeView === 'modules' ? 'max-w-[1640px]' : 'max-w-[1320px]'
          }`}
        >
          {error && (
            <div className="no-print rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
              {error}
            </div>
          )}
          {feedbackBanner && (
            <div className="no-print rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
              {feedbackBanner}
            </div>
          )}

          {/* ============================================================== */}
          {/* VIEW 1: ROCKET LMS-INSPIRED BENTO DASHBOARD                    */}
          {/* ============================================================== */}
          {activeView === 'dashboard' && overview && (
            <div className="space-y-6">
              {/* Greeting Header */}
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div>
                  <div className="text-xs text-slate-500">
                    {todayFormatted} · {overview.cohort.code}
                  </div>
                  <h2 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-[#0a192f]">
                    {getGreeting()}, {firstName}
                  </h2>
                  <p className="mt-1 text-xs sm:text-sm text-slate-600">
                    You have completed {overview.progress.modulesCompleted} of{' '}
                    {overview.progress.modulesTotal} modules in {overview.cohort.name}.
                    {overview.nextLiveClass
                      ? ` Next live class: Week ${overview.nextLiveClass.weekNumber} (${overview.nextLiveClass.title}).`
                      : ''}
                  </p>
                </div>
                {overview.billing && overview.billing.remainingBalanceNgn > 0 && (
                  <Link
                    to="/checkout"
                    className="sm:hidden inline-flex items-center justify-center rounded-xl bg-[#0a192f] px-4 py-2.5 text-xs font-bold text-white"
                  >
                    Pay Balance ({formatNgn(overview.billing.remainingBalanceNgn)})
                  </Link>
                )}
              </div>

              {/* ROW 1: Continue Learning (2 cols) + Waiting for you (1 col) */}
              <div className="grid lg:grid-cols-3 gap-5">
                <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-500">
                        Continue learning · {overview.cohort.track.replace(/_/g, ' ')}
                      </span>
                      <span className="rounded-full bg-[#00994d]/10 px-2.5 py-0.5 text-[11px] font-bold text-[#00994d]">
                        {overview.progress.overallProgressPercent}% complete
                      </span>
                    </div>

                    <div className="mt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <h3 className="text-lg sm:text-xl font-bold text-[#0a192f]">
                          {overview.cohort.name}
                        </h3>
                        <p className="mt-1 text-xs text-slate-500">
                          {overview.nextLiveClass
                            ? `Up next: Week ${overview.nextLiveClass.weekNumber} · ${overview.nextLiveClass.title}`
                            : selectedReplay
                              ? `Current module: Week ${selectedReplay.weekNumber} · ${selectedReplay.title}`
                              : 'Curriculum modules will appear here once published.'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => selectView('modules')}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0a192f] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#00994d] transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <PlayCircle className="w-4 h-4 text-[#00ff88]" />
                        Open Modules
                      </button>
                    </div>

                    <div className="mt-4">
                      <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#00994d] transition-all"
                          style={{ width: `${overview.progress.overallProgressPercent}%` }}
                        />
                      </div>
                      <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500">
                        <span>
                          {overview.progress.overallProgressPercent}% ·{' '}
                          {overview.progress.modulesCompleted} of {overview.progress.modulesTotal}{' '}
                          modules
                        </span>
                        <span>
                          {overview.progress.assignmentsApproved} /{' '}
                          {overview.progress.assignmentsTotal} assignments approved
                        </span>
                      </div>
                    </div>
                  </div>

                  {overview.modules.length > 0 && (
                    <div className="mt-5 pt-4 border-t border-slate-100">
                      <div className="text-[11px] font-semibold text-slate-400 mb-2">
                        Recent cohort modules
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {overview.modules.slice(0, 4).map((mod) => (
                          <button
                            key={mod.id}
                            type="button"
                            onClick={() => {
                              setSelectedReplay(mod);
                              selectView('modules');
                            }}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-[#f8fafc] px-3 py-1.5 text-xs font-medium text-[#0a192f] hover:border-[#0a192f] transition-colors cursor-pointer"
                          >
                            <span className="font-bold text-[#00994d]">W{mod.weekNumber}</span>
                            <span className="truncate max-w-[170px]">{mod.title}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Waiting for you */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-[#0a192f]">Waiting for you</span>
                      <span className="w-7 h-7 rounded-full bg-[#0a192f] text-[#00ff88] text-xs font-bold flex items-center justify-center">
                        {waitingCount}
                      </span>
                    </div>

                    <div className="mt-4 space-y-2.5">
                      <button
                        type="button"
                        onClick={() => selectView('schedule')}
                        className="w-full flex items-center justify-between rounded-xl border border-slate-200 bg-[#f8fafc] px-3.5 py-3 text-left hover:border-[#0a192f] transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-3">
                          <span className="w-7 h-7 rounded-lg bg-[#00994d]/10 text-[#00994d] flex items-center justify-center text-xs font-bold">
                            {overview.nextLiveClass ? 1 : 0}
                          </span>
                          <div>
                            <div className="text-xs font-bold text-[#0a192f]">
                              {overview.nextLiveClass ? 'Live class scheduled' : 'No live class right now'}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {overview.nextLiveClass
                                ? `Week ${overview.nextLiveClass.weekNumber}`
                                : 'Check events calendar'}
                            </div>
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-slate-400" />
                      </button>

                      <button
                        type="button"
                        onClick={() => selectView('assignments')}
                        className="w-full flex items-center justify-between rounded-xl border border-slate-200 bg-[#f8fafc] px-3.5 py-3 text-left hover:border-[#0a192f] transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-3">
                          <span className="w-7 h-7 rounded-lg bg-[#0a192f]/10 text-[#0a192f] flex items-center justify-center text-xs font-bold">
                            {assignmentStats.notSubmitted + assignmentStats.revision}
                          </span>
                          <div>
                            <div className="text-xs font-bold text-[#0a192f]">
                              Assignments to submit
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {assignmentStats.revision > 0
                                ? `${assignmentStats.revision} needs revision`
                                : `${assignmentStats.approved} approved so far`}
                            </div>
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-slate-400" />
                      </button>

                      <button
                        type="button"
                        onClick={() => selectView('exams')}
                        className="w-full flex items-center justify-between rounded-xl border border-slate-200 bg-[#f8fafc] px-3.5 py-3 text-left hover:border-[#0a192f] transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-3">
                          <span className="w-7 h-7 rounded-lg bg-[#0a192f]/10 text-[#0a192f] flex items-center justify-center text-xs font-bold">
                            {examStats.open.length}
                          </span>
                          <div>
                            <div className="text-xs font-bold text-[#0a192f]">
                              Assessments to take
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {examStats.passed.length} passed
                            </div>
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-slate-400" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* ROW 2: 5-Column KPI Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                  <div className="text-[11px] font-medium text-slate-500">Cohort progress</div>
                  <div className="mt-1.5 text-2xl font-bold text-[#0a192f]">
                    {overview.progress.overallProgressPercent}%
                  </div>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                  <div className="text-[11px] font-medium text-slate-500">Modules completed</div>
                  <div className="mt-1.5 text-2xl font-bold text-[#0a192f]">
                    {overview.progress.modulesCompleted}/{overview.progress.modulesTotal}
                  </div>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                  <div className="text-[11px] font-medium text-slate-500">Assignments approved</div>
                  <div className="mt-1.5 text-2xl font-bold text-[#0a192f]">
                    {overview.progress.assignmentsApproved}/{overview.progress.assignmentsTotal}
                  </div>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                  <div className="text-[11px] font-medium text-slate-500">Avg. assessment</div>
                  <div className="mt-1.5 text-2xl font-bold text-[#0a192f]">
                    {overview.progress.averageAssessmentScore !== null
                      ? `${overview.progress.averageAssessmentScore}%`
                      : '—'}
                  </div>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4 col-span-2 sm:col-span-1">
                  <div className="text-[11px] font-medium text-slate-500">Certificates</div>
                  <div className="mt-1.5 text-2xl font-bold text-[#00994d]">
                    {certificate && !certificate.isRevoked ? 1 : 0}
                  </div>
                </div>
              </div>

              {/* ROW 3: Learning Activity + Schedule Strip */}
              <div className="grid lg:grid-cols-2 gap-5">
                {/* Learning Activity Card */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-sm font-bold text-[#0a192f]">Learning activity</h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Progress across modules, assignments, and assessments
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => selectView('modules')}
                        className="text-xs font-semibold text-[#00994d] hover:underline cursor-pointer"
                      >
                        My modules
                      </button>
                    </div>

                    <div className="mt-5 space-y-4">
                      {[
                        {
                          label: `Course Outline (${overview.progress.plannedWeeks ?? overview.progress.modulesTotal} Weeks)`,
                          done: overview.progress.modulesCompleted,
                          total: overview.progress.modulesTotal,
                        },
                        {
                          label: 'Topics Completed',
                          done: overview.progress.topicsCompleted ?? completedTopicIds.length,
                          total: overview.progress.topicsTotal ?? 0,
                        },
                        {
                          label: 'Topic Quizzes & Tests Passed',
                          done: examStats.passed.length,
                          total: assessments.length,
                        },
                        {
                          label: 'Approved Assignments',
                          done: overview.progress.assignmentsApproved,
                          total: overview.progress.assignmentsTotal,
                        },
                      ].map((row) => {
                        const pct = row.total > 0 ? Math.round((row.done / row.total) * 100) : 0;
                        return (
                          <div key={row.label}>
                            <div className="flex items-center justify-between text-xs mb-1.5">
                              <span className="font-semibold text-[#0a192f]">{row.label}</span>
                              <span className="text-slate-500 font-medium">
                                {row.done} / {row.total} ({pct}%)
                              </span>
                            </div>
                            <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                              <div
                                className="h-full rounded-full bg-[#0a192f]"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {overview.nextLiveClass?.zoomJoinUrl && (
                    <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                      <div className="text-xs text-slate-600 truncate">
                        Live Zoom ready for Week {overview.nextLiveClass.weekNumber}
                      </div>
                      <a
                        href={overview.nextLiveClass.zoomJoinUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#00994d] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#007d3f] whitespace-nowrap"
                      >
                        <Video className="w-3.5 h-3.5" />
                        Join Live
                      </a>
                    </div>
                  )}
                </div>

                {/* Schedule Card */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-sm font-bold text-[#0a192f]">Schedule</h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {selectedDate.toLocaleDateString('en-US', {
                            weekday: 'long',
                            month: 'short',
                            day: 'numeric',
                          })}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => selectView('schedule')}
                        className="text-xs font-semibold text-[#00994d] hover:underline cursor-pointer"
                      >
                        Full calendar
                      </button>
                    </div>

                    {/* 7-Day Selector Strip */}
                    <div className="mt-4 grid grid-cols-7 gap-1.5">
                      {weekDays.map((day) => {
                        const isSelected = sameDay(day, selectedDate);
                        const isToday = sameDay(day, today);
                        const offset = Math.round(
                          (day.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
                        );
                        return (
                          <button
                            key={day.toISOString()}
                            type="button"
                            onClick={() => setSelectedDayOffset(offset)}
                            className={`rounded-xl py-2 text-center border transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-[#0a192f] text-white border-[#0a192f]'
                                : isToday
                                  ? 'bg-[#00994d]/10 text-[#0a192f] border-[#00994d]/30'
                                  : 'bg-[#f8fafc] text-slate-600 border-slate-200 hover:border-slate-300'
                            }`}
                          >
                            <div className="text-[10px] uppercase">
                              {day.toLocaleDateString('en-US', { weekday: 'short' })}
                            </div>
                            <div className="text-xs font-bold mt-0.5">{day.getDate()}</div>
                          </button>
                        );
                      })}
                    </div>

                    {/* Events for Selected Day */}
                    <div className="mt-4 space-y-2 min-h-[84px]">
                      {eventsOnSelectedDay.length > 0 ? (
                        eventsOnSelectedDay.map((ev) => (
                          <div
                            key={ev.id}
                            className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-[#f8fafc] px-3.5 py-2.5 text-xs"
                          >
                            <div>
                              <span className="text-[10px] font-bold uppercase text-[#00994d]">
                                {ev.type} · {ev.time}
                              </span>
                              <div className="font-semibold text-[#0a192f] mt-0.5">{ev.title}</div>
                            </div>
                            {ev.actionUrl && (
                              <a
                                href={ev.actionUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="rounded-lg bg-[#0a192f] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#00994d]"
                              >
                                Join
                              </a>
                            )}
                          </div>
                        ))
                      ) : (
                        <div className="rounded-xl border border-dashed border-slate-200 py-5 text-center text-xs text-slate-400">
                          Nothing scheduled for this day.
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 grid grid-cols-3 gap-2 text-center text-xs">
                    <div>
                      <div className="text-slate-400 text-[10px] uppercase">Live classes</div>
                      <div className="font-bold text-[#0a192f]">
                        {overview.modules.filter((m) => m.scheduledAt).length}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400 text-[10px] uppercase">Deadlines</div>
                      <div className="font-bold text-[#0a192f]">{assignments.length}</div>
                    </div>
                    <div>
                      <div className="text-slate-400 text-[10px] uppercase">Open exams</div>
                      <div className="font-bold text-[#0a192f]">{examStats.open.length}</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* ROW 4: Assignments + To Do / Assessments */}
              <div className="grid lg:grid-cols-2 gap-5">
                {/* Assignments Card */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-sm font-bold text-[#0a192f]">Assignments</h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Submissions, reviews and grades
                        </p>
                      </div>
                      <span className="text-lg font-bold text-[#0a192f]">{assignments.length}</span>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2 text-[11px] font-semibold">
                      <span className="rounded-lg bg-emerald-50 text-emerald-800 px-2.5 py-1">
                        Approved {assignmentStats.approved}
                      </span>
                      <span className="rounded-lg bg-blue-50 text-blue-800 px-2.5 py-1">
                        Submitted {assignmentStats.submitted}
                      </span>
                      <span className="rounded-lg bg-amber-50 text-amber-800 px-2.5 py-1">
                        Revision {assignmentStats.revision}
                      </span>
                      <span className="rounded-lg bg-slate-100 text-slate-600 px-2.5 py-1">
                        Pending {assignmentStats.notSubmitted}
                      </span>
                    </div>

                    <div className="mt-4 divide-y divide-slate-100">
                      {assignments.slice(0, 4).map((asg) => (
                        <button
                          key={asg.id}
                          type="button"
                          onClick={() => selectView('assignments')}
                          className="w-full py-2.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 rounded-lg px-1.5 transition-colors cursor-pointer"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#0a192f] truncate">
                              {asg.title}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              Week {asg.weekNumber} · Due{' '}
                              {new Date(asg.deadline).toLocaleDateString()}
                            </div>
                          </div>
                          <span
                            className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase whitespace-nowrap ${
                              asg.submission?.status === 'APPROVED'
                                ? 'bg-emerald-100 text-emerald-800'
                                : asg.submission?.status === 'REVISION_REQUIRED'
                                  ? 'bg-amber-100 text-amber-900'
                                  : asg.submission?.status === 'SUBMITTED'
                                    ? 'bg-blue-100 text-blue-800'
                                    : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {asg.submission ? asg.submission.status.replace('_', ' ') : 'Not submitted'}
                          </span>
                        </button>
                      ))}
                      {assignments.length === 0 && (
                        <div className="py-6 text-center text-xs text-slate-400">
                          No assignments published yet.
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                    <span className="text-slate-500">
                      Avg. score:{' '}
                      <strong className="text-[#0a192f]">
                        {assignmentStats.avgScore !== null ? `${assignmentStats.avgScore}%` : '—'}
                      </strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => selectView('assignments')}
                      className="font-bold text-[#00994d] hover:underline cursor-pointer"
                    >
                      View all
                    </button>
                  </div>
                </div>

                {/* Assessments / Quizzes Card */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-sm font-bold text-[#0a192f]">Assessments &amp; quizzes</h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Proctored tests and latest scores
                        </p>
                      </div>
                      <span className="text-lg font-bold text-[#0a192f]">
                        {overview.progress.averageAssessmentScore !== null
                          ? `${overview.progress.averageAssessmentScore}%`
                          : '—'}
                      </span>
                    </div>

                    <div className="mt-4 divide-y divide-slate-100">
                      {assessments.slice(0, 4).map((exam) => (
                        <div
                          key={exam.id}
                          className="py-2.5 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#0a192f] truncate">
                              {exam.title}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {exam.durationMinutes} min · Pass mark {exam.passingScorePercent}%
                            </div>
                          </div>
                          {exam.attempt && exam.attempt.status !== 'IN_PROGRESS' ? (
                            <span
                              className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                                exam.attempt.passed
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-red-100 text-red-700'
                              }`}
                            >
                              {exam.attempt.scorePercent ?? 0}%
                            </span>
                          ) : (
                            <Link
                              to={`/exams/${exam.id}`}
                              className="rounded-lg bg-[#0a192f] px-3 py-1 text-[11px] font-bold text-white hover:bg-[#00994d] whitespace-nowrap"
                            >
                              {exam.attempt?.status === 'IN_PROGRESS' ? 'Resume' : 'Start'}
                            </Link>
                          )}
                        </div>
                      ))}
                      {assessments.length === 0 && (
                        <div className="py-6 text-center text-xs text-slate-400">
                          No assessments open yet.
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                    <span className="text-slate-500">
                      Passed: <strong className="text-[#0a192f]">{examStats.passed.length}</strong>{' '}
                      · Open: <strong className="text-[#0a192f]">{examStats.open.length}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => selectView('exams')}
                      className="font-bold text-[#00994d] hover:underline cursor-pointer"
                    >
                      View all
                    </button>
                  </div>
                </div>
              </div>

              {/* ROW 5: 3-Column Bottom Row (Certificates + Tuition + Noticeboard) */}
              <div className="grid lg:grid-cols-3 gap-5">
                {/* Certificates */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-col justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-[#0a192f]">Certificates</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Graduation credential &amp; verification
                    </p>
                    {certificate && !certificate.isRevoked ? (
                      <div className="mt-4 rounded-xl bg-[#0a192f] text-white p-4">
                        <div className="text-[10px] uppercase tracking-wider text-[#00ff88]">
                          Certificate of Proficiency
                        </div>
                        <div className="mt-1 text-sm font-bold">{certificate.user.fullName}</div>
                        <div className="mt-2 font-mono text-[11px] text-white/70">
                          ID: {certificate.serialNumber}
                        </div>
                      </div>
                    ) : (
                      <div className="mt-4 space-y-2 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="text-slate-600">Required assignments</span>
                          <span className="font-bold text-[#0a192f]">
                            {overview.graduationChecklist.requiredApprovedCount}/
                            {overview.graduationChecklist.requiredTotalCount}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-slate-600">Proctored assessment</span>
                          <span className="font-bold text-[#0a192f]">
                            {overview.graduationChecklist.finalAssessmentPassed
                              ? 'Passed'
                              : 'Pending'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-slate-600">Tuition settled</span>
                          <span className="font-bold text-[#0a192f]">
                            {overview.billing?.isFullyPaid ? 'Complete' : 'Balance due'}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => selectView('certificate')}
                    className="mt-4 w-full rounded-xl border border-slate-200 py-2 text-xs font-bold text-[#0a192f] hover:border-[#0a192f] transition-colors cursor-pointer"
                  >
                    {certificate && !certificate.isRevoked ? 'View Certificate' : 'Check Eligibility'}
                  </button>
                </div>

                {/* Tuition & Payments */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-col justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-[#0a192f]">Tuition &amp; payments</h3>
                    <p className="text-xs text-slate-500 mt-0.5">Balance and payment history</p>
                    <div className="mt-4">
                      <div className="text-[11px] text-slate-500">Remaining balance</div>
                      <div className="text-2xl font-bold text-[#0a192f]">
                        {formatNgn(overview.billing?.remainingBalanceNgn ?? 0)}
                      </div>
                      <div className="mt-3 space-y-1.5 text-xs">
                        <div className="flex justify-between">
                          <span className="text-slate-500">Total tuition</span>
                          <span className="font-semibold text-[#0a192f]">
                            {formatNgn(overview.billing?.netTuitionNgn ?? 150000)}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Total paid</span>
                          <span className="font-semibold text-[#00994d]">
                            {formatNgn(overview.billing?.totalPaidNgn ?? 0)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                  <Link
                    to="/checkout"
                    className="mt-4 block w-full text-center rounded-xl bg-[#0a192f] py-2 text-xs font-bold text-white hover:bg-[#00994d] transition-colors"
                  >
                    {overview.billing?.isFullyPaid ? 'View Receipts' : 'Pay Remaining Balance'}
                  </Link>
                </div>

                {/* Noticeboard */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-col justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-[#0a192f]">Noticeboard</h3>
                    <p className="text-xs text-slate-500 mt-0.5">Cohort announcements</p>
                    <div className="mt-3 space-y-2.5">
                      {overview.announcements.slice(0, 3).map((ann) => (
                        <div key={ann.id} className="border-b border-slate-100 pb-2 last:border-0">
                          <div className="text-xs font-bold text-[#0a192f] truncate">
                            {ann.title}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {ann.author.fullName} · {new Date(ann.createdAt).toLocaleDateString()}
                          </div>
                        </div>
                      ))}
                      {overview.announcements.length === 0 && (
                        <p className="text-xs text-slate-400 py-4 text-center">
                          No announcements yet.
                        </p>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => selectView('notices')}
                    className="mt-4 w-full rounded-xl border border-slate-200 py-2 text-xs font-bold text-[#0a192f] hover:border-[#0a192f] transition-colors cursor-pointer"
                  >
                    Open Noticeboard
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* VIEW 2: SCHEDULE / EVENTS CALENDAR                             */}
          {/* ============================================================== */}
          {activeView === 'schedule' && overview && (
            <div className="space-y-5">
              <div className="rounded-2xl border border-slate-200 bg-[#0a192f] text-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#00ff88]">
                    Next Live Session
                  </div>
                  {overview.nextLiveClass ? (
                    <>
                      <h2 className="mt-1 text-lg font-bold">
                        Week {overview.nextLiveClass.weekNumber}: {overview.nextLiveClass.title}
                      </h2>
                      <p className="mt-1 text-xs text-white/70 flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5" />
                        {overview.nextLiveClass.scheduledAt
                          ? new Date(overview.nextLiveClass.scheduledAt).toLocaleString()
                          : 'Time to be announced'}
                      </p>
                    </>
                  ) : (
                    <p className="mt-1 text-xs text-white/75">
                      No upcoming live session scheduled yet.
                    </p>
                  )}
                </div>
                {overview.nextLiveClass?.zoomJoinUrl && (
                  <a
                    href={overview.nextLiveClass.zoomJoinUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00ff88] px-5 py-3 text-xs font-bold text-[#0a192f] hover:bg-[#00cc6a] whitespace-nowrap"
                  >
                    Join Live Zoom
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-6">
                <h3 className="text-sm font-bold text-[#0a192f] mb-4">Scheduled Cohort Sessions</h3>
                <div className="space-y-3">
                  {overview.modules
                    .filter((m) => m.scheduledAt || m.zoomJoinUrl)
                    .map((mod) => (
                      <div
                        key={mod.id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-slate-200 p-4"
                      >
                        <div>
                          <span className="text-[11px] font-bold uppercase text-[#00994d]">
                            Week {mod.weekNumber}
                          </span>
                          <div className="text-sm font-bold text-[#0a192f]">{mod.title}</div>
                          {mod.scheduledAt && (
                            <div className="text-xs text-slate-500 mt-0.5">
                              {new Date(mod.scheduledAt).toLocaleString()}
                            </div>
                          )}
                        </div>
                        {mod.zoomJoinUrl && (
                          <a
                            href={mod.zoomJoinUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0a192f] px-4 py-2 text-xs font-bold text-white hover:bg-[#00994d]"
                          >
                            Join Zoom
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                    ))}
                  {overview.modules.filter((m) => m.scheduledAt || m.zoomJoinUrl).length === 0 && (
                    <p className="text-xs text-slate-500">No live sessions scheduled yet.</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* VIEW 3: TS ACADEMY / THINKIFIC COURSE PLAYER & PDF VIEWER      */}
          {/* ============================================================== */}
          {activeView === 'modules' && overview && (() => {
            const currentIdx = overview.modules.findIndex((m) => m.id === selectedReplay?.id);
            const prevMod = currentIdx > 0 ? overview.modules[currentIdx - 1] : null;
            const nextMod =
              currentIdx >= 0 && currentIdx < overview.modules.length - 1
                ? overview.modules[currentIdx + 1]
                : null;

            const handleFullscreenPdf = () => {
              const el = pdfContainerRef.current;
              if (!el) return;
              if (document.fullscreenElement) {
                void document.exitFullscreen();
              } else if (el.requestFullscreen) {
                void el.requestFullscreen();
              }
            };

            const allTopics = overview.modules.flatMap((m) => m.topics || []);
            const hasTopics = allTopics.length > 0;

            // Sequential Lock Helpers: a Topic is finished when marked complete AND all attached quizzes/tests (if any) are passed
            const isTopicFinished = (t: ModuleTopicItem): boolean => {
              if (!completedTopicIds.includes(t.id)) return false;
              const linked = assessments.filter((ex) => ex.topicId === t.id);
              return linked.every((ex) => Boolean(ex.attempt?.passed));
            };

            const isWeekFinished = (m: ModuleItem): boolean => {
              if (m.topics && m.topics.length > 0) {
                if (!m.topics.every((t) => isTopicFinished(t))) return false;
              } else if (!completedModuleIds.includes(m.id)) {
                return false;
              }
              const weekOnlyAssessments = assessments.filter(
                (ex) => !ex.topicId && ex.moduleId === m.id
              );
              return weekOnlyAssessments.every((ex) => Boolean(ex.attempt?.passed));
            };

            const isWeekUnlocked = (weekIdx: number): boolean => {
              if (weekIdx <= 0) return true;
              return overview.modules.slice(0, weekIdx).every((prev) => isWeekFinished(prev));
            };

            const isTopicUnlocked = (topicId: string): boolean => {
              const flatIdx = allTopics.findIndex((t) => t.id === topicId);
              if (flatIdx <= 0) return true;
              return isTopicFinished(allTopics[flatIdx - 1]);
            };

            const activeTopic =
              selectedTopic && selectedReplay?.topics?.some((t) => t.id === selectedTopic.id)
                ? selectedTopic
                : null;

            const activeTopicIdx = activeTopic
              ? allTopics.findIndex((t) => t.id === activeTopic.id)
              : -1;
            const prevTopic = activeTopicIdx > 0 ? allTopics[activeTopicIdx - 1] : null;
            const nextTopic =
              activeTopicIdx >= 0 && activeTopicIdx < allTopics.length - 1
                ? allTopics[activeTopicIdx + 1]
                : null;

            const slideUrl =
              courseStageMode === 'outline'
                ? overview.cohort.courseOutlineUrl || null
                : activeTopic
                  ? activeTopic.slideResourceUrl || null
                  : selectedReplay?.slideResourceUrl || null;
            const downloadUrl = slideUrl
              ? slideUrl.startsWith('/api/uploads/slides/')
                ? `${slideUrl}?download=1`
                : slideUrl
              : null;

            const activeVideoUrl = activeTopic
              ? activeTopic.videoUrl || null
              : selectedReplay?.replayVideoUrl || null;
            const activeVideoExpiresAt = activeTopic
              ? activeTopic.videoExpiresAt || null
              : selectedReplay?.replayExpiresAt || null;

            const activeTopicImages = activeTopic?.slideImages || [];
            const activeTopicHasNotesOrImages = Boolean(
              activeTopic && (activeTopic.content?.trim() || activeTopicImages.length > 0)
            );

            const isCurrentItemDone = activeTopic
              ? completedTopicIds.includes(activeTopic.id)
              : selectedReplay
                ? completedModuleIds.includes(selectedReplay.id)
                : false;

            const lessonPercent = hasTopics
              ? Math.round((completedTopicIds.length / allTopics.length) * 100)
              : overview.modules.length > 0
                ? Math.round((completedModuleIds.length / overview.modules.length) * 100)
                : 0;
            const completedCountLabel = hasTopics
              ? `${completedTopicIds.length}/${allTopics.length}`
              : `${completedModuleIds.length}/${overview.modules.length}`;
            const progressUnitLabel = hasTopics ? 'topics complete' : 'lessons complete';

            const activeTopicAssessments = activeTopic
              ? assessments.filter((ex) => ex.topicId === activeTopic.id)
              : [];
            const nextQuizForModule =
              activeTopicAssessments[0] ||
              assessments.find((ex) => selectedReplay && ex.moduleId === selectedReplay.id) ||
              assessments.find((ex) => !ex.attempt || ex.attempt.status === 'IN_PROGRESS') ||
              null;

            return (
              <div
                className={`grid gap-5 items-start ${
                  syllabusCollapsed ? 'grid-cols-1' : 'lg:grid-cols-[310px_1fr]'
                }`}
              >
                {/* LEFT SYLLABUS SIDEBAR (Collapsible Weeks — TS Academy Style) */}
                {!syllabusCollapsed && (
                <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
                  <div className="p-4 border-b border-slate-200 bg-[#f8fafc]">
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-[#00994d]">
                        {overview.cohort.code}
                      </div>
                      <button
                        type="button"
                        onClick={() => setSyllabusCollapsed(true)}
                        className="hidden lg:inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600 hover:border-[#0a192f] cursor-pointer"
                        title="Expand course viewer"
                      >
                        <ChevronLeft className="w-3 h-3" />
                        Hide
                      </button>
                    </div>
                    <h2 className="mt-0.5 text-sm font-bold text-[#0a192f]">
                      {overview.cohort.name}
                    </h2>
                    <div className="mt-2.5 h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                      <div
                        className="h-full bg-[#00994d] transition-all"
                        style={{ width: `${lessonPercent}%` }}
                      />
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[11px] font-semibold text-slate-500">
                      <span>
                        {lessonPercent}% {progressUnitLabel}
                      </span>
                      <span>{completedCountLabel}</span>
                    </div>
                  </div>

                  {/* Course Outline Item (Top of Syllabus) */}
                  {overview.cohort.courseOutlineUrl && (
                    <button
                      type="button"
                      onClick={() => setCourseStageMode('outline')}
                      className={`w-full px-4 py-3 border-b border-slate-200 flex items-center gap-2.5 text-left text-xs font-bold transition-colors cursor-pointer ${
                        courseStageMode === 'outline'
                          ? 'bg-[#0a192f] text-white'
                          : 'bg-emerald-50/60 text-[#0a192f] hover:bg-emerald-50'
                      }`}
                    >
                      <FileText
                        className={`w-4 h-4 flex-shrink-0 ${
                          courseStageMode === 'outline' ? 'text-[#00ff88]' : 'text-[#00994d]'
                        }`}
                      />
                      <span>Course Outline (PDF)</span>
                    </button>
                  )}

                  <div className="divide-y divide-slate-100 max-h-[72vh] overflow-y-auto">
                    {lockNotice && (
                      <div className="m-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-900 flex items-start gap-2">
                        <Lock className="w-3.5 h-3.5 text-amber-700 mt-0.5 flex-shrink-0" />
                        <span>{lockNotice}</span>
                      </div>
                    )}
                    {overview.modules.map((mod, modIdx) => {
                      const weekUnlocked = isWeekUnlocked(modIdx);
                      const isExpanded = weekUnlocked && Boolean(expandedWeeks[mod.id]);
                      const modAssignments = assignments.filter(
                        (a) => a.weekNumber === mod.weekNumber
                      );
                      const modQuizzes = assessments.filter(
                        (ex) =>
                          !ex.topicId &&
                          (ex.moduleId === mod.id ||
                            (!ex.moduleId &&
                              mod.weekNumber ===
                                overview.modules[overview.modules.length - 1]?.weekNumber))
                      );
                      const isModSelected =
                        courseStageMode !== 'outline' && selectedReplay?.id === mod.id;
                      const isModDone = isWeekFinished(mod);

                      return (
                        <div key={mod.id}>
                          <button
                            type="button"
                            onClick={() => {
                              if (!weekUnlocked) {
                                setLockNotice(
                                  `Complete Week ${overview.modules[modIdx - 1]?.weekNumber ?? mod.weekNumber - 1} (all topics and any attached quizzes/tests) to unlock Week ${mod.weekNumber}.`
                                );
                                return;
                              }
                              setLockNotice('');
                              setExpandedWeeks((prev) => ({
                                ...prev,
                                [mod.id]: !prev[mod.id],
                              }));
                            }}
                            className={`w-full px-4 py-3 flex items-center justify-between gap-2 text-left transition-colors ${
                              weekUnlocked
                                ? 'hover:bg-slate-50 cursor-pointer'
                                : 'bg-slate-50/70 opacity-65 cursor-not-allowed'
                            }`}
                          >
                            <div className="flex items-start gap-2 min-w-0">
                              {!weekUnlocked ? (
                                <Lock className="w-4 h-4 mt-0.5 flex-shrink-0 text-slate-400" />
                              ) : (
                                <CheckCircle2
                                  className={`w-4 h-4 mt-0.5 flex-shrink-0 ${
                                    isModDone ? 'text-[#00994d]' : 'text-slate-300'
                                  }`}
                                />
                              )}
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-[#0a192f]">
                                  Week {mod.weekNumber}
                                </div>
                                <div className="text-[11px] text-slate-500 line-clamp-1">
                                  {mod.title}
                                </div>
                              </div>
                            </div>
                            {weekUnlocked ? (
                              <ChevronDown
                                className={`w-4 h-4 text-slate-400 transition-transform flex-shrink-0 ${
                                  isExpanded ? 'rotate-180' : ''
                                }`}
                              />
                            ) : (
                              <span className="text-[10px] font-bold uppercase text-slate-400">
                                Locked
                              </span>
                            )}
                          </button>

                          {isExpanded && (
                            <div className="bg-[#f8fafc] border-t border-slate-100 py-1.5 px-2 space-y-1">
                              {/* Individual Topics under this Week */}
                              {mod.topics && mod.topics.length > 0 && (
                                <div className="space-y-1 pb-1">
                                  {mod.topics.map((topic) => {
                                    const topicUnlocked = isTopicUnlocked(topic.id);
                                    const isTopicSelected =
                                      courseStageMode !== 'outline' && activeTopic?.id === topic.id;
                                    const isTopicDone = isTopicFinished(topic);
                                    const topicAssessments = assessments.filter(
                                      (ex) => ex.topicId === topic.id
                                    );
                                    return (
                                      <div key={topic.id} className="space-y-1">
                                        <button
                                          type="button"
                                          onClick={() => {
                                            if (!topicUnlocked) {
                                              setLockNotice(
                                                `Finish the previous topic (and pass its quiz/test if attached) to unlock Topic ${topic.orderIndex}: ${topic.title}.`
                                              );
                                              return;
                                            }
                                            setLockNotice('');
                                            setSelectedReplay(mod);
                                            setSelectedTopic(topic);
                                            setCompletionStatusMsg(null);
                                            setCourseStageMode(
                                              topic.slideResourceUrl
                                                ? 'pdf'
                                                : topic.content ||
                                                    (topic.slideImages &&
                                                      topic.slideImages.length > 0)
                                                  ? 'notes'
                                                  : 'video'
                                            );
                                          }}
                                          className={`w-full flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs transition-colors ${
                                            !topicUnlocked
                                              ? 'text-slate-400 bg-slate-100/70 cursor-not-allowed'
                                              : isTopicSelected
                                                ? 'bg-[#0a192f] text-white font-semibold cursor-pointer'
                                                : 'text-slate-700 hover:bg-slate-200/60 cursor-pointer'
                                          }`}
                                        >
                                          <span className="flex items-center gap-2 min-w-0">
                                            {!topicUnlocked ? (
                                              <Lock className="w-3.5 h-3.5 flex-shrink-0 text-slate-400" />
                                            ) : (
                                              <CheckCircle2
                                                className={`w-3.5 h-3.5 flex-shrink-0 ${
                                                  isTopicDone
                                                    ? isTopicSelected
                                                      ? 'text-[#00ff88]'
                                                      : 'text-[#00994d]'
                                                    : isTopicSelected
                                                      ? 'text-white/40'
                                                      : 'text-slate-300'
                                                }`}
                                              />
                                            )}
                                            <span className="truncate">
                                              Topic {topic.orderIndex}: {topic.title}
                                            </span>
                                          </span>
                                        </button>
                                        {topicUnlocked && topicAssessments.length > 0 && (
                                          <div className="pl-5 space-y-1">
                                            {topicAssessments.map((ex) => (
                                              <Link
                                                key={ex.id}
                                                to={`/exams/${ex.id}`}
                                                className="w-full flex items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left text-[11px] text-slate-700 hover:bg-emerald-50 hover:text-[#0a192f]"
                                              >
                                                <span className="flex items-center gap-1.5 min-w-0">
                                                  <ShieldCheck className="w-3 h-3 text-[#00994d] flex-shrink-0" />
                                                  <span className="truncate font-medium">
                                                    {ex.title}
                                                  </span>
                                                </span>
                                                {ex.attempt && ex.attempt.status !== 'IN_PROGRESS' ? (
                                                  <span
                                                    className={`rounded px-1.5 py-0.5 text-[9px] font-bold ${
                                                      ex.attempt.passed
                                                        ? 'bg-emerald-100 text-emerald-800'
                                                        : 'bg-amber-100 text-amber-800'
                                                    }`}
                                                  >
                                                    {ex.attempt.scorePercent ?? 0}%
                                                  </span>
                                                ) : (
                                                  <span
                                                    className={`rounded px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                                                      ex.kind === 'TEST'
                                                        ? 'bg-[#0a192f] text-[#00ff88]'
                                                        : 'bg-emerald-100 text-emerald-800'
                                                    }`}
                                                  >
                                                    {ex.kind === 'TEST' ? 'Test' : 'Quiz'}
                                                  </span>
                                                )}
                                              </Link>
                                            ))}
                                          </div>
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                              )}

                              {/* Week Class Replay / Live Session item */}
                              {(mod.replayVideoUrl || mod.zoomJoinUrl || !mod.topics?.length) && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedReplay(mod);
                                    setSelectedTopic(null);
                                    setCompletionStatusMsg(null);
                                    setCourseStageMode('video');
                                  }}
                                  className={`w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                                    isModSelected && !activeTopic && courseStageMode === 'video'
                                      ? 'bg-[#0a192f] text-white font-semibold'
                                      : 'text-slate-700 hover:bg-slate-200/60'
                                  }`}
                                >
                                  <PlayCircle
                                    className={`w-3.5 h-3.5 flex-shrink-0 ${
                                      isModSelected && !activeTopic && courseStageMode === 'video'
                                        ? 'text-[#00ff88]'
                                        : 'text-slate-400'
                                    }`}
                                  />
                                  <span className="truncate">
                                    Class {mod.weekNumber} — {mod.title}
                                  </span>
                                </button>
                              )}

                              {/* Week-level PDF Slides & Resources item */}
                              {mod.slideResourceUrl && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedReplay(mod);
                                    setSelectedTopic(null);
                                    setCompletionStatusMsg(null);
                                    setCourseStageMode('pdf');
                                  }}
                                  className={`w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                                    isModSelected && !activeTopic && courseStageMode === 'pdf'
                                      ? 'bg-[#0a192f] text-white font-semibold'
                                      : 'text-slate-700 hover:bg-slate-200/60'
                                  }`}
                                >
                                  <FileText
                                    className={`w-3.5 h-3.5 flex-shrink-0 ${
                                      isModSelected && !activeTopic && courseStageMode === 'pdf'
                                        ? 'text-[#00ff88]'
                                        : 'text-[#00994d]'
                                    }`}
                                  />
                                  <span className="truncate">Week Slides &amp; Resources (PDF)</span>
                                </button>
                              )}

                              {/* Post-Class Quiz directly inside the Course Flow */}
                              {modQuizzes.map((ex) => (
                                <Link
                                  key={ex.id}
                                  to={`/exams/${ex.id}`}
                                  className="w-full flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs text-slate-700 hover:bg-emerald-50 hover:text-[#0a192f]"
                                >
                                  <span className="flex items-center gap-2.5 min-w-0">
                                    <ShieldCheck className="w-3.5 h-3.5 text-[#00994d] flex-shrink-0" />
                                    <span className="truncate font-semibold">{ex.title}</span>
                                  </span>
                                  {ex.attempt && ex.attempt.status !== 'IN_PROGRESS' ? (
                                    <span className="rounded bg-emerald-100 text-emerald-800 px-1.5 py-0.5 text-[10px] font-bold">
                                      {ex.attempt.scorePercent ?? 0}%
                                    </span>
                                  ) : (
                                    <span className="text-[10px] font-bold text-[#00994d]">Quiz</span>
                                  )}
                                </Link>
                              ))}

                              {/* Week Assignments / Projects */}
                              {modAssignments.map((asg) => (
                                <button
                                  key={asg.id}
                                  type="button"
                                  onClick={() => selectView('assignments')}
                                  className="w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs text-slate-700 hover:bg-slate-200/60 cursor-pointer"
                                >
                                  <ClipboardCheck className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                                  <span className="truncate">{asg.title}</span>
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                    {overview.modules.length === 0 && (
                      <div className="p-6 text-center text-xs text-slate-500">
                        Modules will appear here as soon as Week 1 is published.
                      </div>
                    )}
                  </div>
                </div>
                )}

                {/* RIGHT MAIN STAGE: FULL PDF VIEWER OR CLASS REPLAY PLAYER */}
                <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden flex flex-col">
                  {/* Top Content Toolbar (TS Academy / Thinkific Style) */}
                  <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-white">
                    <div className="flex items-center gap-3">
                      {syllabusCollapsed && (
                        <button
                          type="button"
                          onClick={() => setSyllabusCollapsed(false)}
                          className="hidden lg:inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-[#0a192f] hover:border-[#0a192f] cursor-pointer"
                        >
                          <ChevronRight className="w-4 h-4 text-[#00994d]" />
                          Syllabus
                        </button>
                      )}
                      <div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-[#00994d]">
                        {courseStageMode === 'outline'
                          ? `${overview.cohort.code} · Course Outline`
                          : activeTopic && selectedReplay
                            ? `Week ${selectedReplay.weekNumber} · Topic ${activeTopic.orderIndex}`
                            : selectedReplay
                              ? `Week ${selectedReplay.weekNumber} · ${
                                  courseStageMode === 'pdf' && slideUrl
                                    ? 'Slides & Resources'
                                    : 'Class Lesson'
                                }`
                              : 'Course Content'}
                      </div>
                      <h3 className="text-sm sm:text-base font-bold text-[#0a192f]">
                        {courseStageMode === 'outline'
                          ? `${overview.cohort.name} — Course Outline`
                          : activeTopic
                            ? activeTopic.title
                            : selectedReplay
                              ? selectedReplay.title
                              : 'Select a Topic'}
                      </h3>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {courseStageMode !== 'outline' && activeTopic && (
                        <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-[#f8fafc] p-0.5">
                          {activeTopicHasNotesOrImages && (
                            <button
                              type="button"
                              onClick={() => setCourseStageMode('notes')}
                              className={`rounded-md px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                                courseStageMode === 'notes'
                                  ? 'bg-[#0a192f] text-white'
                                  : 'text-slate-600 hover:text-[#0a192f]'
                              }`}
                            >
                              Explanation &amp; Images
                            </button>
                          )}
                          {slideUrl && (
                            <button
                              type="button"
                              onClick={() => setCourseStageMode('pdf')}
                              className={`rounded-md px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                                courseStageMode === 'pdf'
                                  ? 'bg-[#0a192f] text-white'
                                  : 'text-slate-600 hover:text-[#0a192f]'
                              }`}
                            >
                              PDF Slides
                            </button>
                          )}
                          {activeVideoUrl && (
                            <button
                              type="button"
                              onClick={() => setCourseStageMode('video')}
                              className={`rounded-md px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                                courseStageMode === 'video'
                                  ? 'bg-[#0a192f] text-white'
                                  : 'text-slate-600 hover:text-[#0a192f]'
                              }`}
                            >
                              Class Video
                            </button>
                          )}
                        </div>
                      )}
                      {courseStageMode !== 'outline' && !activeTopic && slideUrl && activeVideoUrl && (
                        <button
                          type="button"
                          onClick={() =>
                            setCourseStageMode((m) => (m === 'pdf' ? 'video' : 'pdf'))
                          }
                          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0a192f] hover:border-[#0a192f] cursor-pointer"
                        >
                          {courseStageMode === 'pdf' ? 'Watch Class Video' : 'View PDF Slides'}
                        </button>
                      )}
                      {downloadUrl && (courseStageMode === 'pdf' || courseStageMode === 'outline') && (
                        <a
                          href={downloadUrl}
                          download
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-[#0a192f] hover:border-[#0a192f]"
                        >
                          <Download className="w-3.5 h-3.5 text-[#00994d]" />
                          Download
                        </a>
                      )}
                      {(courseStageMode === 'pdf' || courseStageMode === 'outline') && slideUrl && (
                        <button
                          type="button"
                          onClick={handleFullscreenPdf}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#0a192f] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#00994d] cursor-pointer"
                        >
                          <Maximize2 className="w-3.5 h-3.5 text-[#00ff88]" />
                          Enable fullscreen
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Viewer Body (Smooth transition between Topic Notes/Slide Images, Branded PDF Slides & 48hr Video) */}
                  {courseStageMode === 'notes' && activeTopic ? (
                    <div className="p-6 sm:p-8 bg-white space-y-6 min-h-[480px]">
                      {activeTopicImages.length > 0 && (
                        <div className="space-y-5">
                          {activeTopicImages.map((img, idx) => (
                            <figure
                              key={`${img.url}-${idx}`}
                              className="rounded-2xl border border-slate-200 overflow-hidden bg-[#f8fafc]"
                            >
                              <a
                                href={img.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="Open full resolution image"
                              >
                                <img
                                  src={img.url}
                                  alt={img.caption || `${activeTopic.title} slide ${idx + 1}`}
                                  className="w-full max-h-[540px] object-contain bg-white"
                                />
                              </a>
                              {img.caption && (
                                <figcaption className="px-5 py-3 text-xs text-slate-600 border-t border-slate-200">
                                  {img.caption}
                                </figcaption>
                              )}
                            </figure>
                          ))}
                        </div>
                      )}
                      {activeTopic.content?.trim() && (
                        <div className="max-w-3xl text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                          {activeTopic.content}
                        </div>
                      )}
                    </div>
                  ) : (courseStageMode === 'pdf' || courseStageMode === 'outline') && slideUrl ? (
                    <div
                      ref={pdfContainerRef}
                      className={`bg-[#525659] w-full relative transition-all duration-300 ${
                        syllabusCollapsed || desktopSidebarCollapsed
                          ? 'h-[80vh] min-h-[640px]'
                          : 'h-[74vh] min-h-[560px]'
                      }`}
                    >
                      <iframe
                        src={`${slideUrl}#toolbar=1&navpanes=0&scrollbar=1`}
                        title="Course PDF Viewer"
                        className="w-full h-full border-0"
                      />
                    </div>
                  ) : (
                    <div className="bg-[#0a192f] flex flex-col transition-all duration-300">
                      {activeVideoUrl && activeVideoExpiresAt && (() => {
                        const msLeft = new Date(activeVideoExpiresAt).getTime() - Date.now();
                        if (msLeft <= 0) return null;
                        const hrs = Math.floor(msLeft / 3600000);
                        const mins = Math.floor((msLeft % 3600000) / 60000);
                        return (
                          <div className="bg-[#0c1f3a] border-b border-white/10 px-4 py-2 flex items-center justify-between text-[11px] text-white/85">
                            <span className="inline-flex items-center gap-1.5">
                              <Clock className="w-3.5 h-3.5 text-[#00ff88]" />
                              <span>
                                Class Replay available for{' '}
                                <strong className="text-[#00ff88]">
                                  {hrs}h {mins}m
                                </strong>{' '}
                                (auto-removes after 48 hours; PDF slides &amp; images remain permanently)
                              </span>
                            </span>
                          </div>
                        );
                      })()}

                      <div className="aspect-video w-full flex items-center justify-center bg-black">
                        {activeVideoUrl ? (
                          activeVideoUrl.startsWith('/api/uploads/videos/') ? (
                            <video
                              key={activeVideoUrl}
                              src={activeVideoUrl}
                              controls
                              controlsList="nodownload"
                              playsInline
                              preload="metadata"
                              className="w-full h-full object-contain"
                            />
                          ) : (
                            <iframe
                              src={activeVideoUrl}
                              title={activeTopic?.title || selectedReplay?.title || 'Class Video'}
                              className="w-full h-full border-0"
                              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                              allowFullScreen
                            />
                          )
                        ) : selectedReplay?.zoomJoinUrl ? (
                          <div className="text-center px-6 space-y-3 bg-[#0a192f] w-full h-full flex flex-col items-center justify-center">
                            <div className="text-sm font-bold text-white">{selectedReplay.title}</div>
                            <p className="text-xs text-white/70 max-w-md mx-auto">
                              {selectedReplay.summary}
                            </p>
                            <a
                              href={selectedReplay.zoomJoinUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-2 rounded-xl bg-[#00ff88] px-5 py-2.5 text-xs font-bold text-[#0a192f]"
                            >
                              <Video className="w-4 h-4" />
                              Join Live Class Session
                            </a>
                          </div>
                        ) : (
                          <div className="text-center px-6 space-y-3 bg-[#0a192f] w-full h-full flex flex-col items-center justify-center">
                            <div className="text-sm font-bold text-white">
                              {activeTopic?.title || selectedReplay?.title || 'Select a Topic'}
                            </div>
                            <p className="text-xs text-white/65 max-w-md">
                              {slideUrl
                                ? 'The 48-hour class video replay window has ended. Your branded PDF class slides remain available permanently.'
                                : selectedReplay?.summary ||
                                  'Choose a topic on the left to view slides, diagrams, or class recordings.'}
                            </p>
                            {slideUrl && (
                              <button
                                type="button"
                                onClick={() => setCourseStageMode('pdf')}
                                className="inline-flex items-center gap-1.5 rounded-xl bg-[#00ff88] px-4 py-2 text-xs font-bold text-[#0a192f] cursor-pointer"
                              >
                                <FileText className="w-3.5 h-3.5" />
                                Open PDF Slides
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Bottom Completion & Post-Class Quiz Action Bar */}
                  {courseStageMode !== 'outline' && selectedReplay && (
                    <div className="p-5 border-t border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4 bg-[#f8fafc]">
                      <div className="space-y-1 max-w-md">
                        <p className="text-xs text-slate-600 leading-relaxed">
                          {activeTopic ? `Week ${selectedReplay.weekNumber} · ${activeTopic.title}` : selectedReplay.summary}
                        </p>
                        {completionStatusMsg && (
                          <p
                            className={`text-xs font-semibold ${
                              completionStatusMsg.type === 'error'
                                ? 'text-red-600'
                                : 'text-[#00994d]'
                            }`}
                          >
                            {completionStatusMsg.text}
                          </p>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
                        <button
                          type="button"
                          disabled={markingComplete}
                          onClick={() =>
                            void (activeTopic
                              ? handleToggleTopicComplete(activeTopic.id)
                              : handleToggleModuleComplete(selectedReplay.id))
                          }
                          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold border transition-colors cursor-pointer ${
                            isCurrentItemDone
                              ? 'border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
                              : 'border-[#00994d] bg-[#00994d] text-white hover:bg-[#007d3f]'
                          }`}
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          {markingComplete
                            ? 'Updating...'
                            : isCurrentItemDone
                              ? `Completed (${lessonPercent}% Done)`
                              : activeTopic
                                ? `Mark Topic Complete (${lessonPercent}% Done)`
                                : `Mark Lesson Complete (${lessonPercent}% Done)`}
                        </button>

                        {isCurrentItemDone && activeTopicAssessments.length > 0 ? (
                          activeTopicAssessments.map((ex) => (
                            <Link
                              key={ex.id}
                              to={`/exams/${ex.id}`}
                              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold ${
                                ex.kind === 'TEST'
                                  ? 'bg-[#0a192f] text-[#00ff88] hover:bg-[#1e3a5f]'
                                  : 'border border-[#0a192f] bg-white text-[#0a192f] hover:bg-[#0a192f] hover:text-white'
                              }`}
                            >
                              <ShieldCheck className="w-4 h-4" />
                              {ex.attempt && ex.attempt.status !== 'IN_PROGRESS'
                                ? `Review ${ex.kind === 'TEST' ? 'Test' : 'Quiz'} (${ex.attempt.scorePercent ?? 0}%)`
                                : `Take Topic ${ex.kind === 'TEST' ? 'Test' : 'Quiz'}`}
                            </Link>
                          ))
                        ) : (
                          isCurrentItemDone &&
                          nextQuizForModule && (
                            <Link
                              to={`/exams/${nextQuizForModule.id}`}
                              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0a192f] px-4 py-2.5 text-xs font-bold text-[#00ff88] hover:bg-[#1e3a5f]"
                            >
                              <ShieldCheck className="w-4 h-4" />
                              {nextQuizForModule.attempt &&
                              nextQuizForModule.attempt.status !== 'IN_PROGRESS'
                                ? `Review Quiz (${nextQuizForModule.attempt.scorePercent ?? 0}%)`
                                : 'Take Post-Class Quiz'}
                            </Link>
                          )
                        )}

                        {activeTopic ? (
                          <>
                            {prevTopic && (
                              <button
                                type="button"
                                onClick={() => {
                                  const parentMod = overview.modules.find(
                                    (m) => m.id === prevTopic.moduleId
                                  );
                                  if (parentMod) {
                                    setSelectedReplay(parentMod);
                                    setExpandedWeeks((p) => ({ ...p, [parentMod.id]: true }));
                                  }
                                  setSelectedTopic(prevTopic);
                                  setCompletionStatusMsg(null);
                                  setCourseStageMode(
                                    prevTopic.slideResourceUrl
                                      ? 'pdf'
                                      : prevTopic.content || prevTopic.slideImages?.length
                                        ? 'notes'
                                        : 'video'
                                  );
                                }}
                                className="rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-bold text-[#0a192f] hover:border-[#0a192f] cursor-pointer"
                              >
                                Previous Topic
                              </button>
                            )}
                            {nextTopic && (() => {
                              const canAdvance = isTopicFinished(activeTopic);
                              return (
                                <button
                                  type="button"
                                  disabled={!canAdvance}
                                  onClick={() => {
                                    if (!canAdvance) return;
                                    const parentMod = overview.modules.find(
                                      (m) => m.id === nextTopic.moduleId
                                    );
                                    if (parentMod) {
                                      setSelectedReplay(parentMod);
                                      setExpandedWeeks((p) => ({ ...p, [parentMod.id]: true }));
                                    }
                                    setSelectedTopic(nextTopic);
                                    setCompletionStatusMsg(null);
                                    setCourseStageMode(
                                      nextTopic.slideResourceUrl
                                        ? 'pdf'
                                        : nextTopic.content || nextTopic.slideImages?.length
                                          ? 'notes'
                                          : 'video'
                                    );
                                  }}
                                  className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold transition-colors ${
                                    canAdvance
                                      ? 'bg-[#0a192f] text-white hover:bg-[#00994d] cursor-pointer'
                                      : 'bg-slate-200 text-slate-500 cursor-not-allowed'
                                  }`}
                                  title={
                                    canAdvance
                                      ? 'Proceed to next topic'
                                      : 'Complete this topic (and pass any attached quiz/test) to unlock the next topic'
                                  }
                                >
                                  {!canAdvance && <Lock className="w-3.5 h-3.5" />}
                                  Next Topic
                                </button>
                              );
                            })()}
                          </>
                        ) : (
                          <>
                            {prevMod && (
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedReplay(prevMod);
                                  setSelectedTopic(prevMod.topics?.[0] ?? null);
                                  setExpandedWeeks((p) => ({ ...p, [prevMod.id]: true }));
                                  setCourseStageMode(prevMod.slideResourceUrl ? 'pdf' : 'video');
                                }}
                                className="rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-bold text-[#0a192f] hover:border-[#0a192f] cursor-pointer"
                              >
                                Previous
                              </button>
                            )}
                            {nextMod && (() => {
                              const canAdvanceMod = isWeekFinished(selectedReplay);
                              return (
                                <button
                                  type="button"
                                  disabled={!canAdvanceMod}
                                  onClick={() => {
                                    if (!canAdvanceMod) return;
                                    setSelectedReplay(nextMod);
                                    setSelectedTopic(nextMod.topics?.[0] ?? null);
                                    setExpandedWeeks((p) => ({ ...p, [nextMod.id]: true }));
                                    setCourseStageMode(nextMod.slideResourceUrl ? 'pdf' : 'video');
                                  }}
                                  className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold transition-colors ${
                                    canAdvanceMod
                                      ? 'bg-[#0a192f] text-white hover:bg-[#00994d] cursor-pointer'
                                      : 'bg-slate-200 text-slate-500 cursor-not-allowed'
                                  }`}
                                >
                                  {!canAdvanceMod && <Lock className="w-3.5 h-3.5" />}
                                  Continue
                                </button>
                              );
                            })()}
                          </>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })()}

          {/* ============================================================== */}
          {/* VIEW 4: ASSIGNMENTS, MINI-PROJECTS & FINAL PROJECT PORTAL      */}
          {/* ============================================================== */}
          {activeView === 'assignments' && (
            <div className="space-y-5">
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { key: 'ALL', label: `All (${assignments.length})` },
                    {
                      key: 'ASSIGNMENT',
                      label: `Weekly Assignments (${assignments.filter((a) => !a.type || a.type === 'ASSIGNMENT').length})`,
                    },
                    {
                      key: 'MINI_PROJECT',
                      label: `Mini-Projects (${assignments.filter((a) => a.type === 'MINI_PROJECT').length})`,
                    },
                    {
                      key: 'FINAL_PROJECT',
                      label: `Final Project (${assignments.filter((a) => a.type === 'FINAL_PROJECT').length})`,
                    },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => setAssignmentTypeFilter(f.key)}
                    className={`rounded-xl px-3.5 py-2 text-xs font-bold border transition-colors cursor-pointer ${
                      assignmentTypeFilter === f.key
                        ? 'bg-[#0a192f] text-white border-[#0a192f]'
                        : 'bg-white text-[#0a192f] border-slate-200 hover:border-[#0a192f]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {assignments
                .filter((asg) =>
                  assignmentTypeFilter === 'ALL'
                    ? true
                    : (asg.type || 'ASSIGNMENT') === assignmentTypeFilter
                )
                .map((asg) => {
                const vals = formState[asg.id] || {
                  repoUrl: '',
                  liveUrl: '',
                  documentUrl: '',
                  screenshotUrl: '',
                  studentNotes: '',
                };
                const locked = asg.submission?.status === 'APPROVED';

                return (
                  <div key={asg.id} className="rounded-2xl border border-slate-200 bg-white p-6">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-slate-100">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                              asg.type === 'FINAL_PROJECT'
                                ? 'bg-[#0a192f] text-[#00ff88]'
                                : asg.type === 'MINI_PROJECT'
                                  ? 'bg-blue-100 text-blue-800'
                                  : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {asg.type === 'FINAL_PROJECT'
                              ? 'Final Project'
                              : asg.type === 'MINI_PROJECT'
                                ? 'Mini-Project'
                                : 'Weekly Assignment'}
                          </span>
                          <span className="text-[11px] font-bold uppercase tracking-wider text-[#00994d]">
                            Week {asg.weekNumber} · {asg.moduleTitle}
                          </span>
                        </div>
                        <h3 className="mt-1.5 text-lg font-bold text-[#0a192f]">{asg.title}</h3>
                        <p className="mt-1.5 text-xs sm:text-sm text-slate-600 leading-relaxed">
                          {asg.instructions}
                        </p>
                      </div>
                      <div className="text-left sm:text-right flex-shrink-0">
                        <span
                          className={`inline-block rounded-md px-2.5 py-1 text-[10px] font-bold uppercase ${
                            asg.submission?.status === 'APPROVED'
                              ? 'bg-emerald-100 text-emerald-800'
                              : asg.submission?.status === 'REVISION_REQUIRED'
                                ? 'bg-amber-100 text-amber-900'
                                : asg.submission?.status === 'SUBMITTED'
                                  ? 'bg-blue-100 text-blue-800'
                                  : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {asg.submission ? asg.submission.status.replace('_', ' ') : 'NOT SUBMITTED'}
                        </span>
                        <div className="mt-1.5 text-[11px] text-slate-500">
                          Due: {new Date(asg.deadline).toLocaleDateString()} · Max {asg.maxScore} pts
                        </div>
                        {asg.submission?.score !== null && asg.submission?.score !== undefined && (
                          <div className="mt-1 text-xs font-bold text-[#0a192f]">
                            Score: {asg.submission.score} / {asg.maxScore}
                          </div>
                        )}
                      </div>
                    </div>

                    {asg.submission?.adminFeedback && (
                      <div className="mt-4 rounded-xl border border-slate-200 bg-[#f8fafc] p-4 text-xs">
                        <div className="font-bold uppercase tracking-wider text-[#1e3a5f]">
                          Mentor Feedback
                        </div>
                        <p className="mt-1 text-slate-700 leading-relaxed">
                          {asg.submission.adminFeedback}
                        </p>
                      </div>
                    )}

                    <form
                      onSubmit={(e) => handleAssignmentSubmit(asg.id, e)}
                      className="mt-5 grid sm:grid-cols-3 gap-4"
                    >
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          GitHub Repository URL
                        </label>
                        <input
                          type="url"
                          disabled={locked}
                          value={vals.repoUrl}
                          onChange={(e) =>
                            setFormState((prev) => ({
                              ...prev,
                              [asg.id]: { ...vals, repoUrl: e.target.value },
                            }))
                          }
                          placeholder="https://github.com/..."
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 disabled:bg-slate-100"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Live Deployed URL
                        </label>
                        <input
                          type="url"
                          disabled={locked}
                          value={vals.liveUrl}
                          onChange={(e) =>
                            setFormState((prev) => ({
                              ...prev,
                              [asg.id]: { ...vals, liveUrl: e.target.value },
                            }))
                          }
                          placeholder="https://your-app.vercel.app"
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 disabled:bg-slate-100"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Google Doc / PRD URL
                        </label>
                        <input
                          type="url"
                          disabled={locked}
                          value={vals.documentUrl}
                          onChange={(e) =>
                            setFormState((prev) => ({
                              ...prev,
                              [asg.id]: { ...vals, documentUrl: e.target.value },
                            }))
                          }
                          placeholder="https://docs.google.com/..."
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 disabled:bg-slate-100"
                        />
                      </div>

                      {/* Assignment Screenshot Upload */}
                      <div className="sm:col-span-3 rounded-xl border border-slate-200 bg-[#f8fafc] p-4 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="text-xs font-bold text-[#0a192f] flex items-center gap-1.5">
                              <ImageIcon className="w-3.5 h-3.5 text-[#00994d]" />
                              Upload Screenshot Proof (PNG, JPG, WebP)
                            </div>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                              Attach a screenshot of your completed work — sent directly to your tutor &amp; admin.
                            </p>
                          </div>
                          {!locked && (
                            <label className="inline-flex items-center gap-1.5 rounded-lg bg-[#0a192f] px-3 py-2 text-[11px] font-bold text-white hover:bg-[#00994d] cursor-pointer">
                              <Upload className="w-3.5 h-3.5 text-[#00ff88]" />
                              {uploadingScreenshotId === asg.id
                                ? 'Uploading...'
                                : vals.screenshotUrl
                                  ? 'Replace Screenshot'
                                  : 'Upload Screenshot'}
                              <input
                                type="file"
                                accept="image/png,image/jpeg,image/webp,image/gif"
                                className="sr-only"
                                disabled={uploadingScreenshotId === asg.id}
                                onChange={(e) => {
                                  const f = e.target.files?.[0] ?? null;
                                  e.target.value = '';
                                  if (f) void handleUploadAssignmentScreenshot(asg.id, f);
                                }}
                              />
                            </label>
                          )}
                        </div>
                        {vals.screenshotUrl && (
                          <div className="flex flex-wrap items-center gap-3 rounded-lg border border-emerald-200 bg-white p-2.5">
                            <a
                              href={vals.screenshotUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="block rounded border border-slate-200 overflow-hidden"
                            >
                              <img
                                src={vals.screenshotUrl}
                                alt="Assignment submission screenshot"
                                className="h-20 w-auto object-contain"
                              />
                            </a>
                            <div className="flex-1 min-w-0 text-[11px]">
                              <div className="font-bold text-emerald-800">Screenshot attached</div>
                              <a
                                href={vals.screenshotUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-[#00994d] hover:underline"
                              >
                                View full image
                              </a>
                            </div>
                            {!locked && (
                              <button
                                type="button"
                                onClick={() =>
                                  setFormState((prev) => ({
                                    ...prev,
                                    [asg.id]: { ...vals, screenshotUrl: '' },
                                  }))
                                }
                                className="text-[11px] font-bold text-red-600 hover:underline cursor-pointer"
                              >
                                Remove
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="sm:col-span-3">
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Implementation Notes
                        </label>
                        <textarea
                          rows={2}
                          disabled={locked}
                          value={vals.studentNotes}
                          onChange={(e) =>
                            setFormState((prev) => ({
                              ...prev,
                              [asg.id]: { ...vals, studentNotes: e.target.value },
                            }))
                          }
                          placeholder="Add notes on your submission..."
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 disabled:bg-slate-100"
                        />
                      </div>

                      {!locked && (
                        <div className="sm:col-span-3 flex justify-end">
                          <button
                            type="submit"
                            disabled={submittingId === asg.id}
                            className="rounded-xl bg-[#0a192f] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#00994d] disabled:opacity-60 transition-colors cursor-pointer"
                          >
                            {submittingId === asg.id
                              ? 'Submitting...'
                              : asg.submission
                                ? 'Update & Resubmit'
                                : 'Submit Assignment'}
                          </button>
                        </div>
                      )}
                    </form>
                  </div>
                );
              })}

              {assignments.length === 0 && (
                <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
                  No assignments published for your cohort yet.
                </div>
              )}
            </div>
          )}

          {/* ============================================================== */}
          {/* VIEW 5: PROCTORED EXAMS                                        */}
          {/* ============================================================== */}
          {activeView === 'exams' && (
            <div className="space-y-5">
              <div className="rounded-2xl border border-slate-200 bg-[#0a192f] text-white p-5">
                <div className="text-xs font-bold uppercase tracking-wider text-[#00ff88]">
                  Proctored Assessment Rules
                </div>
                <p className="mt-1 text-xs text-white/80 leading-relaxed">
                  Assessments enforce a server-authoritative countdown timer in fullscreen mode. Switching tabs or exiting fullscreen twice terminates and auto-grades your attempt.
                </p>
              </div>

              <div className="grid md:grid-cols-2 gap-5">
                {assessments.map((exam) => (
                  <div
                    key={exam.id}
                    className="rounded-2xl border border-slate-200 bg-white p-6 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#00994d]">
                          {exam.durationMinutes} Minutes · Pass: {exam.passingScorePercent}%
                        </span>
                        <span className="text-xs font-semibold text-slate-500">
                          {exam.questionCount} Questions
                        </span>
                      </div>
                      <h3 className="mt-2 text-lg font-bold text-[#0a192f]">{exam.title}</h3>
                      <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                        {exam.description}
                      </p>
                    </div>

                    <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                      {exam.attempt && exam.attempt.status !== 'IN_PROGRESS' ? (
                        <div className="w-full flex items-center justify-between gap-2 text-xs">
                          <div>
                            <span
                              className={`inline-block rounded px-2 py-0.5 font-bold uppercase ${
                                exam.attempt.passed
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-red-100 text-red-800'
                              }`}
                            >
                              {exam.attempt.passed ? 'PASSED' : 'NOT PASSED'}
                            </span>
                            <span className="ml-2 font-bold text-[#0a192f]">
                              Score: {exam.attempt.scorePercent ?? 0}%
                            </span>
                          </div>
                          <Link
                            to={`/exams/${exam.id}`}
                            className="rounded-lg border border-[#0a192f] px-3 py-1.5 text-[11px] font-bold text-[#0a192f] hover:bg-[#0a192f] hover:text-white transition-colors"
                          >
                            Review Answers
                          </Link>
                        </div>
                      ) : (
                        <Link
                          to={`/exams/${exam.id}`}
                          className="w-full text-center rounded-xl bg-[#0a192f] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#00994d] transition-colors"
                        >
                          {exam.attempt?.status === 'IN_PROGRESS'
                            ? 'Resume Active Assessment'
                            : 'Start Proctored Assessment'}
                        </Link>
                      )}
                    </div>
                  </div>
                ))}
                {assessments.length === 0 && (
                  <div className="md:col-span-2 rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
                    No assessments published yet.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* VIEW 6: CERTIFICATE VAULT                                      */}
          {/* ============================================================== */}
          {activeView === 'certificate' && overview && (
            <div className="space-y-6">
              <div className="no-print rounded-2xl border border-slate-200 bg-white p-6">
                <h2 className="text-sm font-bold text-[#0a192f]">Graduation Eligibility Checklist</h2>
                <div className="mt-4 grid sm:grid-cols-3 gap-4 text-xs">
                  <div className="rounded-xl border border-slate-200 p-4 flex items-start gap-3">
                    <CheckCircle2
                      className={`w-4 h-4 flex-shrink-0 mt-0.5 ${
                        overview.graduationChecklist.allRequiredAssignmentsApproved
                          ? 'text-emerald-600'
                          : 'text-slate-300'
                      }`}
                    />
                    <div>
                      <div className="font-bold text-[#0a192f]">Required Assignments</div>
                      <div className="text-slate-500 mt-0.5">
                        {overview.graduationChecklist.requiredApprovedCount} of{' '}
                        {overview.graduationChecklist.requiredTotalCount} Approved
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 p-4 flex items-start gap-3">
                    <CheckCircle2
                      className={`w-4 h-4 flex-shrink-0 mt-0.5 ${
                        overview.graduationChecklist.finalAssessmentPassed
                          ? 'text-emerald-600'
                          : 'text-slate-300'
                      }`}
                    />
                    <div>
                      <div className="font-bold text-[#0a192f]">Proctored Assessment</div>
                      <div className="text-slate-500 mt-0.5">
                        {overview.graduationChecklist.finalAssessmentPassed ? 'Passed' : 'Pending'}
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 p-4 flex items-start gap-3">
                    <CheckCircle2
                      className={`w-4 h-4 flex-shrink-0 mt-0.5 ${
                        overview.graduationChecklist.certificateIssued
                          ? 'text-emerald-600'
                          : 'text-slate-300'
                      }`}
                    />
                    <div>
                      <div className="font-bold text-[#0a192f]">Admin Issuance</div>
                      <div className="text-slate-500 mt-0.5">
                        {overview.graduationChecklist.certificateIssued
                          ? 'Certificate Issued'
                          : 'Awaiting Issuance'}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {certificate && !certificate.isRevoked ? (
                <div className="space-y-4">
                  <div className="no-print flex justify-end">
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="inline-flex items-center gap-2 rounded-xl bg-[#0a192f] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#00994d] cursor-pointer"
                    >
                      <Printer className="w-4 h-4" />
                      Print / Save PDF Certificate
                    </button>
                  </div>

                  <div className="print-only-sheet rounded-2xl border-2 border-[#0a192f] bg-white overflow-hidden shadow-md">
                    <div className="bg-[#0a192f] px-8 py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b-4 border-[#00ff88]">
                      <BrandLogo theme="dark" />
                      <div className="text-left sm:text-right">
                        <div className="text-[10px] uppercase tracking-[0.22em] text-white/60">
                          Official Credential Serial
                        </div>
                        <div className="font-mono text-sm font-bold text-[#00ff88]">
                          {certificate.serialNumber}
                        </div>
                      </div>
                    </div>

                    <div className="p-8 sm:p-12 text-center">
                      <div className="text-xs font-bold uppercase tracking-[0.25em] text-[#00994d]">
                        Certificate of Proficiency
                      </div>
                      <p className="mt-4 text-xs uppercase tracking-widest text-slate-500">
                        This certifies that
                      </p>
                      <h2 className="mt-2 text-3xl sm:text-4xl font-bold text-[#0a192f] tracking-tight">
                        {certificate.user.fullName}
                      </h2>
                      <p className="mt-4 max-w-2xl mx-auto text-sm text-slate-600 leading-relaxed">
                        has successfully completed all cohort modules, mentor-graded deliverables, and proctored assessments in{' '}
                        <strong className="text-[#0a192f]">
                          {certificate.user.track.replace(/_/g, ' ')}
                        </strong>{' '}
                        ({certificate.cohort.name}).
                      </p>

                      <div className="mt-6 inline-block rounded-lg border border-slate-200 bg-[#f8fafc] px-5 py-3 text-xs text-slate-700">
                        Verified Project:{' '}
                        <strong className="text-[#0a192f]">{certificate.capstoneTitle}</strong>
                      </div>

                      <div className="mt-10 pt-8 border-t border-slate-200 grid sm:grid-cols-3 gap-6 items-end text-left">
                        <div>
                          <img
                            src="/images/samuel-signature.png"
                            alt="Founder Signature"
                            className="h-12 object-contain mb-2"
                          />
                          <div className="border-t border-slate-300 pt-2">
                            <div className="text-xs font-bold text-[#0a192f]">Samuel Ekunyan</div>
                            <div className="text-[11px] text-slate-500">
                              Lead Developer &amp; Founder, ExtremeSolutions
                            </div>
                          </div>
                        </div>

                        <div className="text-center text-[11px] text-slate-500">
                          <div className="font-semibold text-[#0a192f]">
                            Issued {new Date(certificate.issuedAt).toLocaleDateString()}
                          </div>
                          <div className="mt-1">
                            Cohort:{' '}
                            {new Date(certificate.cohort.startDate).toLocaleDateString()} –{' '}
                            {new Date(certificate.cohort.endDate).toLocaleDateString()}
                          </div>
                          <div className="mt-1">ExtremeSolutions · Registered in Nigeria (CAC)</div>
                        </div>

                        <div className="flex flex-col sm:items-end">
                          <img
                            src={certificate.qrDataUrl}
                            alt="Certificate Verification QR Code"
                            className="w-24 h-24 border border-slate-200 rounded p-1"
                          />
                          <Link
                            to={`/verify/${certificate.serialNumber}`}
                            className="mt-1.5 text-[10px] font-mono text-[#1e3a5f] hover:underline"
                          >
                            academy.extremesolutions.com.ng/verify/{certificate.serialNumber}
                          </Link>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
                  <Award className="w-8 h-8 text-slate-400 mx-auto" />
                  <h3 className="mt-3 text-sm font-bold text-[#0a192f]">
                    Certificate Locked Until Course Completion
                  </h3>
                  {certMissing.length > 0 ? (
                    <ul className="mt-3 max-w-md mx-auto text-left text-xs text-slate-600 space-y-1.5 list-disc pl-5">
                      {certMissing.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-1 text-xs text-slate-500 max-w-md mx-auto">
                      Complete all required assignments, pass your assessment, and settle full tuition to unlock your certificate.
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ============================================================== */}
          {/* VIEW 7: FINANCIAL / TUITION                                    */}
          {/* ============================================================== */}
          {activeView === 'financial' && overview && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5 max-w-2xl">
              <div>
                <h2 className="text-base font-bold text-[#0a192f]">Tuition &amp; Payments</h2>
                <p className="text-xs text-slate-500 mt-0.5">{overview.cohort.name}</p>
              </div>
              <div className="grid grid-cols-3 gap-3 rounded-xl border border-slate-200 bg-[#f8fafc] p-4 text-center">
                <div>
                  <div className="text-[10px] uppercase text-slate-500">Tuition</div>
                  <div className="text-sm font-bold text-[#0a192f] mt-0.5">
                    {formatNgn(overview.billing?.netTuitionNgn ?? 150000)}
                  </div>
                </div>
                <div className="border-x border-slate-200">
                  <div className="text-[10px] uppercase text-slate-500">Paid</div>
                  <div className="text-sm font-bold text-[#00994d] mt-0.5">
                    {formatNgn(overview.billing?.totalPaidNgn ?? 0)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] uppercase text-slate-500">Balance</div>
                  <div className="text-sm font-bold text-[#0a192f] mt-0.5">
                    {formatNgn(overview.billing?.remainingBalanceNgn ?? 0)}
                  </div>
                </div>
              </div>
              <Link
                to="/checkout"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0a192f] px-5 py-3 text-xs font-bold text-white hover:bg-[#00994d]"
              >
                <CreditCard className="w-4 h-4 text-[#00ff88]" />
                {overview.billing?.isFullyPaid
                  ? 'View Payment Receipts'
                  : 'Open Tuition Checkout'}
              </Link>
            </div>
          )}

          {/* ============================================================== */}
          {/* VIEW 8: NOTICEBOARD                                            */}
          {/* ============================================================== */}
          {activeView === 'notices' && overview && (
            <div className="grid lg:grid-cols-[1.6fr_1fr] gap-6">
              <div className="space-y-4">
                {overview.announcements.map((ann) => (
                  <div
                    key={ann.id}
                    className={`rounded-2xl border bg-white p-5 ${
                      ann.priority === 'URGENT'
                        ? 'border-l-4 border-l-red-600 border-slate-200'
                        : 'border-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span
                        className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                          ann.priority === 'URGENT'
                            ? 'bg-red-100 text-red-800'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {ann.priority}
                      </span>
                      <span className="text-xs text-slate-500">
                        {new Date(ann.createdAt).toLocaleDateString()} · {ann.author.fullName}
                      </span>
                    </div>
                    <h3 className="mt-2 text-base font-bold text-[#0a192f]">{ann.title}</h3>
                    <p className="mt-2 text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                      {ann.body}
                    </p>
                  </div>
                ))}
                {overview.announcements.length === 0 && (
                  <div className="rounded-2xl border border-slate-200 bg-white p-6 text-xs text-slate-500">
                    No announcements posted yet.
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4 h-fit">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#00994d]">
                  Cohort Guidelines
                </h3>
                <div className="space-y-3 text-xs text-slate-600 leading-relaxed">
                  <div>
                    <div className="font-bold text-[#0a192f]">1. Grading &amp; Graduation</div>
                    <p className="mt-0.5">
                      Complete required weekly assignments and pass proctored assessments to qualify for certification.
                    </p>
                  </div>
                  <div>
                    <div className="font-bold text-[#0a192f]">2. Live Classes</div>
                    <p className="mt-0.5">
                      Join 5 minutes before WAT start time. Class recordings are uploaded within 12 hours.
                    </p>
                  </div>
                  <div>
                    <div className="font-bold text-[#0a192f]">3. Exam Integrity</div>
                    <p className="mt-0.5">
                      Proctored exams run in fullscreen mode with a 2-violation limit.
                    </p>
                  </div>
                </div>
                {overview.cohort.slackOrDiscordUrl && (
                  <a
                    href={overview.cohort.slackOrDiscordUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0a192f] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#00994d]"
                  >
                    Open Cohort Workspace
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* VIEW 9: ACCOUNT SETTINGS                                       */}
          {/* ============================================================== */}
          {activeView === 'account' && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 max-w-xl space-y-4">
              <h2 className="text-base font-bold text-[#0a192f]">Student Profile</h2>
              <div className="divide-y divide-slate-100 text-xs">
                <div className="py-3 flex justify-between">
                  <span className="text-slate-500">Full Name</span>
                  <span className="font-bold text-[#0a192f]">{user?.fullName}</span>
                </div>
                <div className="py-3 flex justify-between">
                  <span className="text-slate-500">Email</span>
                  <span className="font-bold text-[#0a192f]">{user?.email}</span>
                </div>
                <div className="py-3 flex justify-between">
                  <span className="text-slate-500">Programme Track</span>
                  <span className="font-bold text-[#0a192f]">
                    {user?.track.replace(/_/g, ' ')}
                  </span>
                </div>
                <div className="py-3 flex justify-between">
                  <span className="text-slate-500">Cohort</span>
                  <span className="font-bold text-[#0a192f]">{overview?.cohort.name || '—'}</span>
                </div>
                <div className="py-3 flex justify-between">
                  <span className="text-slate-500">Status</span>
                  <span className="font-bold text-[#00994d]">{user?.enrollmentStatus}</span>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};
