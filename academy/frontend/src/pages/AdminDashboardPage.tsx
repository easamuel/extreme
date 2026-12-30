import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Award,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  CreditCard,
  Download,
  ExternalLink,
  Eye,
  GraduationCap,
  LayoutDashboard,
  Lock,
  LogIn,
  LogOut,
  Mail,
  Maximize2,
  Menu,
  MessageSquare,
  Minimize2,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  ShieldCheck,
  Tag,
  Unlock,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { TRACK_LABELS, Track, useAuth } from '../context/AuthContext';
import { AdminTrackChangePanel } from '../components/AdminTrackChangePanel';
import { AdminScholarshipApplicationsPanel } from '../components/AdminScholarshipApplicationsPanel';
import { AdminPaymentGatewaysPanel } from '../components/AdminPaymentGatewaysPanel';
import { ApiError, apiRequest, formatNgn, uploadClassVideoFile, uploadSlideFile } from '../lib/api';
import { BrandLogo } from '../components/BrandLogo';
import { QuizPreviewModal } from '../components/QuizPreviewModal';
import { StudentProgressionModal } from '../components/StudentProgressionModal';
import { AdminClassGroupsCard, type ClassGroupItem } from '../components/AdminClassGroupsCard';
import { TopicStudioModal, type ModuleTopicItem } from '../components/TopicStudioModal';
import {
  downloadQuizExcelTemplate,
  parseQuizSpreadsheet,
  type ParsedQuizQuestion,
} from '../lib/quizExcel';

interface Metrics {
  totalActiveStudents: number;
  activeEnrolled: number;
  graduatedStudents: number;
  totalRevenueNgn: number;
  pendingSignups: number;
  assignmentReviewBacklog: number;
  cohortPassRatePercent: number;
}

interface TransactionRow {
  id: string;
  paymentReference: string;
  amountPaid: number;
  paymentMethod: string | null;
  status: 'INITIALIZED' | 'PAID' | 'FAILED';
  adminAuditNote: string | null;
  verifiedAt: string | null;
  createdAt: string;
  user: { id: string; fullName: string; email: string; enrollmentStatus: string };
  cohort: { name: string; code: string; tuitionAmountNgn: number };
}

interface SubmissionRow {
  id: string;
  repoUrl: string | null;
  liveUrl: string | null;
  documentUrl: string | null;
  screenshotUrl?: string | null;
  studentNotes: string | null;
  status: 'SUBMITTED' | 'REVISION_REQUIRED' | 'APPROVED';
  score: number | null;
  adminFeedback: string | null;
  user: { id: string; fullName: string; email: string; track: string };
  assignment: {
    id: string;
    title: string;
    maxScore: number;
    module: { weekNumber: number; title: string };
  };
}

interface AdvisorOption {
  id: string;
  fullName: string;
  email: string;
  role: string;
}

interface StudentRow {
  id: string;
  fullName: string;
  email: string;
  phoneNumber: string;
  whatsappNumber: string;
  track: string;
  enrollmentStatus: string;
  cohortId: string | null;
  classGroupId?: string | null;
  isScholarshipSeat?: boolean;
  scholarshipFeeNgn?: number | null;
  classGroup?: {
    id: string;
    name: string;
    scheduleDays: string;
    scheduleTime: string;
    zoomJoinUrl: string | null;
    tutor: { id: string; fullName: string; email: string } | null;
  } | null;
  courseStartDate?: string | null;
  assignedAdvisorId?: string | null;
  assignedAdvisor?: AdvisorOption | null;
  lastLoginAt: string | null;
  cohort: { name: string; code: string } | null;
  _count: { communicationsRecv: number };
}

interface CohortRow {
  id: string;
  name: string;
  code: string;
  track: string;
  tuitionAmountNgn: number;
  plannedWeeks?: number;
  scholarshipSeatLimit?: number;
  scholarshipFeeNgn?: number;
  scholarshipOpen?: boolean;
  paidScholarshipSeats?: number;
  classGroups?: ClassGroupItem[];
  courseOutlineUrl?: string | null;
  modules: Array<{
    id: string;
    weekNumber: number;
    title: string;
    summary?: string;
    scheduledAt?: string | null;
    zoomJoinUrl: string | null;
    replayVideoUrl: string | null;
    slideResourceUrl: string | null;
    isPublished: boolean;
    isLocked?: boolean;
    isCompleted?: boolean;
    topics?: Array<
      ModuleTopicItem & {
        assessments?: Array<{
          id: string;
          title: string;
          kind: 'QUIZ' | 'TEST';
          durationMinutes: number;
          passingScorePercent: number;
        }>;
      }
    >;
    assignments?: Array<{
      id: string;
      type?: 'ASSIGNMENT' | 'MINI_PROJECT' | 'FINAL_PROJECT';
      title: string;
      deadline: string;
      maxScore: number;
      isRequired: boolean;
    }>;
  }>;
  _count?: { students: number; assessments: number };
}

interface AssessmentRow {
  id: string;
  title: string;
  durationMinutes: number;
  passingScorePercent: number;
  maxTabViolations: number;
  cohort: { name: string; code: string };
  _count: { questions: number; attempts: number };
}

interface AttemptAuditRow {
  id: string;
  status: string;
  scorePercent: number | null;
  passed: boolean;
  tabViolationCount: number;
  violationLogsJson: Array<{ violationNumber: number; type: string; timestamp: string }>;
  user: { fullName: string; email: string };
}

interface CertRow {
  id: string;
  serialNumber: string;
  capstoneTitle: string;
  isRevoked: boolean;
  issuedAt: string;
  user: { fullName: string; email: string };
  cohort: { code: string };
}

interface CommLogRow {
  id: string;
  channel: 'EMAIL' | 'WHATSAPP';
  subject: string | null;
  messageBody: string;
  deliveryStatus: string;
  sentAt: string;
  admin: { fullName: string };
}

interface CouponRow {
  id: string;
  code: string;
  description: string | null;
  discountType: 'PERCENTAGE' | 'FIXED_NGN';
  discountValue: number;
  maxUses: number;
  usedCount: number;
  track: string | null;
  expiresAt: string | null;
  isActive: boolean;
  createdAt: string;
}

interface SpecialRequestRow {
  id: string;
  requestedAmountNgn: number;
  reason: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'PAID';
  adminNote: string | null;
  createdAt: string;
  student: { id: string; fullName: string; email: string; phoneNumber: string; track: string };
  cohort: { name: string; code: string; tuitionAmountNgn: number };
  generatedTransaction?: {
    id: string;
    paymentReference: string;
    expectedAmountNgn: number;
    status: string;
  } | null;
}

interface AdminChatSessionRow {
  id: string;
  visitorName: string | null;
  visitorEmail: string | null;
  status: 'AI_ACTIVE' | 'ADMIN_REQUESTED' | 'ADMIN_JOINED' | 'CLOSED';
  lastMessageAt: string;
  user?: { fullName: string; email: string; enrollmentStatus: string } | null;
  messages: Array<{ id: string; senderType: string; senderName: string; body: string; createdAt: string }>;
  _count?: { messages: number };
}

interface TutorRow {
  id: string;
  fullName: string;
  email: string;
  phoneNumber: string;
  status: string;
  lastLoginAt: string | null;
  createdAt: string;
  cohorts: Array<{
    id: string;
    name: string;
    code: string;
    track: string;
    studentCount: number;
    moduleCount: number;
  }>;
}

type AdminTab =
  | 'dashboard'
  | 'ledger'
  | 'paymentGateways'
  | 'chats'
  | 'specialRequests'
  | 'coupons'
  | 'cohorts'
  | 'tutors'
  | 'reviews'
  | 'exams'
  | 'followup';

export const AdminDashboardPage: React.FC = () => {
  const { user, logout, refreshUser } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState<AdminTab>('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [expandedWorkspace, setExpandedWorkspace] = useState(false);
  const [expandedOnboardingModal, setExpandedOnboardingModal] = useState(false);
  const [expandedCommModal, setExpandedCommModal] = useState(false);
  const [impersonatingStudentId, setImpersonatingStudentId] = useState<string | null>(null);
  const [progressionStudent, setProgressionStudent] = useState<{
    id: string;
    fullName: string;
  } | null>(null);
  const [creatingQuiz, setCreatingQuiz] = useState(false);
  const compilerFormRef = useRef<HTMLDivElement | null>(null);
  const scrollToCompilerForm = () => {
    setTimeout(() => {
      compilerFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 40);
  };
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [transactions, setTransactions] = useState<TransactionRow[]>([]);
  const [cohorts, setCohorts] = useState<CohortRow[]>([]);
  const [tutors, setTutors] = useState<TutorRow[]>([]);
  const [inviteTutorForm, setInviteTutorForm] = useState({
    fullName: '',
    email: '',
    phoneNumber: '',
    cohortIds: [] as string[],
  });
  const [invitingTutor, setInvitingTutor] = useState(false);
  const [lastTutorInviteUrl, setLastTutorInviteUrl] = useState('');
  const [submissions, setSubmissions] = useState<SubmissionRow[]>([]);
  const [assessments, setAssessments] = useState<AssessmentRow[]>([]);
  const [selectedAssessmentId, setSelectedAssessmentId] = useState<string>('');
  const [attempts, setAttempts] = useState<AttemptAuditRow[]>([]);
  const [certificates, setCertificates] = useState<CertRow[]>([]);
  const [coupons, setCoupons] = useState<CouponRow[]>([]);
  const [specialRequests, setSpecialRequests] = useState<SpecialRequestRow[]>([]);
  const [specialNotes, setSpecialNotes] = useState<Record<string, string>>({});
  const [chatSessions, setChatSessions] = useState<AdminChatSessionRow[]>([]);
  const [activeChat, setActiveChat] = useState<AdminChatSessionRow | null>(null);
  const [adminChatReply, setAdminChatReply] = useState('');
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [advisors, setAdvisors] = useState<AdvisorOption[]>([]);
  const [onboardingModalStudent, setOnboardingModalStudent] = useState<StudentRow | null>(null);
  const [onboardingForm, setOnboardingForm] = useState({
    courseStartDate: '',
    assignedAdvisorId: '',
    classGroupId: '',
    toTrack: '' as Track | '',
    note: '',
    notifyStudent: true,
  });
  const [savingOnboarding, setSavingOnboarding] = useState(false);
  const [studentFilter, setStudentFilter] = useState<string>('ALL');
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [banner, setBanner] = useState('');
  const [error, setError] = useState('');

  // Manual bank-transfer override state
  const [auditNotes, setAuditNotes] = useState<Record<string, string>>({});

  // Review state
  const [reviewDrafts, setReviewDrafts] = useState<
    Record<string, { score: string; feedback: string }>
  >({});

  // New module form
  const [modForm, setModForm] = useState({
    cohortId: '',
    weekNumber: '1',
    title: '',
    summary: '',
    scheduledAt: '',
    zoomJoinUrl: '',
    replayVideoUrl: '',
    slideResourceUrl: '',
  });

  // Course Compiler sub-tool selector + single selected cohort filter
  const [compilerTool, setCompilerTool] = useState<'module' | 'assignment' | 'quiz' | 'announcement'>('module');
  const [selectedCohortId, setSelectedCohortId] = useState<string>('');
  const [editingModuleId, setEditingModuleId] = useState<string | null>(null);

  // Assignment creation form
  const [asgForm, setAsgForm] = useState({
    cohortId: '',
    moduleId: '',
    type: 'ASSIGNMENT' as 'ASSIGNMENT' | 'MINI_PROJECT' | 'FINAL_PROJECT',
    title: '',
    instructions: '',
    deadline: '',
    maxScore: '100',
    isRequired: true,
  });
  const [uploadingSlide, setUploadingSlide] = useState(false);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [videoUploadStatus, setVideoUploadStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [uploadingOutline, setUploadingOutline] = useState(false);
  const [slideUploadStatus, setSlideUploadStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const slideFileInputRef = useRef<HTMLInputElement | null>(null);
  const videoFileInputRef = useRef<HTMLInputElement | null>(null);
  const outlineFileInputRef = useRef<HTMLInputElement | null>(null);
  const quizExcelInputRef = useRef<HTMLInputElement | null>(null);
  const manageQuizExcelInputRef = useRef<HTMLInputElement | null>(null);

  // Post-Class Quiz / Topic Test creation & Question Builder state
  const [quizForm, setQuizForm] = useState({
    cohortId: '',
    moduleId: '',
    topicId: '',
    kind: 'QUIZ' as 'QUIZ' | 'TEST',
    title: '',
    description: '',
    durationMinutes: '15',
    passingScorePercent: '70',
    maxTabViolations: '2',
  });
  const [activeQuizId, setActiveQuizId] = useState('');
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
  const [importingExcel, setImportingExcel] = useState(false);
  const [showQuizPreview, setShowQuizPreview] = useState(false);
  const [topicStudio, setTopicStudio] = useState<{
    cohortCode: string;
    moduleId: string;
    weekNumber: number;
    moduleTitle: string;
    existingTopic: ModuleTopicItem | null;
    nextOrderIndex: number;
  } | null>(null);
  const [qForm, setQForm] = useState({
    questionText: '',
    codeSnippet: '',
    optionA: '',
    optionB: '',
    optionC: '',
    optionD: '',
    correctOptionIndex: '0',
    points: '10',
  });

  // Announcement creation form
  const [annForm, setAnnForm] = useState({
    cohortId: '',
    title: '',
    body: '',
    priority: 'NORMAL' as 'NORMAL' | 'URGENT',
  });

  // Follow-up drawer state
  const [emailTemplate, setEmailTemplate] = useState<
    'TUITION_REMINDER' | 'MISSING_ASSIGNMENT' | 'CAPSTONE_REVIEW' | 'CUSTOM'
  >('TUITION_REMINDER');
  const [emailSubject, setEmailSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');
  const [waMessage, setWaMessage] = useState(
    'Hello {{name}}, checking in from ExtremeSolutions Academy regarding your cohort progress.'
  );
  const [waLinks, setWaLinks] = useState<
    Array<{ fullName: string; deepLinkUrl: string; mode: string }>
  >([]);
  const [commHistoryStudent, setCommHistoryStudent] = useState<StudentRow | null>(null);
  const [commLogs, setCommLogs] = useState<CommLogRow[]>([]);

  // Certificate issue form
  const [certForm, setCertForm] = useState({
    userId: '',
    cohortId: '',
    capstoneTitle: '',
    capstoneLiveUrl: '',
  });

  // Coupon creation form
  const [couponForm, setCouponForm] = useState({
    code: '',
    description: '',
    discountType: 'PERCENTAGE' as 'PERCENTAGE' | 'FIXED_NGN',
    discountValue: '20',
    maxUses: '50',
    expiresAt: '',
  });

  const loadCore = useCallback(async () => {
    setError('');
    try {
      const [mRes, txRes, cohRes, subRes, exRes, certRes, cpnRes, spRes, chRes, tutRes] = await Promise.all([
        apiRequest<{ metrics: Metrics }>('/admin/metrics'),
        apiRequest<{ transactions: TransactionRow[] }>('/admin/transactions'),
        apiRequest<{ cohorts: CohortRow[] }>('/admin/cohorts'),
        apiRequest<{ submissions: SubmissionRow[] }>('/admin/submissions'),
        apiRequest<{ assessments: AssessmentRow[] }>('/admin/assessments'),
        apiRequest<{ certificates: CertRow[] }>('/admin/certificates'),
        apiRequest<{ coupons: CouponRow[] }>('/admin/coupons'),
        apiRequest<{ requests: SpecialRequestRow[] }>('/admin/special-requests'),
        apiRequest<{ sessions: AdminChatSessionRow[] }>('/admin/chats'),
        apiRequest<{ tutors: TutorRow[] }>('/admin/tutors'),
      ]);
      setMetrics(mRes.metrics);
      setTransactions(txRes.transactions);
      setCohorts(cohRes.cohorts);
      setSubmissions(subRes.submissions);
      setAssessments(exRes.assessments);
      setCertificates(certRes.certificates);
      setCoupons(cpnRes.coupons);
      setSpecialRequests(spRes.requests);
      setChatSessions(chRes.sessions);
      setTutors(tutRes.tutors);
      if (cohRes.cohorts[0]) {
        const firstId = cohRes.cohorts[0].id;
        setSelectedCohortId((prev) => prev || firstId);
        if (!modForm.cohortId) setModForm((f) => ({ ...f, cohortId: firstId }));
        setAsgForm((f) => ({ ...f, cohortId: f.cohortId || firstId }));
        setQuizForm((f) => ({ ...f, cohortId: f.cohortId || firstId }));
        setAnnForm((f) => ({ ...f, cohortId: f.cohortId || firstId }));
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load admin dashboard.');
    }
  }, [modForm.cohortId]);

  const loadStudents = useCallback(async (filter: string) => {
    try {
      const res = await apiRequest<{ students: StudentRow[]; advisors?: AdvisorOption[] }>(
        `/admin/students?filter=${encodeURIComponent(filter)}`
      );
      setStudents(res.students);
      if (Array.isArray(res.advisors)) {
        setAdvisors(res.advisors);
      }
    } catch {
      // handled globally
    }
  }, []);

  const openOnboardingEditor = (st: StudentRow) => {
    const toLocalInput = (iso: string | null | undefined) => {
      if (!iso) return '';
      const d = new Date(iso);
      const pad = (n: number) => String(n).padStart(2, '0');
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    };
    setOnboardingModalStudent(st);
    setExpandedOnboardingModal(false);
    setOnboardingForm({
      courseStartDate: toLocalInput(st.courseStartDate),
      assignedAdvisorId: st.assignedAdvisorId || '',
      classGroupId: st.classGroupId || '',
      toTrack: st.track as Track,
      note: '',
      notifyStudent: true,
    });
  };

  const handleSaveStudentOnboarding = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onboardingModalStudent) return;
    setSavingOnboarding(true);
    setError('');
    try {
      const trackChanged =
        Boolean(onboardingForm.toTrack) && onboardingForm.toTrack !== onboardingModalStudent.track;

      if (trackChanged) {
        await apiRequest(`/admin/students/${onboardingModalStudent.id}/track`, {
          method: 'PATCH',
          body: JSON.stringify({
            toTrack: onboardingForm.toTrack,
            note: onboardingForm.note.trim() || undefined,
            notifyStudent: onboardingForm.notifyStudent,
          }),
        });
      }

      await apiRequest(`/admin/students/${onboardingModalStudent.id}/onboarding`, {
        method: 'PATCH',
        body: JSON.stringify({
          courseStartDate: onboardingForm.courseStartDate
            ? new Date(onboardingForm.courseStartDate).toISOString()
            : null,
          assignedAdvisorId: onboardingForm.assignedAdvisorId || null,
          classGroupId: onboardingForm.classGroupId || null,
          note: onboardingForm.note.trim() || undefined,
          notifyStudent: trackChanged ? false : onboardingForm.notifyStudent,
        }),
      });
      setBanner(
        `Updated ${trackChanged ? 'programme, ' : ''}start date & advisor for ${onboardingModalStudent.fullName}${
          onboardingForm.notifyStudent ? ' and sent email notification.' : '.'
        }`
      );
      setOnboardingModalStudent(null);
      await loadStudents(studentFilter);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to update student onboarding.');
    } finally {
      setSavingOnboarding(false);
    }
  };

  useEffect(() => {
    void loadCore();
  }, [loadCore]);

  useEffect(() => {
    void loadStudents(studentFilter);
  }, [studentFilter, loadStudents]);

  // Real-time live polling for Admin Live Chats (sees every message as users chat)
  useEffect(() => {
    if (tab !== 'chats') return;
    const poll = async () => {
      try {
        const listRes = await apiRequest<{ sessions: AdminChatSessionRow[] }>('/admin/chats');
        setChatSessions(listRes.sessions);
        if (activeChat?.id) {
          const detailRes = await apiRequest<{ session: AdminChatSessionRow }>(
            `/admin/chats/${activeChat.id}`
          );
          setActiveChat(detailRes.session);
        }
      } catch {
        // ignore transient errors
      }
    };
    void poll();
    const interval = window.setInterval(() => void poll(), 3000);
    return () => window.clearInterval(interval);
  }, [tab, activeChat?.id]);

  const openAdminChat = async (sessionId: string) => {
    try {
      const res = await apiRequest<{ session: AdminChatSessionRow }>(`/admin/chats/${sessionId}`);
      setActiveChat(res.session);
    } catch {
      // ignore
    }
  };

  const handleJoinChat = async (sessionId: string) => {
    try {
      const res = await apiRequest<{ session: AdminChatSessionRow }>(
        `/admin/chats/${sessionId}/join`,
        { method: 'POST' }
      );
      setActiveChat(res.session);
      setBanner('You joined the live conversation. AI assistant is paused for this chat.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to join chat.');
    }
  };

  const handleSendAdminChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeChat || !adminChatReply.trim()) return;
    const text = adminChatReply.trim();
    setAdminChatReply('');
    try {
      const res = await apiRequest<{ session: AdminChatSessionRow }>(
        `/admin/chats/${activeChat.id}/message`,
        { method: 'POST', body: JSON.stringify({ body: text }) }
      );
      setActiveChat(res.session);
    } catch (err) {
      setAdminChatReply(text);
      setError(err instanceof ApiError ? err.message : 'Unable to send reply.');
    }
  };

  const handleHandbackToAi = async (sessionId: string) => {
    try {
      const res = await apiRequest<{ session: AdminChatSessionRow }>(
        `/admin/chats/${sessionId}/handback-ai`,
        { method: 'POST' }
      );
      setActiveChat(res.session);
      setBanner('Conversation handed back to the AI Assistant.');
    } catch {
      // ignore
    }
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBanner('');
    try {
      await apiRequest('/admin/coupons', {
        method: 'POST',
        body: JSON.stringify({
          code: couponForm.code.trim().toUpperCase(),
          description: couponForm.description,
          discountType: couponForm.discountType,
          discountValue: Number(couponForm.discountValue),
          maxUses: Number(couponForm.maxUses),
          ...(couponForm.expiresAt
            ? { expiresAt: new Date(couponForm.expiresAt).toISOString() }
            : {}),
        }),
      });
      setBanner(`Coupon "${couponForm.code.trim().toUpperCase()}" created and activated.`);
      setCouponForm({
        code: '',
        description: '',
        discountType: 'PERCENTAGE',
        discountValue: '20',
        maxUses: '50',
        expiresAt: '',
      });
      await loadCore();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to create coupon.');
    }
  };

  const handleReviewSpecialRequest = async (
    requestId: string,
    decision: 'APPROVED' | 'REJECTED'
  ) => {
    setError('');
    setBanner('');
    try {
      await apiRequest(`/admin/special-requests/${requestId}/review`, {
        method: 'POST',
        body: JSON.stringify({
          decision,
          adminNote: specialNotes[requestId] || '',
        }),
      });
      setBanner(
        decision === 'APPROVED'
          ? 'Special request approved! A payment invoice was generated automatically and the student was emailed.'
          : 'Special request disapproved and the student was notified by email.'
      );
      await loadCore();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to review special request.');
    }
  };

  const handleToggleStudentAccess = async (student: StudentRow) => {
    setError('');
    setBanner('');
    try {
      if (student.enrollmentStatus === 'SUSPENDED') {
        const note = window.prompt('Optional note for restoring portal access:', 'Tuition balance verified. Access restored.') ?? '';
        await apiRequest(`/admin/students/${student.id}/unblock`, {
          method: 'POST',
          body: JSON.stringify({ note }),
        });
        setBanner(`Restored portal access for ${student.fullName} and sent email notification.`);
      } else {
        const reason = window.prompt(
          'Enter reason for restricting access (this will be emailed to the student):',
          'Your remaining tuition fee is due. Please settle your balance on the checkout page to restore full portal access.'
        );
        if (!reason || reason.trim().length < 5) return;
        await apiRequest(`/admin/students/${student.id}/block`, {
          method: 'POST',
          body: JSON.stringify({ reason }),
        });
        setBanner(`Restricted portal access for ${student.fullName} and emailed notification.`);
      }
      await loadStudents(studentFilter);
      await loadCore();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to update student access.');
    }
  };

  const handleToggleCoupon = async (couponId: string) => {
    try {
      await apiRequest(`/admin/coupons/${couponId}/toggle`, { method: 'PATCH' });
      await loadCore();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to toggle coupon.');
    }
  };

  const handleManualApprove = async (txId: string) => {
    const note = auditNotes[txId] || '';
    if (note.trim().length < 5) {
      setError('Enter an admin audit note (minimum 5 characters) before approving.');
      return;
    }
    setError('');
    setBanner('');
    try {
      await apiRequest(`/admin/transactions/${txId}/manual-approve`, {
        method: 'POST',
        body: JSON.stringify({ adminAuditNote: note }),
      });
      setBanner('Manual bank-transfer verified. Student account activated.');
      await loadCore();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to approve transaction.');
    }
  };

  const handleEditModuleClick = (
    cohortId: string,
    m: CohortRow['modules'][number]
  ) => {
    setEditingModuleId(m.id);
    setSelectedCohortId(cohortId);
    setCompilerTool('module');
    setModForm({
      cohortId,
      weekNumber: String(m.weekNumber),
      title: m.title,
      summary: m.summary || '',
      scheduledAt: m.scheduledAt ? new Date(m.scheduledAt).toISOString().slice(0, 16) : '',
      zoomJoinUrl: m.zoomJoinUrl || '',
      replayVideoUrl: m.replayVideoUrl || '',
      slideResourceUrl: m.slideResourceUrl || '',
    });
    setBanner(`Editing Week ${m.weekNumber}: ${m.title}. Make your changes or upload a PDF, then click Update Module.`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCreateModule = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBanner('');
    const targetCohortId = modForm.cohortId || selectedCohortId;
    try {
      if (editingModuleId) {
        await apiRequest(`/admin/modules/${editingModuleId}`, {
          method: 'PATCH',
          body: JSON.stringify({
            weekNumber: Number(modForm.weekNumber),
            title: modForm.title,
            summary: modForm.summary,
            scheduledAt: modForm.scheduledAt || '',
            zoomJoinUrl: modForm.zoomJoinUrl || '',
            replayVideoUrl: modForm.replayVideoUrl || '',
            slideResourceUrl: modForm.slideResourceUrl || '',
            isPublished: true,
          }),
        });
        setBanner(`Week ${modForm.weekNumber} ("${modForm.title}") updated cleanly.`);
        setEditingModuleId(null);
      } else {
        await apiRequest('/admin/modules', {
          method: 'POST',
          body: JSON.stringify({
            cohortId: targetCohortId,
            weekNumber: Number(modForm.weekNumber),
            title: modForm.title,
            summary: modForm.summary,
            scheduledAt: modForm.scheduledAt || undefined,
            zoomJoinUrl: modForm.zoomJoinUrl || undefined,
            replayVideoUrl: modForm.replayVideoUrl || undefined,
            slideResourceUrl: modForm.slideResourceUrl || undefined,
            isPublished: true,
          }),
        });
        setBanner(`Week ${modForm.weekNumber} module saved and published to Student Dashboard.`);
      }
      setModForm((f) => ({
        ...f,
        cohortId: targetCohortId,
        weekNumber: String(Number(f.weekNumber) + 1),
        title: '',
        summary: '',
        scheduledAt: '',
        zoomJoinUrl: '',
        replayVideoUrl: '',
        slideResourceUrl: '',
      }));
      await loadCore();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to save module.');
    }
  };

  const handleUploadCourseOutline = async (cohortId: string, file?: File | null) => {
    if (!file || !cohortId) return;
    setUploadingOutline(true);
    setError('');
    setBanner('');
    try {
      const targetCohort = cohorts.find((c) => c.id === cohortId);
      const uploaded = await uploadSlideFile('/admin/uploads/slide', file, {
        title: `${targetCohort?.name || 'Cohort'} — Course Outline`,
        subtitle: `Official Programme Syllabus · ${targetCohort?.code || 'ExtremeSolutions Academy'}`,
      });
      await apiRequest(`/admin/cohorts/${cohortId}/outline`, {
        method: 'PATCH',
        body: JSON.stringify({ courseOutlineUrl: uploaded.url }),
      });
      setBanner(`Course Outline "${uploaded.originalName}" uploaded and published to students.`);
      await loadCore();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to upload course outline.');
    } finally {
      setUploadingOutline(false);
    }
  };

  const handleUploadClassVideo = async (file?: File | null) => {
    if (!file) return;
    setUploadingVideo(true);
    setVideoUploadStatus(null);
    setError('');
    setBanner('');
    try {
      const res = await uploadClassVideoFile('/admin/uploads/video', file);
      setModForm((f) => ({ ...f, replayVideoUrl: res.url }));
      const mb = (res.sizeBytes / (1024 * 1024)).toFixed(1);
      const msg = `Uploaded "${res.originalName}" (${mb} MB). Replay stays live for 48 hours, then auto-deletes leaving only the PDF slides.`;
      setVideoUploadStatus({ type: 'ok', text: msg });
      setBanner(msg);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Unable to upload class video.';
      setVideoUploadStatus({ type: 'err', text: msg });
      setError(msg);
    } finally {
      setUploadingVideo(false);
    }
  };

  const handleUploadSlidePdf = async (file?: File | null) => {
    if (!file) return;
    setUploadingSlide(true);
    setSlideUploadStatus(null);
    setError('');
    setBanner('');
    try {
      const targetCohort = cohorts.find((c) => c.id === (modForm.cohortId || selectedCohortId));
      const res = await uploadSlideFile('/admin/uploads/slide', file, {
        title: modForm.title || undefined,
        subtitle: targetCohort
          ? `Week ${modForm.weekNumber} · ${targetCohort.name}`
          : `Week ${modForm.weekNumber} · ExtremeSolutions Academy`,
      });
      setModForm((f) => ({ ...f, slideResourceUrl: res.url }));
      const msg = `Uploaded "${res.originalName}" (${Math.max(1, Math.round(res.sizeBytes / 1024))} KB). Click Save/Update Module below to attach.`;
      setSlideUploadStatus({ type: 'ok', text: msg });
      setBanner(msg);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Unable to upload slide file.';
      setSlideUploadStatus({ type: 'err', text: msg });
      setError(msg);
    } finally {
      setUploadingSlide(false);
    }
  };

  const handleExcelFileSelected = async (file?: File | null, autoImportToActive = false) => {
    if (!file) return;
    setError('');
    setBanner('');
    try {
      const parsed = await parseQuizSpreadsheet(file);
      if (parsed.questions.length === 0) {
        setError('No valid question rows found in that file. Download our Excel template for exact columns.');
        setStagedExcelQuestions([]);
        return;
      }
      if (autoImportToActive && activeQuizId) {
        setImportingExcel(true);
        try {
          const res = await apiRequest<{ importedCount: number }>(
            `/admin/assessments/${activeQuizId}/questions/bulk`,
            {
              method: 'POST',
              body: JSON.stringify({ questions: parsed.questions }),
            }
          );
          setStagedExcelQuestions([]);
          setBanner(
            `Uploaded & saved ${res.importedCount} question(s) from "${file.name}" directly into this quiz!`
          );
          await loadQuizQuestions(activeQuizId);
          await loadCore();
        } finally {
          setImportingExcel(false);
        }
        return;
      }
      setStagedExcelQuestions(parsed.questions);
      setBanner(
        `Loaded ${parsed.questions.length} question(s) from "${file.name}"${
          parsed.skippedRows > 0 ? ` (${parsed.skippedRows} empty/incomplete row(s) skipped)` : ''
        }. Click "Create & Publish Quiz" to save them.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to parse spreadsheet.');
      setStagedExcelQuestions([]);
    }
  };

  const handleImportStagedQuestions = async () => {
    if (!activeQuizId || stagedExcelQuestions.length === 0) return;
    setImportingExcel(true);
    setError('');
    setBanner('');
    try {
      const res = await apiRequest<{ importedCount: number }>(
        `/admin/assessments/${activeQuizId}/questions/bulk`,
        {
          method: 'POST',
          body: JSON.stringify({ questions: stagedExcelQuestions }),
        }
      );
      setBanner(`Imported ${res.importedCount} question(s) into the quiz.`);
      setStagedExcelQuestions([]);
      await loadQuizQuestions(activeQuizId);
      await loadCore();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Bulk question import failed.');
    } finally {
      setImportingExcel(false);
    }
  };

  const handleCreateAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBanner('');
    try {
      await apiRequest('/admin/assignments', {
        method: 'POST',
        body: JSON.stringify({
          moduleId: asgForm.moduleId,
          type: asgForm.type,
          title: asgForm.title,
          instructions: asgForm.instructions,
          deadline: asgForm.deadline,
          maxScore: Number(asgForm.maxScore || 100),
          isRequired: asgForm.isRequired,
        }),
      });
      setBanner('Deliverable published! Students can now see and submit it on their dashboard.');
      setAsgForm((f) => ({ ...f, title: '', instructions: '', deadline: '' }));
      await loadCore();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to create assignment.');
    }
  };

  const handleDeleteAssignment = async (id: string) => {
    setError('');
    try {
      await apiRequest(`/admin/assignments/${id}`, { method: 'DELETE' });
      setBanner('Assignment deleted.');
      await loadCore();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to delete assignment.');
    }
  };

  const handleDeleteModule = async (id: string) => {
    setError('');
    try {
      await apiRequest(`/admin/modules/${id}`, { method: 'DELETE' });
      setBanner('Module removed.');
      await loadCore();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to delete module.');
    }
  };

  const loadQuizQuestions = async (assessmentId: string) => {
    setActiveQuizId(assessmentId);
    try {
      const res = await apiRequest<{
        questions: Array<{
          id: string;
          questionText: string;
          optionsJson: string[];
          correctOptionIndex: number;
          points: number;
        }>;
      }>(`/admin/assessments/${assessmentId}/questions`);
      setQuizQuestions(res.questions);
    } catch {
      setQuizQuestions([]);
    }
  };

  const handleCreateQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBanner('');
    const targetCohortId = quizForm.cohortId || selectedCohortId || cohorts[0]?.id || '';
    if (!targetCohortId) {
      setError('Please select an Active Cohort first.');
      return;
    }
    setCreatingQuiz(true);
    try {
      const cleanDesc =
        quizForm.description.trim() ||
        (quizForm.kind === 'TEST'
          ? 'Timed topic checkpoint test. Complete all questions before the timer ends.'
          : 'Complete all questions carefully before submitting.');
      const res = await apiRequest<{ assessment: { id: string; title: string } }>(
        '/admin/assessments',
        {
          method: 'POST',
          body: JSON.stringify({
            cohortId: targetCohortId,
            moduleId: quizForm.moduleId || undefined,
            topicId: quizForm.topicId || undefined,
            kind: quizForm.kind,
            title: quizForm.title.trim(),
            description: cleanDesc,
            durationMinutes: Number(quizForm.durationMinutes || 15),
            passingScorePercent: Number(quizForm.passingScorePercent || 70),
            maxTabViolations: Number(quizForm.maxTabViolations || 2),
            isPublished: true,
          }),
        }
      );

      let importedCount = 0;
      if (stagedExcelQuestions.length > 0) {
        const bulkRes = await apiRequest<{ importedCount: number }>(
          `/admin/assessments/${res.assessment.id}/questions/bulk`,
          {
            method: 'POST',
            body: JSON.stringify({ questions: stagedExcelQuestions }),
          }
        );
        importedCount = bulkRes.importedCount;
        setStagedExcelQuestions([]);
      }

      const kindLabel = quizForm.kind === 'TEST' ? 'Test' : 'Quiz';
      setBanner(
        importedCount > 0
          ? `${kindLabel} "${res.assessment.title}" created with ${importedCount} imported question(s)!`
          : `${kindLabel} "${res.assessment.title}" created! Add or upload questions below.`
      );
      setQuizForm((f) => ({ ...f, cohortId: targetCohortId, title: '', description: '' }));
      await loadCore();
      await loadQuizQuestions(res.assessment.id);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to create quiz or test.');
    } finally {
      setCreatingQuiz(false);
    }
  };

  const handleAddQuizQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeQuizId) {
      setError('Create or select a quiz first.');
      return;
    }
    const options = [qForm.optionA, qForm.optionB, qForm.optionC, qForm.optionD]
      .map((s) => s.trim())
      .filter(Boolean);
    if (options.length < 2) {
      setError('Provide at least 2 answer options.');
      return;
    }
    setError('');
    setBanner('');
    try {
      await apiRequest(`/admin/assessments/${activeQuizId}/questions`, {
        method: 'POST',
        body: JSON.stringify({
          questionText: qForm.questionText,
          codeSnippet: qForm.codeSnippet || undefined,
          options,
          correctOptionIndex: Math.min(Number(qForm.correctOptionIndex), options.length - 1),
          points: Number(qForm.points || 10),
          orderIndex: quizQuestions.length,
        }),
      });
      setBanner('Question added to quiz.');
      setQForm({
        questionText: '',
        codeSnippet: '',
        optionA: '',
        optionB: '',
        optionC: '',
        optionD: '',
        correctOptionIndex: '0',
        points: '10',
      });
      await loadQuizQuestions(activeQuizId);
      await loadCore();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to add question.');
    }
  };

  const handleDeleteQuestion = async (questionId: string) => {
    try {
      await apiRequest(`/admin/questions/${questionId}`, { method: 'DELETE' });
      if (activeQuizId) await loadQuizQuestions(activeQuizId);
      await loadCore();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to delete question.');
    }
  };

  const handleDeleteQuiz = async (quizId: string) => {
    setError('');
    setBanner('');
    try {
      await apiRequest(`/admin/assessments/${quizId}`, { method: 'DELETE' });
      if (activeQuizId === quizId) {
        setActiveQuizId('');
        setQuizQuestions([]);
      }
      setBanner('Quiz deleted.');
      await loadCore();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to delete quiz.');
    }
  };

  const handlePostAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBanner('');
    try {
      await apiRequest('/admin/announcements', {
        method: 'POST',
        body: JSON.stringify(annForm),
      });
      setBanner('Announcement published to cohort Student Noticeboard.');
      setAnnForm((f) => ({ ...f, title: '', body: '' }));
      await loadCore();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to post announcement.');
    }
  };

  const handleReviewSubmission = async (
    subId: string,
    status: 'APPROVED' | 'REVISION_REQUIRED'
  ) => {
    const draft = reviewDrafts[subId] || { score: '85', feedback: '' };
    setError('');
    setBanner('');
    try {
      await apiRequest(`/admin/submissions/${subId}/review`, {
        method: 'PATCH',
        body: JSON.stringify({
          status,
          score: Number(draft.score || 0),
          adminFeedback: draft.feedback,
        }),
      });
      setBanner(`Submission marked ${status.replace('_', ' ')}.`);
      await loadCore();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to save review.');
    }
  };

  const loadAttempts = async (assessmentId: string) => {
    setSelectedAssessmentId(assessmentId);
    try {
      const res = await apiRequest<{ attempts: AttemptAuditRow[] }>(
        `/admin/assessments/${assessmentId}/attempts`
      );
      setAttempts(res.attempts);
    } catch {
      setAttempts([]);
    }
  };

  const handleResetAttempt = async (attemptId: string) => {
    try {
      await apiRequest(`/admin/attempts/${attemptId}/reset`, { method: 'POST' });
      setBanner('Exam attempt reset. Student may re-enter the proctored session.');
      if (selectedAssessmentId) await loadAttempts(selectedAssessmentId);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to reset attempt.');
    }
  };

  const handleIssueCertificate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBanner('');
    try {
      await apiRequest('/admin/certificates/issue', {
        method: 'POST',
        body: JSON.stringify(certForm),
      });
      setBanner('Certificate issued and student marked GRADUATED.');
      setCertForm({ userId: '', cohortId: '', capstoneTitle: '', capstoneLiveUrl: '' });
      await loadCore();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to issue certificate.');
    }
  };

  const handleRevokeCertificate = async (certId: string) => {
    try {
      await apiRequest(`/admin/certificates/${certId}/revoke`, {
        method: 'POST',
        body: JSON.stringify({ reason: 'Revoked by Academy Administration' }),
      });
      setBanner('Certificate revoked.');
      await loadCore();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to revoke certificate.');
    }
  };

  const handleDispatchEmail = async () => {
    if (selectedStudentIds.length === 0) {
      setError('Select at least one student to send an email.');
      return;
    }
    setError('');
    setBanner('');
    try {
      const res = await apiRequest<{ dispatchedCount: number }>('/admin/followup/email', {
        method: 'POST',
        body: JSON.stringify({
          studentIds: selectedStudentIds,
          templateId: emailTemplate,
          ...(emailTemplate === 'CUSTOM'
            ? { subject: emailSubject, messageBody: emailBody }
            : {}),
        }),
      });
      setBanner(`Dispatched ${res.dispatchedCount} official academy email(s) and logged outreach.`);
      await loadStudents(studentFilter);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Email dispatch failed.');
    }
  };

  const handleDispatchWhatsApp = async () => {
    if (selectedStudentIds.length === 0) {
      setError('Select at least one student for WhatsApp follow-up.');
      return;
    }
    setError('');
    setBanner('');
    try {
      const res = await apiRequest<{
        dispatchedCount: number;
        results: Array<{ fullName: string; deepLinkUrl: string; mode: string }>;
      }>('/admin/followup/whatsapp', {
        method: 'POST',
        body: JSON.stringify({
          studentIds: selectedStudentIds,
          messageBody: waMessage,
        }),
      });
      setWaLinks(res.results);
      setBanner(`Logged ${res.dispatchedCount} WhatsApp outreach record(s).`);
      await loadStudents(studentFilter);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'WhatsApp dispatch failed.');
    }
  };

  const openCommHistory = async (student: StudentRow) => {
    setCommHistoryStudent(student);
    setExpandedCommModal(false);
    try {
      const res = await apiRequest<{ logs: CommLogRow[] }>(
        `/admin/students/${student.id}/communications`
      );
      setCommLogs(res.logs);
    } catch {
      setCommLogs([]);
    }
  };

  const handleImpersonateStudent = async (st: StudentRow) => {
    setImpersonatingStudentId(st.id);
    setError('');
    try {
      await apiRequest(`/admin/students/${st.id}/impersonate`, { method: 'POST' });
      const impersonatedUser = await refreshUser();
      const targetPath =
        impersonatedUser &&
        (impersonatedUser.enrollmentStatus === 'ACTIVE' ||
          impersonatedUser.enrollmentStatus === 'GRADUATED')
          ? '/dashboard'
          : '/checkout';
      navigate(targetPath);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to log into student account.');
      setImpersonatingStudentId(null);
    }
  };

  const toggleStudentSelection = (id: string) => {
    setSelectedStudentIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleInviteTutor = async (e: React.FormEvent) => {
    e.preventDefault();
    setInvitingTutor(true);
    setError('');
    setBanner('');
    setLastTutorInviteUrl('');
    try {
      const res = await apiRequest<{ inviteSent: boolean; inviteUrl?: string }>(
        '/admin/tutors/invite',
        {
          method: 'POST',
          body: JSON.stringify(inviteTutorForm),
        }
      );
      setBanner(
        res.inviteSent
          ? `Tutor invitation email sent to ${inviteTutorForm.email}.`
          : `Tutor account created for ${inviteTutorForm.email}. Copy the invite link below.`
      );
      if (res.inviteUrl) setLastTutorInviteUrl(res.inviteUrl);
      setInviteTutorForm({ fullName: '', email: '', phoneNumber: '', cohortIds: [] });
      await loadCore();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to invite tutor.');
    } finally {
      setInvitingTutor(false);
    }
  };

  const handleResendTutorInvite = async (tutorId: string) => {
    setError('');
    setBanner('');
    try {
      await apiRequest(`/admin/tutors/${tutorId}/resend-invite`, { method: 'POST' });
      setBanner('Tutor invitation email resent.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to resend tutor invite.');
    }
  };

  const handleToggleTutorCohort = async (tutor: TutorRow, cohortId: string) => {
    const currentIds = tutor.cohorts.map((c) => c.id);
    const nextIds = currentIds.includes(cohortId)
      ? currentIds.filter((id) => id !== cohortId)
      : [...currentIds, cohortId];
    setError('');
    setBanner('');
    try {
      await apiRequest(`/admin/tutors/${tutor.id}/cohorts`, {
        method: 'PATCH',
        body: JSON.stringify({ cohortIds: nextIds }),
      });
      setBanner(`Updated assigned courses for ${tutor.fullName}.`);
      await loadCore();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to update assigned courses.');
    }
  };

  const handleAdminSignOut = async () => {
    await logout();
    navigate('/jj/web/admin');
  };

  const pendingChatsCount = chatSessions.filter((c) => c.status === 'ADMIN_REQUESTED').length;
  const pendingSpecialCount = specialRequests.filter((r) => r.status === 'PENDING').length;
  const pendingTxCount = transactions.filter((t) => t.status === 'INITIALIZED').length;
  const pendingTutorInvites = tutors.filter((t) => t.status === 'INVITE_PENDING').length;
  const totalOpenTasks =
    pendingChatsCount +
    pendingSpecialCount +
    (metrics?.assignmentReviewBacklog ?? 0) +
    pendingTxCount;

  const nowMs = Date.now();
  const active7dCount = students.filter(
    (s) => s.lastLoginAt && nowMs - new Date(s.lastLoginAt).getTime() <= 7 * 86400000
  ).length;
  const inactive8to30Count = students.filter(
    (s) =>
      s.lastLoginAt &&
      nowMs - new Date(s.lastLoginAt).getTime() > 7 * 86400000 &&
      nowMs - new Date(s.lastLoginAt).getTime() <= 30 * 86400000
  ).length;
  const dormantCount = Math.max(0, students.length - active7dCount - inactive8to30Count);

  const adminNavGroups: Array<{
    label: string;
    items: Array<{
      key: AdminTab;
      label: string;
      icon: React.ComponentType<{ className?: string }>;
      badge?: number;
    }>;
  }> = [
    {
      label: 'Main menu',
      items: [{ key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard }],
    },
    {
      label: 'Education',
      items: [
        { key: 'cohorts', label: 'Cohorts & Modules', icon: BookOpen },
        {
          key: 'reviews',
          label: 'Assignments',
          icon: ClipboardCheck,
          badge: metrics?.assignmentReviewBacklog || undefined,
        },
        { key: 'exams', label: 'Exams & Certificates', icon: ShieldCheck },
      ],
    },
    {
      label: 'Users',
      items: [
        { key: 'followup', label: 'Students & Follow-Up', icon: Users },
        {
          key: 'tutors',
          label: 'Tutors & Courses',
          icon: GraduationCap,
          badge: pendingTutorInvites || undefined,
        },
      ],
    },
    {
      label: 'Communications',
      items: [
        {
          key: 'chats',
          label: 'Live Chats',
          icon: MessageSquare,
          badge: pendingChatsCount || undefined,
        },
      ],
    },
    {
      label: 'Financial',
      items: [
        {
          key: 'ledger',
          label: 'Transactions',
          icon: CreditCard,
          badge: pendingTxCount || undefined,
        },
        {
          key: 'specialRequests',
          label: 'Special Requests',
          icon: Mail,
          badge: pendingSpecialCount || undefined,
        },
        {
          key: 'paymentGateways',
          label: 'Payment Gateways',
          icon: ShieldCheck,
        },
      ],
    },
    {
      label: 'Marketing',
      items: [{ key: 'coupons', label: 'Coupons & Scholarships', icon: Tag }],
    },
  ];

  const tabTitles: Record<AdminTab, string> = {
    dashboard: 'Admin Dashboard',
    ledger: 'Financial Ledger',
    paymentGateways: 'Payment Gateways',
    chats: 'Live Support Chats',
    specialRequests: 'Special Payment Requests',
    coupons: 'Coupons & Scholarships',
    cohorts: 'Cohorts & Modules',
    tutors: 'Tutors & Course Assignments',
    reviews: 'Assignment Review Queue',
    exams: 'Exams & Certificates',
    followup: 'Students & Follow-Up',
  };

  const selectAdminTab = (next: AdminTab) => {
    setTab(next);
    setSidebarOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const todayFormatted = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <div className="min-h-screen bg-[#f6f8fb] text-[#0a192f] flex">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#0a192f]/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* ROCKET LMS ADMIN SIDEBAR */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-slate-200 flex flex-col transition-transform duration-200 ${
          sidebarCollapsed ? 'lg:-translate-x-full' : 'lg:translate-x-0'
        } ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}
      >
        <div className="h-16 px-5 border-b border-slate-200 flex items-center justify-between flex-shrink-0">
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
          {adminNavGroups.map((group) => (
            <div key={group.label}>
              <div className="px-3 mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                {group.label}
              </div>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = tab === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => selectAdminTab(item.key)}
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
              onClick={handleAdminSignOut}
              className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold text-slate-600 hover:bg-red-50 hover:text-red-700 cursor-pointer"
            >
              <LogOut className="w-4 h-4 text-slate-400" />
              Sign out
            </button>
          </div>
        </nav>

        <div className="p-3.5 border-t border-slate-200 flex items-center gap-3 flex-shrink-0">
          <div className="w-9 h-9 rounded-full bg-[#0a192f] text-[#00ff88] flex items-center justify-center text-xs font-bold">
            AD
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold text-[#0a192f] truncate">
              {user?.fullName || 'Admin'}
            </div>
            <div className="text-[11px] text-slate-500 truncate">{user?.email}</div>
          </div>
        </div>
      </aside>

      {/* MAIN ADMIN WORKSPACE */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-all duration-200 ${
          sidebarCollapsed ? 'lg:pl-0' : 'lg:pl-64'
        }`}
      >
        <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-200 text-[#0a192f] cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setSidebarCollapsed((c) => !c)}
              className="hidden lg:inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              title={sidebarCollapsed ? 'Show sidebar' : 'Collapse sidebar'}
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="w-4 h-4 text-[#0a192f]" />
              ) : (
                <PanelLeftClose className="w-4 h-4 text-[#0a192f]" />
              )}
              <span>{sidebarCollapsed ? 'Show Menu' : 'Collapse'}</span>
            </button>
            <h1 className="text-sm sm:text-base font-bold text-[#0a192f]">{tabTitles[tab]}</h1>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                setExpandedWorkspace((prev) => {
                  const next = !prev;
                  setSidebarCollapsed(next);
                  return next;
                });
              }}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#0a192f] hover:bg-slate-50 transition-colors cursor-pointer"
              title={expandedWorkspace ? 'Restore standard view' : 'Expand screen'}
            >
              {expandedWorkspace ? (
                <>
                  <Minimize2 className="w-3.5 h-3.5 text-[#00994d]" />
                  Standard View
                </>
              ) : (
                <>
                  <Maximize2 className="w-3.5 h-3.5 text-[#00994d]" />
                  Expand Screen
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => selectAdminTab('tutors')}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg bg-[#0a192f] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#00994d] transition-colors cursor-pointer"
            >
              <GraduationCap className="w-3.5 h-3.5 text-[#00ff88]" />
              Invite Tutor
            </button>
          </div>
        </header>

        <main
          className={`flex-1 px-4 sm:px-6 lg:px-8 py-6 w-full mx-auto space-y-6 ${
            expandedWorkspace || sidebarCollapsed ? 'max-w-none' : 'max-w-[1440px]'
          }`}
        >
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

          {/* TAB 0: ROCKET LMS EXECUTIVE BENTO DASHBOARD */}
          {tab === 'dashboard' && (
            <div className="space-y-6">
              <div>
                <div className="text-xs text-slate-500">{todayFormatted}</div>
                <h2 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-[#0a192f]">
                  Good day, {user?.fullName?.split(' ')[0] || 'Admin'}
                </h2>
                <p className="mt-1 text-xs sm:text-sm text-slate-600">
                  You have {totalOpenTasks} pending item(s) across transactions, special requests,
                  live chats, and assignments.
                </p>

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-slate-400 mr-1">Jump to</span>
                  {(
                    [
                      { key: 'cohorts', label: 'Cohorts' },
                      { key: 'followup', label: 'Students' },
                      { key: 'tutors', label: 'Tutors' },
                      { key: 'reviews', label: 'Assignments' },
                      { key: 'ledger', label: 'Transactions' },
                      { key: 'chats', label: 'Live Chats' },
                    ] as const
                  ).map((j) => (
                    <button
                      key={j.key}
                      type="button"
                      onClick={() => selectAdminTab(j.key)}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#0a192f] hover:border-[#0a192f] transition-colors cursor-pointer"
                    >
                      {j.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* 5-KPI Strip */}
              {metrics && (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                  <div className="rounded-2xl border border-slate-200 bg-white p-4">
                    <div className="text-[11px] text-slate-500">Active students</div>
                    <div className="mt-1.5 text-2xl font-bold text-[#0a192f]">
                      {metrics.totalActiveStudents}
                    </div>
                  </div>
                  <div className="rounded-2xl border border-slate-200 bg-white p-4">
                    <div className="text-[11px] text-slate-500">Revenue collected</div>
                    <div className="mt-1.5 text-2xl font-bold text-[#00994d]">
                      {formatNgn(metrics.totalRevenueNgn)}
                    </div>
                  </div>
                  <div className="rounded-2xl border border-slate-200 bg-white p-4">
                    <div className="text-[11px] text-slate-500">Unpaid signups</div>
                    <div className="mt-1.5 text-2xl font-bold text-[#0a192f]">
                      {metrics.pendingSignups}
                    </div>
                  </div>
                  <div className="rounded-2xl border border-slate-200 bg-white p-4">
                    <div className="text-[11px] text-slate-500">Review backlog</div>
                    <div className="mt-1.5 text-2xl font-bold text-[#0a192f]">
                      {metrics.assignmentReviewBacklog}
                    </div>
                  </div>
                  <div className="rounded-2xl border border-slate-200 bg-white p-4 col-span-2 sm:col-span-1">
                    <div className="text-[11px] text-slate-500">Cohort pass rate</div>
                    <div className="mt-1.5 text-2xl font-bold text-[#0a192f]">
                      {metrics.cohortPassRatePercent}%
                    </div>
                  </div>
                </div>
              )}

              {/* Action Center + Learner Engagement */}
              <div className="grid lg:grid-cols-2 gap-5">
                <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-bold text-[#0a192f]">Action center</h3>
                      <p className="text-xs text-slate-500">
                        {totalOpenTasks} open · waiting for your decision
                      </p>
                    </div>
                  </div>
                  <div className="mt-4 space-y-2">
                    {[
                      {
                        label: 'Special payment requests',
                        sub: 'Below ₦50,000 approval queue',
                        count: pendingSpecialCount,
                        target: 'specialRequests' as AdminTab,
                      },
                      {
                        label: 'Live chats requesting admin',
                        sub: 'Visitors waiting for human advisor',
                        count: pendingChatsCount,
                        target: 'chats' as AdminTab,
                      },
                      {
                        label: 'Assignments to grade',
                        sub: 'Student deliverables awaiting review',
                        count: metrics?.assignmentReviewBacklog ?? 0,
                        target: 'reviews' as AdminTab,
                      },
                      {
                        label: 'Pending / initialized transactions',
                        sub: 'Verify or manually approve transfers',
                        count: pendingTxCount,
                        target: 'ledger' as AdminTab,
                      },
                      {
                        label: 'Tutors with pending invites',
                        sub: 'Invited instructors not yet activated',
                        count: pendingTutorInvites,
                        target: 'tutors' as AdminTab,
                      },
                    ].map((row) => (
                      <button
                        key={row.label}
                        type="button"
                        onClick={() => selectAdminTab(row.target)}
                        className="w-full flex items-center justify-between rounded-xl border border-slate-200 bg-[#f8fafc] px-4 py-3 text-left hover:border-[#0a192f] transition-colors cursor-pointer"
                      >
                        <div>
                          <div className="text-xs font-bold text-[#0a192f]">{row.label}</div>
                          <div className="text-[11px] text-slate-500">{row.sub}</div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                              row.count > 0
                                ? 'bg-[#0a192f] text-[#00ff88]'
                                : 'bg-slate-200 text-slate-600'
                            }`}
                          >
                            {row.count}
                          </span>
                          <ChevronRight className="w-4 h-4 text-slate-400" />
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-sm font-bold text-[#0a192f]">Learner engagement</h3>
                        <p className="text-xs text-slate-500">
                          {students.length} students by last activity
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => selectAdminTab('followup')}
                        className="text-xs font-bold text-[#00994d] hover:underline cursor-pointer"
                      >
                        Follow-Up
                      </button>
                    </div>
                    <div className="mt-5 grid grid-cols-3 gap-3 text-center">
                      <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                        <div className="text-[10px] font-bold uppercase text-emerald-800">
                          Active (7d)
                        </div>
                        <div className="mt-1 text-2xl font-bold text-emerald-900">
                          {active7dCount}
                        </div>
                      </div>
                      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                        <div className="text-[10px] font-bold uppercase text-amber-800">
                          8–30 days
                        </div>
                        <div className="mt-1 text-2xl font-bold text-amber-900">
                          {inactive8to30Count}
                        </div>
                      </div>
                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                        <div className="text-[10px] font-bold uppercase text-slate-600">
                          Dormant
                        </div>
                        <div className="mt-1 text-2xl font-bold text-slate-800">
                          {dormantCount}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between text-xs">
                    <span className="text-slate-500">
                      Tutors active: <strong className="text-[#0a192f]">{tutors.length}</strong> ·
                      Cohorts: <strong className="text-[#0a192f]">{cohorts.length}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => selectAdminTab('tutors')}
                      className="font-bold text-[#00994d] hover:underline cursor-pointer"
                    >
                      Manage Tutors
                    </button>
                  </div>
                </div>
              </div>

              {/* Recent Transactions + Tutors Snapshot */}
              <div className="grid lg:grid-cols-2 gap-5">
                <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-sm font-bold text-[#0a192f]">Recent transactions</h3>
                    <button
                      type="button"
                      onClick={() => selectAdminTab('ledger')}
                      className="text-xs font-bold text-[#00994d] hover:underline cursor-pointer"
                    >
                      Full ledger
                    </button>
                  </div>
                  <div className="divide-y divide-slate-100 text-xs">
                    {transactions.slice(0, 5).map((tx) => (
                      <div key={tx.id} className="py-2.5 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-bold text-[#0a192f] truncate">
                            {tx.user.fullName}
                          </div>
                          <div className="text-[11px] text-slate-500 font-mono">
                            {tx.paymentReference}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-bold text-[#0a192f]">
                            {formatNgn(tx.amountPaid || tx.cohort.tuitionAmountNgn)}
                          </div>
                          <span
                            className={`text-[10px] font-bold uppercase ${
                              tx.status === 'PAID' ? 'text-emerald-700' : 'text-amber-700'
                            }`}
                          >
                            {tx.status}
                          </span>
                        </div>
                      </div>
                    ))}
                    {transactions.length === 0 && (
                      <p className="py-4 text-center text-slate-400">No transactions yet.</p>
                    )}
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-sm font-bold text-[#0a192f]">Instructors &amp; tutors</h3>
                    <button
                      type="button"
                      onClick={() => selectAdminTab('tutors')}
                      className="text-xs font-bold text-[#00994d] hover:underline cursor-pointer"
                    >
                      Invite tutor
                    </button>
                  </div>
                  <div className="divide-y divide-slate-100 text-xs">
                    {tutors.slice(0, 5).map((t) => (
                      <div key={t.id} className="py-2.5 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-bold text-[#0a192f] truncate">{t.fullName}</div>
                          <div className="text-[11px] text-slate-500 truncate">
                            {t.cohorts.length > 0
                              ? t.cohorts.map((c) => c.code).join(', ')
                              : 'No cohort assigned'}
                          </div>
                        </div>
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                            t.status === 'INVITE_PENDING'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {t.status === 'INVITE_PENDING' ? 'Invited' : 'Active'}
                        </span>
                      </div>
                    ))}
                    {tutors.length === 0 && (
                      <p className="py-4 text-center text-slate-400">
                        No tutors invited yet. Click Invite tutor to onboard your first instructor.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

        {/* TAB: PAYMENT GATEWAYS */}
        {tab === 'paymentGateways' && <AdminPaymentGatewaysPanel />}

        {/* TAB 1: FINANCIAL LEDGER */}
        {tab === 'ledger' && (
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h2 className="text-sm font-bold text-[#0a192f] uppercase tracking-wider">
                Payment Transaction Ledger &amp; Manual Override
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#f8fafc] border-b border-slate-200 text-slate-500 uppercase">
                  <tr>
                    <th className="py-3 px-4">Student</th>
                    <th className="py-3 px-4">Reference</th>
                    <th className="py-3 px-4">Amount</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Manual Bank-Transfer Approval</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {transactions.map((tx) => (
                    <tr key={tx.id}>
                      <td className="py-3 px-4">
                        <div className="font-bold text-[#0a192f]">{tx.user.fullName}</div>
                        <div className="text-slate-500">{tx.user.email}</div>
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px]">{tx.paymentReference}</td>
                      <td className="py-3 px-4 font-semibold">
                        {formatNgn(tx.amountPaid || tx.cohort.tuitionAmountNgn)}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                            tx.status === 'PAID'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {tx.status}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        {tx.status !== 'PAID' ? (
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              value={auditNotes[tx.id] || ''}
                              onChange={(e) =>
                                setAuditNotes((prev) => ({ ...prev, [tx.id]: e.target.value }))
                              }
                              placeholder="Bank teller / transfer audit note..."
                              className="rounded border border-slate-300 px-2.5 py-1.5 text-xs w-52"
                            />
                            <button
                              type="button"
                              onClick={() => handleManualApprove(tx.id)}
                              className="rounded bg-[#0c1f3a] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#1e3a5f] cursor-pointer"
                            >
                              Approve
                            </button>
                          </div>
                        ) : (
                          <span className="text-slate-500">
                            {tx.adminAuditNote || tx.paymentMethod || 'Verified via Monnify'}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB: LIVE SUPPORT CHATS (REAL-TIME MONITOR + ADMIN TAKEOVER) */}
        {tab === 'chats' && (
          <div className="space-y-6">
            <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
              <div className="px-4 py-3.5 border-b border-slate-200 bg-[#f8fafc]">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#0a192f]">
                  Active &amp; Recent Conversations ({chatSessions.length})
                </h2>
              </div>
              <div className="divide-y divide-slate-100 max-h-[540px] overflow-y-auto">
                {chatSessions.map((sess) => {
                  const selected = activeChat?.id === sess.id;
                  const preview = sess.messages[0]?.body || 'New conversation';
                  return (
                    <button
                      key={sess.id}
                      type="button"
                      onClick={() => openAdminChat(sess.id)}
                      className={`w-full text-left p-4 transition-colors cursor-pointer ${
                        selected ? 'bg-[#0a192f]/5' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#0a192f] truncate">
                          {sess.user?.fullName || sess.visitorName || 'Visitor'}
                        </span>
                        <span
                          className={`rounded px-2 py-0.5 text-[9px] font-bold uppercase ${
                            sess.status === 'ADMIN_REQUESTED'
                              ? 'bg-red-100 text-red-800'
                              : sess.status === 'ADMIN_JOINED'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {sess.status.replace('_', ' ')}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-500 line-clamp-2">{preview}</p>
                    </button>
                  );
                })}
                {chatSessions.length === 0 && (
                  <div className="p-6 text-center text-xs text-slate-500">
                    No live chats yet. Conversations appear here in real time as visitors chat.
                  </div>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white flex flex-col h-[580px] overflow-hidden">
              {activeChat ? (
                <>
                  <div className="px-5 py-3.5 border-b border-slate-200 bg-[#f8fafc] flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-bold text-[#0a192f]">
                        {activeChat.user?.fullName || activeChat.visitorName || 'Visitor'}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {activeChat.user?.email || activeChat.visitorEmail || 'Guest Visitor'} · Status:{' '}
                        <strong>{activeChat.status.replace('_', ' ')}</strong>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {activeChat.status !== 'ADMIN_JOINED' ? (
                        <button
                          type="button"
                          onClick={() => handleJoinChat(activeChat.id)}
                          className="rounded-lg bg-[#00994d] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#007d3f] cursor-pointer"
                        >
                          Join Chat (Pause AI)
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleHandbackToAi(activeChat.id)}
                          className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          Hand Back to AI
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex-1 overflow-y-auto p-5 space-y-3 bg-[#f8fafc]">
                    {activeChat.messages.map((m) => (
                      <div
                        key={m.id}
                        className={`flex flex-col ${
                          m.senderType === 'ADMIN'
                            ? 'items-end'
                            : m.senderType === 'SYSTEM'
                              ? 'items-center'
                              : 'items-start'
                        }`}
                      >
                        {m.senderType !== 'SYSTEM' && (
                          <span className="text-[10px] font-semibold text-slate-400 mb-1">
                            {m.senderName} ({m.senderType})
                          </span>
                        )}
                        <div
                          className={`max-w-[80%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                            m.senderType === 'ADMIN'
                              ? 'bg-[#00994d] text-white'
                              : m.senderType === 'AI'
                                ? 'bg-[#0a192f] text-white'
                                : m.senderType === 'SYSTEM'
                                  ? 'bg-white border border-slate-200 text-slate-500 text-[11px]'
                                  : 'bg-white border border-slate-200 text-[#0a192f]'
                          }`}
                        >
                          {m.body}
                        </div>
                      </div>
                    ))}
                  </div>

                  <form
                    onSubmit={handleSendAdminChat}
                    className="p-3.5 border-t border-slate-200 bg-white flex items-center gap-2.5"
                  >
                    <input
                      type="text"
                      value={adminChatReply}
                      onChange={(e) => setAdminChatReply(e.target.value)}
                      placeholder="Type a live reply as Admin (auto-joins if not already joined)..."
                      className="flex-1 rounded-lg border border-slate-300 px-3.5 py-2.5 text-xs text-[#0a192f] focus:border-[#00994d] focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="rounded-lg bg-[#0a192f] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#00994d] cursor-pointer"
                    >
                      Send Live Reply
                    </button>
                  </form>
                </>
              ) : (
                <div className="flex-1 flex items-center justify-center text-xs text-slate-500 p-6 text-center">
                  Select any conversation on the left to monitor live messages or join the chat directly.
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB: SPECIAL INITIAL PAYMENT REQUESTS (< NGN 50,000) */}
        {tab === 'specialRequests' && (
          <div className="space-y-4">
            {specialRequests.map((req) => (
              <div key={req.id} className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
                  <div>
                    <div className="text-sm font-bold text-[#0a192f]">
                      {req.student.fullName} ({req.student.email})
                    </div>
                    <div className="text-xs text-slate-500">
                      {req.cohort.name} · Requested Initial Payment:{' '}
                      <strong className="text-[#0a192f]">{formatNgn(req.requestedAmountNgn)}</strong>
                    </div>
                  </div>
                  <span
                    className={`rounded px-2.5 py-1 text-[10px] font-bold uppercase self-start sm:self-auto ${
                      req.status === 'APPROVED' || req.status === 'PAID'
                        ? 'bg-emerald-100 text-emerald-800'
                        : req.status === 'REJECTED'
                          ? 'bg-red-100 text-red-700'
                          : 'bg-amber-100 text-amber-900'
                    }`}
                  >
                    {req.status}
                  </span>
                </div>

                <p className="text-xs text-slate-700 bg-[#f8fafc] rounded-lg p-3.5">
                  <strong>Student Note:</strong> {req.reason}
                </p>

                {req.status === 'PENDING' ? (
                  <div className="grid sm:grid-cols-[1fr_auto] gap-3 items-center">
                    <input
                      type="text"
                      value={specialNotes[req.id] || ''}
                      onChange={(e) =>
                        setSpecialNotes((prev) => ({ ...prev, [req.id]: e.target.value }))
                      }
                      placeholder="Write a message/note to the student (sent via email)..."
                      className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleReviewSpecialRequest(req.id, 'APPROVED')}
                        className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800 cursor-pointer"
                      >
                        Approve &amp; Generate Payment
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReviewSpecialRequest(req.id, 'REJECTED')}
                        className="rounded-lg bg-red-700 px-4 py-2 text-xs font-bold text-white hover:bg-red-800 cursor-pointer"
                      >
                        Disapprove
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="text-xs text-slate-600 flex flex-wrap items-center justify-between gap-2">
                    <span>
                      <strong>Admin Note:</strong> {req.adminNote || 'None'}
                    </span>
                    {req.generatedTransaction && (
                      <span className="font-mono text-[11px] text-[#0a192f]">
                        Invoice: {req.generatedTransaction.paymentReference} (
                        {req.generatedTransaction.status})
                      </span>
                    )}
                  </div>
                )}
              </div>
            ))}
            {specialRequests.length === 0 && (
              <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
                No special payment requests submitted yet.
              </div>
            )}
          </div>
        )}

        {/* TAB: COUPONS & SCHOLARSHIPS */}
        {tab === 'coupons' && (
          <div className="space-y-6">
            <form
              onSubmit={handleCreateCoupon}
              className="rounded-xl border border-slate-200 bg-white p-6 space-y-4"
            >
              <h2 className="text-sm font-bold uppercase tracking-wider text-[#0a192f]">
                Issue New Coupon or Scholarship Code
              </h2>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Coupon Code
                </label>
                <input
                  type="text"
                  required
                  value={couponForm.code}
                  onChange={(e) => setCouponForm((f) => ({ ...f, code: e.target.value }))}
                  placeholder="e.g. ES-SCHOLAR-100 or ES-EARLY-25"
                  className="w-full font-mono uppercase rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Discount Type
                  </label>
                  <select
                    value={couponForm.discountType}
                    onChange={(e) =>
                      setCouponForm((f) => ({
                        ...f,
                        discountType: e.target.value as 'PERCENTAGE' | 'FIXED_NGN',
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  >
                    <option value="PERCENTAGE">Percentage (%)</option>
                    <option value="FIXED_NGN">Fixed Amount (NGN)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {couponForm.discountType === 'PERCENTAGE' ? 'Percent (1–100)' : 'Amount (NGN)'}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={couponForm.discountType === 'PERCENTAGE' ? 100 : 150000}
                    required
                    value={couponForm.discountValue}
                    onChange={(e) => setCouponForm((f) => ({ ...f, discountValue: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Max Redemptions
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={couponForm.maxUses}
                    onChange={(e) => setCouponForm((f) => ({ ...f, maxUses: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Expiry Date (Optional)
                  </label>
                  <input
                    type="date"
                    value={couponForm.expiresAt}
                    onChange={(e) => setCouponForm((f) => ({ ...f, expiresAt: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Internal Description
                </label>
                <input
                  type="text"
                  value={couponForm.description}
                  onChange={(e) => setCouponForm((f) => ({ ...f, description: e.target.value }))}
                  placeholder="e.g. Cohort 01 Founder Scholarship"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <button
                type="submit"
                className="w-full rounded-lg bg-[#0c1f3a] py-2.5 text-xs font-bold text-white hover:bg-[#1e3a5f] cursor-pointer"
              >
                Create Coupon Code
              </button>
            </form>

            <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200">
                <h2 className="text-sm font-bold text-[#0a192f] uppercase tracking-wider">
                  Issued Coupons &amp; Redemptions
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#f8fafc] border-b border-slate-200 text-slate-500 uppercase">
                    <tr>
                      <th className="py-3 px-4">Code</th>
                      <th className="py-3 px-4">Discount</th>
                      <th className="py-3 px-4">Usage</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {coupons.map((cpn) => (
                      <tr key={cpn.id}>
                        <td className="py-3 px-4">
                          <div className="font-mono font-bold text-[#0a192f]">{cpn.code}</div>
                          {cpn.description && (
                            <div className="text-[11px] text-slate-500">{cpn.description}</div>
                          )}
                        </td>
                        <td className="py-3 px-4 font-semibold">
                          {cpn.discountType === 'PERCENTAGE'
                            ? `${cpn.discountValue}% OFF`
                            : `${formatNgn(cpn.discountValue)} OFF`}
                        </td>
                        <td className="py-3 px-4 font-mono">
                          {cpn.usedCount} / {cpn.maxUses}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                              cpn.isActive
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-200 text-slate-700'
                            }`}
                          >
                            {cpn.isActive ? 'ACTIVE' : 'DISABLED'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => handleToggleCoupon(cpn.id)}
                            className="rounded border border-slate-300 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                          >
                            {cpn.isActive ? 'Disable' : 'Activate'}
                          </button>
                        </td>
                      </tr>
                    ))}
                    {coupons.length === 0 && (
                      <tr>
                        <td colSpan={5} className="py-6 text-center text-slate-500">
                          No coupons issued yet. Create your first discount or 100% scholarship code on the left.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: COURSE COMPILER, ASSIGNMENTS, POST-CLASS QUIZZES & ANNOUNCEMENTS */}
        {tab === 'cohorts' && (() => {
          const activeCohort = cohorts.find((c) => c.id === selectedCohortId) || cohorts[0] || null;
          return (
          <div className="space-y-5">
            {/* Clean Top Bar: Stacked Active Cohort Selector + Equal-Width Tool Tabs */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="admin-active-cohort-select"
                    className="text-[11px] font-bold uppercase tracking-wider text-slate-500"
                  >
                    Active Cohort
                  </label>
                  {activeCohort && (
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-slate-500">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[#0a192f]">
                        {activeCohort._count?.students ?? 0} students
                      </span>
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[#0a192f]">
                        {activeCohort.modules.length} modules
                      </span>
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[#0a192f]">
                        {activeCohort._count?.assessments ?? 0} quizzes
                      </span>
                    </div>
                  )}
                </div>
                <select
                  id="admin-active-cohort-select"
                  value={activeCohort?.id || ''}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    const nextC = cohorts.find((c) => c.id === nextId);
                    setSelectedCohortId(nextId);
                    setEditingModuleId(null);
                    setModForm((f) => ({
                      ...f,
                      cohortId: nextId,
                      weekNumber: String((nextC?.modules.length ?? 0) + 1),
                    }));
                    setAsgForm((f) => ({
                      ...f,
                      cohortId: nextId,
                      moduleId: nextC?.modules[0]?.id || '',
                    }));
                    setQuizForm((f) => ({ ...f, cohortId: nextId }));
                    setAnnForm((f) => ({ ...f, cohortId: nextId }));
                  }}
                  className="w-full rounded-xl border border-slate-300 bg-[#f8fafc] px-4 py-2.5 text-sm font-bold text-[#0a192f] focus:border-[#00994d] focus:bg-white focus:outline-none transition-colors"
                >
                  {cohorts.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.code})
                    </option>
                  ))}
                </select>
              </div>

              <div className="pt-3 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(
                  [
                    { key: 'module', label: 'Class Module' },
                    { key: 'assignment', label: 'Assignment / Project' },
                    { key: 'quiz', label: 'Post-Class Quiz' },
                    { key: 'announcement', label: 'Announcement' },
                  ] as const
                ).map((tool) => (
                  <button
                    key={tool.key}
                    type="button"
                    onClick={() => setCompilerTool(tool.key)}
                    className={`w-full rounded-xl px-3.5 py-2.5 text-xs font-bold border text-center transition-all cursor-pointer ${
                      compilerTool === tool.key
                        ? 'bg-[#0a192f] text-white border-[#0a192f] shadow-xs'
                        : 'bg-[#f8fafc] text-slate-700 border-slate-200 hover:border-[#0a192f] hover:text-[#0a192f] hover:bg-white'
                    }`}
                  >
                    {tool.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-6">
              {/* TOP: ACTIVE COMPILER FORM */}
              <div ref={compilerFormRef} className="space-y-5 scroll-mt-20">
                {compilerTool === 'module' && (
                  <form
                    onSubmit={handleCreateModule}
                    className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h2 className="text-sm font-bold text-[#0a192f]">
                          {editingModuleId
                            ? `Edit Week ${modForm.weekNumber} Module`
                            : 'Add Weekly Class Module'}
                        </h2>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {activeCohort?.name}
                        </p>
                      </div>
                      {editingModuleId && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingModuleId(null);
                            setModForm({
                              cohortId: activeCohort?.id || '',
                              weekNumber: String((activeCohort?.modules.length ?? 0) + 1),
                              title: '',
                              summary: '',
                              scheduledAt: '',
                              zoomJoinUrl: '',
                              replayVideoUrl: '',
                              slideResourceUrl: '',
                            });
                          }}
                          className="rounded-lg border border-slate-300 px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:border-[#0a192f] cursor-pointer"
                        >
                          Cancel Edit
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-600 mb-1">
                          Week #
                        </label>
                        <input
                          type="number"
                          min={1}
                          required
                          value={modForm.weekNumber}
                          onChange={(e) => setModForm((f) => ({ ...f, weekNumber: e.target.value }))}
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                        />
                      </div>
                      <div className="col-span-2">
                        <label className="block text-xs font-semibold text-slate-600 mb-1">
                          Class / Module Title
                        </label>
                        <input
                          type="text"
                          required
                          value={modForm.title}
                          onChange={(e) => setModForm((f) => ({ ...f, title: e.target.value }))}
                          placeholder="e.g. REST APIs & Auth Architecture"
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        Lesson Summary
                      </label>
                      <textarea
                        rows={2}
                        required
                        value={modForm.summary}
                        onChange={(e) => setModForm((f) => ({ ...f, summary: e.target.value }))}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                      />
                    </div>
                    <div className="grid sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-600 mb-1">
                          Live Class Date &amp; Time
                        </label>
                        <input
                          type="datetime-local"
                          value={modForm.scheduledAt}
                          onChange={(e) =>
                            setModForm((f) => ({ ...f, scheduledAt: e.target.value }))
                          }
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-600 mb-1">
                          Live Zoom Join URL
                        </label>
                        <input
                          type="url"
                          value={modForm.zoomJoinUrl}
                          onChange={(e) =>
                            setModForm((f) => ({ ...f, zoomJoinUrl: e.target.value }))
                          }
                          placeholder="https://zoom.us/j/..."
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                        />
                      </div>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-[#f8fafc] p-3.5 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <label className="text-xs font-bold text-[#0a192f] block">
                            Class Replay Video (Auto-deletes after 48 hrs)
                          </label>
                          <span className="text-[10px] text-slate-500">
                            Upload MP4/WebM/MOV to VPS or paste an external embed link.
                          </span>
                        </div>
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
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#0a192f] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#00994d] disabled:opacity-60 cursor-pointer"
                        >
                          <Upload className="w-3.5 h-3.5 text-[#00ff88]" />
                          {uploadingVideo ? 'Uploading Video...' : 'Choose & Upload Video'}
                        </button>
                      </div>
                      <input
                        type="text"
                        value={modForm.replayVideoUrl}
                        onChange={(e) =>
                          setModForm((f) => ({ ...f, replayVideoUrl: e.target.value }))
                        }
                        placeholder="Uploaded video path appears here automatically (or paste YouTube/Bunny URL)"
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                      />
                      {videoUploadStatus && (
                        <div
                          className={`rounded-lg px-3 py-2 text-[11px] font-semibold ${
                            videoUploadStatus.type === 'ok'
                              ? 'bg-emerald-50 text-emerald-900 border border-emerald-200'
                              : 'bg-red-50 text-red-700 border border-red-200'
                          }`}
                        >
                          {videoUploadStatus.text}
                        </div>
                      )}
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-[#f8fafc] p-3.5 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="text-xs font-bold text-[#0a192f]">
                          Class Slides / Resources PDF
                        </label>
                        <input
                          ref={slideFileInputRef}
                          type="file"
                          accept="application/pdf,.pdf,.ppt,.pptx"
                          className="sr-only"
                          onChange={(e) => {
                            const picked = e.target.files?.[0] ?? null;
                            e.target.value = '';
                            if (picked) {
                              void handleUploadSlidePdf(picked);
                            }
                          }}
                        />
                        <button
                          type="button"
                          disabled={uploadingSlide}
                          onClick={() => slideFileInputRef.current?.click()}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#00994d] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#007d3f] disabled:opacity-60 cursor-pointer"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          {uploadingSlide ? 'Uploading PDF...' : 'Choose & Upload PDF'}
                        </button>
                      </div>

                      <input
                        type="text"
                        value={modForm.slideResourceUrl}
                        onChange={(e) =>
                          setModForm((f) => ({ ...f, slideResourceUrl: e.target.value }))
                        }
                        placeholder="Uploaded file path appears here automatically (or paste an external link)"
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                      />

                      {slideUploadStatus && (
                        <div
                          className={`rounded-lg px-3 py-2 text-[11px] font-semibold ${
                            slideUploadStatus.type === 'ok'
                              ? 'bg-emerald-50 text-emerald-900 border border-emerald-200'
                              : 'bg-red-50 text-red-700 border border-red-200'
                          }`}
                        >
                          {slideUploadStatus.text}
                        </div>
                      )}

                      {modForm.slideResourceUrl && (
                        <a
                          href={modForm.slideResourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-[#00994d] hover:underline"
                        >
                          Preview attached PDF <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                    <button
                      type="submit"
                      className="w-full rounded-xl bg-[#0a192f] py-2.5 text-xs font-bold text-white hover:bg-[#00994d] cursor-pointer"
                    >
                      {editingModuleId ? 'Update Class Module' : 'Save & Publish Module'}
                    </button>
                  </form>
                )}

                {compilerTool === 'assignment' && (
                  <form
                    onSubmit={handleCreateAssignment}
                    className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4"
                  >
                    <div>
                      <h2 className="text-sm font-bold text-[#0a192f]">
                        Add Assignment to Cohort Module
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Published assignments appear immediately in the Student Dashboard &amp; Assignments portal.
                      </p>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        1. Select Cohort
                      </label>
                      <select
                        value={asgForm.cohortId}
                        onChange={(e) => {
                          const nextCid = e.target.value;
                          const matched = cohorts.find((c) => c.id === nextCid);
                          setAsgForm((f) => ({
                            ...f,
                            cohortId: nextCid,
                            moduleId: matched?.modules[0]?.id || '',
                          }));
                        }}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                      >
                        {cohorts.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.code} — {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        2. Select Week / Module
                      </label>
                      <select
                        required
                        value={asgForm.moduleId}
                        onChange={(e) => setAsgForm((f) => ({ ...f, moduleId: e.target.value }))}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                      >
                        <option value="">-- Choose a published module --</option>
                        {(cohorts.find((c) => c.id === asgForm.cohortId)?.modules || []).map(
                          (m) => (
                            <option key={m.id} value={m.id}>
                              Week {m.weekNumber}: {m.title}
                            </option>
                          )
                        )}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        3. Deliverable Category
                      </label>
                      <select
                        value={asgForm.type}
                        onChange={(e) =>
                          setAsgForm((f) => ({
                            ...f,
                            type: e.target.value as 'ASSIGNMENT' | 'MINI_PROJECT' | 'FINAL_PROJECT',
                          }))
                        }
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-[#0a192f]"
                      >
                        <option value="ASSIGNMENT">Weekly Assignment</option>
                        <option value="MINI_PROJECT">Mini-Project (Mid-Cohort Milestone)</option>
                        <option value="FINAL_PROJECT">Final Project (Overall Graduation Capstone)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        Title
                      </label>
                      <input
                        type="text"
                        required
                        value={asgForm.title}
                        onChange={(e) => setAsgForm((f) => ({ ...f, title: e.target.value }))}
                        placeholder="e.g. Build & Deploy Authentication API"
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        Instructions &amp; Deliverables
                      </label>
                      <textarea
                        rows={3}
                        required
                        value={asgForm.instructions}
                        onChange={(e) =>
                          setAsgForm((f) => ({ ...f, instructions: e.target.value }))
                        }
                        placeholder="Describe what students must build and submit..."
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-600 mb-1">
                          Submission Deadline
                        </label>
                        <input
                          type="datetime-local"
                          required
                          value={asgForm.deadline}
                          onChange={(e) => setAsgForm((f) => ({ ...f, deadline: e.target.value }))}
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-600 mb-1">
                          Max Score
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={1000}
                          required
                          value={asgForm.maxScore}
                          onChange={(e) => setAsgForm((f) => ({ ...f, maxScore: e.target.value }))}
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                        />
                      </div>
                    </div>
                    <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={asgForm.isRequired}
                        onChange={(e) =>
                          setAsgForm((f) => ({ ...f, isRequired: e.target.checked }))
                        }
                      />
                      Required for graduation &amp; certificate unlock
                    </label>
                    <button
                      type="submit"
                      className="w-full rounded-xl bg-[#0a192f] py-2.5 text-xs font-bold text-white hover:bg-[#00994d] cursor-pointer"
                    >
                      Publish Assignment to Cohort
                    </button>
                  </form>
                )}

                {compilerTool === 'quiz' && (
                  <div className="space-y-5">
                    <form
                      onSubmit={handleCreateQuiz}
                      className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3.5"
                    >
                      <div>
                        <h2 className="text-sm font-bold text-[#0a192f]">
                          Create Post-Class Quiz / Test
                        </h2>
                        <p className="text-xs text-slate-500 mt-0.5">
                          For {activeCohort?.name} — create a timed quiz, then add questions below.
                        </p>
                      </div>
                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                            Evaluation Type
                          </label>
                          <select
                            value={quizForm.kind}
                            onChange={(e) =>
                              setQuizForm((f) => ({
                                ...f,
                                kind: e.target.value as 'QUIZ' | 'TEST',
                              }))
                            }
                            className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs font-semibold text-[#0a192f]"
                          >
                            <option value="QUIZ">Topic Quiz</option>
                            <option value="TEST">Topic Test</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                            Linked Topic (Recommended)
                          </label>
                          <select
                            value={quizForm.topicId}
                            onChange={(e) => {
                              const pickedTopicId = e.target.value;
                              const parentMod = activeCohort?.modules.find((m) =>
                                m.topics?.some((t) => t.id === pickedTopicId)
                              );
                              setQuizForm((f) => ({
                                ...f,
                                topicId: pickedTopicId,
                                moduleId: parentMod?.id || f.moduleId,
                              }));
                            }}
                            className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                          >
                            <option value="">-- Whole Week / General --</option>
                            {activeCohort?.modules.flatMap((m) =>
                              (m.topics || []).map((t) => (
                                <option key={t.id} value={t.id}>
                                  Week {m.weekNumber} · Topic {t.orderIndex}: {t.title}
                                </option>
                              ))
                            )}
                          </select>
                        </div>
                      </div>
                      <input
                        type="text"
                        required
                        placeholder="Title (e.g. Week 1 · Topic 1 Quiz or Test)"
                        value={quizForm.title}
                        onChange={(e) => setQuizForm((f) => ({ ...f, title: e.target.value }))}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                      />
                      <textarea
                        rows={2}
                        placeholder="Brief instructions for students (optional — defaults automatically if left blank)..."
                        value={quizForm.description}
                        onChange={(e) =>
                          setQuizForm((f) => ({ ...f, description: e.target.value }))
                        }
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                      />
                      <div className="grid grid-cols-3 gap-2.5">
                        <div>
                          <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                            Duration (min)
                          </label>
                          <input
                            type="number"
                            min={2}
                            max={240}
                            required
                            value={quizForm.durationMinutes}
                            onChange={(e) =>
                              setQuizForm((f) => ({ ...f, durationMinutes: e.target.value }))
                            }
                            className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                            Pass Mark (%)
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={100}
                            required
                            value={quizForm.passingScorePercent}
                            onChange={(e) =>
                              setQuizForm((f) => ({ ...f, passingScorePercent: e.target.value }))
                            }
                            className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                            Max Tab Strikes
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={10}
                            required
                            value={quizForm.maxTabViolations}
                            onChange={(e) =>
                              setQuizForm((f) => ({ ...f, maxTabViolations: e.target.value }))
                            }
                            className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                          />
                        </div>
                      </div>
                      {/* Always-Visible Excel / CSV Bulk Questions Upload directly on Create Quiz */}
                      <div className="rounded-xl border border-slate-200 bg-[#f8fafc] p-3.5 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="text-xs font-bold text-[#0a192f]">
                              Upload Questions via Excel / CSV (Optional)
                            </div>
                            <div className="text-[11px] text-slate-500">
                              Attach an Excel file now to publish quiz + all questions in one step.
                            </div>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={downloadQuizExcelTemplate}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-[11px] font-bold text-[#0a192f] hover:border-[#0a192f] cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" />
                              Excel Template (.xlsx)
                            </button>
                            <button
                              type="button"
                              onClick={() => quizExcelInputRef.current?.click()}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-[#00994d] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#007d3f] cursor-pointer"
                            >
                              <Upload className="w-3.5 h-3.5" />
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
                            if (picked) void handleExcelFileSelected(picked);
                          }}
                        />

                        {stagedExcelQuestions.length > 0 && (
                          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs">
                            <span className="font-bold text-emerald-900">
                              {stagedExcelQuestions.length} question(s) loaded from spreadsheet — will import automatically when you click Create &amp; Publish Quiz.
                            </span>
                            <button
                              type="button"
                              onClick={() => setStagedExcelQuestions([])}
                              className="text-[11px] font-semibold text-red-700 hover:underline cursor-pointer"
                            >
                              Clear
                            </button>
                          </div>
                        )}
                      </div>

                      <button
                        type="submit"
                        disabled={creatingQuiz}
                        className="w-full rounded-xl bg-[#0a192f] py-2.5 text-xs font-bold text-white hover:bg-[#00994d] disabled:opacity-60 cursor-pointer"
                      >
                        {creatingQuiz
                          ? 'Creating & Publishing...'
                          : stagedExcelQuestions.length > 0
                            ? `Create & Publish ${quizForm.kind === 'TEST' ? 'Test' : 'Quiz'} with ${stagedExcelQuestions.length} Questions`
                            : `Create & Publish ${quizForm.kind === 'TEST' ? 'Topic Test' : 'Topic Quiz'}`}
                      </button>
                    </form>

                    {/* Add Questions to Selected Quiz (Single + Excel/CSV Bulk + Preview) */}
                    <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-sm font-bold text-[#0a192f]">
                          Manage &amp; Preview Quiz Questions
                        </h3>
                        {activeQuizId && (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setShowQuizPreview(true)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-[#0a192f] bg-white px-3 py-1.5 text-[11px] font-bold text-[#0a192f] hover:bg-[#0a192f] hover:text-white transition-colors cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              Preview ({quizQuestions.length})
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteQuiz(activeQuizId)}
                              className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-[11px] font-bold text-red-700 hover:bg-red-100 cursor-pointer"
                            >
                              Delete Quiz
                            </button>
                          </div>
                        )}
                      </div>

                      <select
                        value={activeQuizId}
                        onChange={(e) => void loadQuizQuestions(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-[#0a192f]"
                      >
                        <option value="">-- Select Quiz for {activeCohort?.code || 'Cohort'} --</option>
                        {assessments
                          .filter((ex) => !activeCohort || ex.cohort.code === activeCohort.code)
                          .map((ex) => (
                            <option key={ex.id} value={ex.id}>
                              {ex.title} ({ex._count.questions} Qs)
                            </option>
                          ))}
                      </select>

                      {activeQuizId && (
                        <>
                          {/* Bulk Excel / CSV Template Import Strip */}
                          <div className="rounded-xl border border-slate-200 bg-[#f8fafc] p-4 space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <div className="text-xs font-bold text-[#0a192f]">
                                  Bulk Upload via Excel / CSV Template
                                </div>
                                <div className="text-[11px] text-slate-500">
                                  Download our Excel template, fill in multiple questions, and import in one click.
                                </div>
                              </div>
                              <div className="flex flex-wrap gap-2">
                                <button
                                  type="button"
                                  onClick={downloadQuizExcelTemplate}
                                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-[11px] font-bold text-[#0a192f] hover:border-[#0a192f] cursor-pointer"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                  Excel Template (.xlsx)
                                </button>
                                <input
                                  ref={manageQuizExcelInputRef}
                                  type="file"
                                  accept=".xlsx,.xls,.csv"
                                  className="sr-only"
                                  onChange={(e) => {
                                    const picked = e.target.files?.[0] ?? null;
                                    e.target.value = '';
                                    if (picked) void handleExcelFileSelected(picked, true);
                                  }}
                                />
                                <button
                                  type="button"
                                  disabled={importingExcel}
                                  onClick={() => manageQuizExcelInputRef.current?.click()}
                                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0a192f] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#00994d] cursor-pointer"
                                >
                                  <Upload className="w-3.5 h-3.5" />
                                  {importingExcel ? 'Importing...' : 'Upload Excel / CSV'}
                                </button>
                              </div>
                            </div>

                            {stagedExcelQuestions.length > 0 && (
                              <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 space-y-2">
                                <div className="flex items-center justify-between gap-2 text-xs">
                                  <span className="font-bold text-emerald-900">
                                    Ready to import {stagedExcelQuestions.length} question(s)
                                  </span>
                                  <div className="flex gap-2">
                                    <button
                                      type="button"
                                      onClick={() => setStagedExcelQuestions([])}
                                      className="text-[11px] font-semibold text-slate-600 hover:underline cursor-pointer"
                                    >
                                      Cancel
                                    </button>
                                    <button
                                      type="button"
                                      disabled={importingExcel}
                                      onClick={handleImportStagedQuestions}
                                      className="rounded-lg bg-[#00994d] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#007d3f] cursor-pointer"
                                    >
                                      {importingExcel
                                        ? 'Importing...'
                                        : `Import ${stagedExcelQuestions.length} Questions`}
                                    </button>
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>

                          {/* Single Question Form */}
                          <form onSubmit={handleAddQuizQuestion} className="space-y-3 pt-1">
                            <div className="text-xs font-bold text-slate-600">
                              Or Add Single Question
                            </div>
                            <textarea
                              rows={2}
                              required
                              placeholder="Enter question text..."
                              value={qForm.questionText}
                              onChange={(e) =>
                                setQForm((f) => ({ ...f, questionText: e.target.value }))
                              }
                              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                            />
                            <textarea
                              rows={2}
                              placeholder="Optional code snippet..."
                              value={qForm.codeSnippet}
                              onChange={(e) =>
                                setQForm((f) => ({ ...f, codeSnippet: e.target.value }))
                              }
                              className="w-full font-mono rounded-lg border border-slate-300 px-3 py-2 text-xs"
                            />
                            <div className="grid sm:grid-cols-2 gap-2">
                              <input
                                type="text"
                                required
                                placeholder="Option A"
                                value={qForm.optionA}
                                onChange={(e) => setQForm((f) => ({ ...f, optionA: e.target.value }))}
                                className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                              />
                              <input
                                type="text"
                                required
                                placeholder="Option B"
                                value={qForm.optionB}
                                onChange={(e) => setQForm((f) => ({ ...f, optionB: e.target.value }))}
                                className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                              />
                              <input
                                type="text"
                                placeholder="Option C (optional)"
                                value={qForm.optionC}
                                onChange={(e) => setQForm((f) => ({ ...f, optionC: e.target.value }))}
                                className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                              />
                              <input
                                type="text"
                                placeholder="Option D (optional)"
                                value={qForm.optionD}
                                onChange={(e) => setQForm((f) => ({ ...f, optionD: e.target.value }))}
                                className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                              />
                            </div>
                            <div className="grid grid-cols-2 gap-2.5">
                              <div>
                                <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                                  Correct Answer
                                </label>
                                <select
                                  value={qForm.correctOptionIndex}
                                  onChange={(e) =>
                                    setQForm((f) => ({ ...f, correctOptionIndex: e.target.value }))
                                  }
                                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                                >
                                  <option value="0">Option A</option>
                                  <option value="1">Option B</option>
                                  <option value="2">Option C</option>
                                  <option value="3">Option D</option>
                                </select>
                              </div>
                              <div>
                                <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                                  Points
                                </label>
                                <input
                                  type="number"
                                  min={1}
                                  value={qForm.points}
                                  onChange={(e) =>
                                    setQForm((f) => ({ ...f, points: e.target.value }))
                                  }
                                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                                />
                              </div>
                            </div>
                            <button
                              type="submit"
                              className="w-full rounded-xl bg-[#00994d] py-2.5 text-xs font-bold text-white hover:bg-[#007d3f] cursor-pointer"
                            >
                              Add Question ({quizQuestions.length} total)
                            </button>
                          </form>

                          {/* Rich Question Bank Preview */}
                          {quizQuestions.length > 0 && (
                            <div className="pt-4 border-t border-slate-200 space-y-3 max-h-96 overflow-y-auto">
                              {quizQuestions.map((q, idx) => (
                                <div
                                  key={q.id}
                                  className="rounded-xl border border-slate-200 bg-[#f8fafc] p-3.5 text-xs space-y-2"
                                >
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="font-bold text-[#0a192f]">
                                      <span className="text-[#00994d] mr-1">Q{idx + 1}.</span>
                                      {q.questionText}
                                    </div>
                                    <div className="flex items-center gap-2 flex-shrink-0">
                                      <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-bold text-slate-700">
                                        {q.points} pts
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteQuestion(q.id)}
                                        className="text-[10px] font-bold text-red-600 hover:underline cursor-pointer"
                                      >
                                        Remove
                                      </button>
                                    </div>
                                  </div>
                                  {q.codeSnippet && (
                                    <pre className="rounded bg-[#0a192f] text-[#00ff88] p-2 text-[11px] font-mono overflow-x-auto">
                                      <code>{q.codeSnippet}</code>
                                    </pre>
                                  )}
                                  <div className="grid sm:grid-cols-2 gap-1.5">
                                    {q.optionsJson.map((opt, optIdx) => (
                                      <div
                                        key={optIdx}
                                        className={`rounded px-2.5 py-1.5 text-[11px] border ${
                                          optIdx === q.correctOptionIndex
                                            ? 'border-emerald-400 bg-emerald-50 text-emerald-950 font-semibold'
                                            : 'border-slate-200 bg-white text-slate-600'
                                        }`}
                                      >
                                        <strong>{['A', 'B', 'C', 'D'][optIdx] || optIdx + 1}.</strong>{' '}
                                        {opt}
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
                )}

                {compilerTool === 'announcement' && (
                  <form
                    onSubmit={handlePostAnnouncement}
                    className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4"
                  >
                    <h2 className="text-sm font-bold text-[#0a192f]">
                      Post Announcement to Student Noticeboard
                    </h2>
                    <div className="grid grid-cols-2 gap-3">
                      <select
                        value={annForm.cohortId}
                        onChange={(e) => setAnnForm((f) => ({ ...f, cohortId: e.target.value }))}
                        className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                      >
                        {cohorts.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.code} — {c.name}
                          </option>
                        ))}
                      </select>
                      <select
                        value={annForm.priority}
                        onChange={(e) =>
                          setAnnForm((f) => ({
                            ...f,
                            priority: e.target.value as 'NORMAL' | 'URGENT',
                          }))
                        }
                        className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                      >
                        <option value="NORMAL">Normal Priority</option>
                        <option value="URGENT">Urgent Notice</option>
                      </select>
                    </div>
                    <input
                      type="text"
                      required
                      placeholder="Announcement title"
                      value={annForm.title}
                      onChange={(e) => setAnnForm((f) => ({ ...f, title: e.target.value }))}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                    />
                    <textarea
                      rows={3}
                      required
                      placeholder="Write notice for cohort students..."
                      value={annForm.body}
                      onChange={(e) => setAnnForm((f) => ({ ...f, body: e.target.value }))}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                    />
                    <button
                      type="submit"
                      className="w-full rounded-xl bg-[#0a192f] py-2.5 text-xs font-bold text-white hover:bg-[#00994d] cursor-pointer"
                    >
                      Publish Announcement
                    </button>
                  </form>
                )}
              </div>

              {/* RIGHT: SELECTED COHORT SYLLABUS ONLY (ZERO CLUTTER) */}
              <div className="space-y-4">
                {activeCohort && (
                  <div className="rounded-2xl border border-slate-200 bg-white p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                      <div>
                        <span className="text-[10px] font-bold uppercase text-[#00994d]">
                          {activeCohort.code}
                        </span>
                        <h3 className="text-sm font-bold text-[#0a192f]">{activeCohort.name}</h3>
                      </div>
                      <div className="flex items-center gap-2 text-[11px] font-semibold text-slate-600">
                        <span>{activeCohort._count?.students ?? 0} students</span>
                        <span>·</span>
                        <span>{activeCohort.modules.length} modules</span>
                        <span>·</span>
                        <span>{activeCohort._count?.assessments ?? 0} quizzes</span>
                      </div>
                    </div>

                    {/* Course Outline PDF & Planned Weeks Bar */}
                    <div className="mt-3 rounded-xl border border-slate-200 bg-[#f8fafc] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="text-xs font-bold text-[#0a192f]">
                          Course Outline ({activeCohort.plannedWeeks ?? 12} Weeks Total)
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {activeCohort.courseOutlineUrl
                            ? 'Outline PDF uploaded · Student progress calculates against total outline weeks.'
                            : 'Student progress calculates against total outline weeks. Upload Outline PDF below.'}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700">
                          <span>Weeks:</span>
                          <input
                            type="number"
                            min={1}
                            max={52}
                            defaultValue={activeCohort.plannedWeeks ?? 12}
                            key={`${activeCohort.id}-${activeCohort.plannedWeeks ?? 12}`}
                            onBlur={async (e) => {
                              const val = Number(e.target.value);
                              if (!Number.isInteger(val) || val < 1 || val > 52) return;
                              if (val === (activeCohort.plannedWeeks ?? 12)) return;
                              try {
                                await apiRequest(`/admin/cohorts/${activeCohort.id}/outline`, {
                                  method: 'PATCH',
                                  body: JSON.stringify({ plannedWeeks: val }),
                                });
                                setBanner(`Updated ${activeCohort.code} course outline to ${val} weeks.`);
                                await loadCore();
                              } catch {
                                // ignore
                              }
                            }}
                            className="w-12 rounded border border-slate-300 px-1.5 py-0.5 text-center text-xs font-bold text-[#0a192f]"
                          />
                        </label>
                        {activeCohort.courseOutlineUrl && (
                          <a
                            href={activeCohort.courseOutlineUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#0a192f] hover:border-[#0a192f]"
                          >
                            Preview <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                        <input
                          ref={outlineFileInputRef}
                          type="file"
                          accept="application/pdf,.pdf"
                          className="sr-only"
                          onChange={(e) => {
                            const picked = e.target.files?.[0] ?? null;
                            e.target.value = '';
                            if (picked) void handleUploadCourseOutline(activeCohort.id, picked);
                          }}
                        />
                        <button
                          type="button"
                          disabled={uploadingOutline}
                          onClick={() => outlineFileInputRef.current?.click()}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#0a192f] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#00994d] cursor-pointer"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          {uploadingOutline
                            ? 'Uploading...'
                            : activeCohort.courseOutlineUrl
                              ? 'Replace Outline PDF'
                              : 'Upload Outline PDF'}
                        </button>
                      </div>
                    </div>

                    <div className="mt-4">
                      <AdminClassGroupsCard
                        key={activeCohort.id}
                        cohort={activeCohort}
                        advisors={advisors}
                        onRefresh={loadCore}
                        onNotice={(msg) => setBanner(msg)}
                        onError={(msg) => setError(msg)}
                      />
                    </div>

                    <div className="mt-3 space-y-2.5">
                      {activeCohort.modules.map((m) => (
                        <div
                          key={m.id}
                          className={`rounded-xl border p-3.5 text-xs space-y-2 ${
                            editingModuleId === m.id
                              ? 'border-[#00994d] bg-emerald-50/40'
                              : 'border-slate-200 bg-[#f8fafc]'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <strong className="text-[#0a192f]">Week {m.weekNumber}:</strong>{' '}
                              <span className="font-semibold text-[#0a192f]">{m.title}</span>
                              <div className="mt-0.5 flex flex-wrap gap-2 text-[10px] text-slate-500">
                                {m.slideResourceUrl && (
                                  <span className="text-[#00994d] font-semibold">PDF Slides Attached</span>
                                )}
                                {m.replayVideoUrl && <span>Replay Ready</span>}
                                {m.zoomJoinUrl && <span>Zoom Link Set</span>}
                              </div>
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                onClick={async () => {
                                  setError('');
                                  try {
                                    await apiRequest(`/admin/modules/${m.id}/status`, {
                                      method: 'PATCH',
                                      body: JSON.stringify({ isLocked: !m.isLocked }),
                                    });
                                    setBanner(
                                      `Week ${m.weekNumber} ${m.isLocked ? 'unlocked' : 'locked'} for this cohort.`
                                    );
                                    await loadCore();
                                  } catch (err) {
                                    setError(
                                      err instanceof ApiError
                                        ? err.message
                                        : 'Unable to update week lock status.'
                                    );
                                  }
                                }}
                                className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-bold border cursor-pointer ${
                                  m.isLocked
                                    ? 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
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
                                    await apiRequest(`/admin/modules/${m.id}/status`, {
                                      method: 'PATCH',
                                      body: JSON.stringify({ isCompleted: !m.isCompleted }),
                                    });
                                    setBanner(
                                      `Week ${m.weekNumber} marked ${m.isCompleted ? 'In Progress' : 'Completed'} for this cohort.`
                                    );
                                    await loadCore();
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
                                    ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                                    : 'border border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
                                }`}
                              >
                                <CheckCircle2 className="w-3 h-3" />
                                {m.isCompleted ? 'Completed' : 'Mark Done'}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setTopicStudio({
                                    cohortCode: activeCohort.code,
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
                                  handleEditModuleClick(activeCohort.id, m);
                                  scrollToCompilerForm();
                                }}
                                className="rounded border border-[#0a192f] bg-white px-2.5 py-0.5 text-[10px] font-bold text-[#0a192f] hover:bg-[#0a192f] hover:text-white cursor-pointer"
                              >
                                Edit Week
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setAsgForm((f) => ({
                                    ...f,
                                    cohortId: activeCohort.id,
                                    moduleId: m.id,
                                  }));
                                  setCompilerTool('assignment');
                                  setBanner(
                                    `Ready to add an Assignment / Project for Week ${m.weekNumber}: ${m.title}.`
                                  );
                                  scrollToCompilerForm();
                                }}
                                className="rounded bg-[#0a192f] px-2 py-0.5 text-[10px] font-bold text-white hover:bg-[#00994d] cursor-pointer"
                              >
                                + Task
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setQuizForm((f) => ({
                                    ...f,
                                    cohortId: activeCohort.id,
                                    moduleId: m.id,
                                    topicId: '',
                                    kind: 'QUIZ',
                                    title: `Week ${m.weekNumber} Quiz — ${m.title}`,
                                    description:
                                      f.description ||
                                      'Complete all questions carefully before submitting.',
                                  }));
                                  setCompilerTool('quiz');
                                  setBanner(
                                    `Ready to create Week ${m.weekNumber} Quiz — upload your Excel file below and click Create & Publish.`
                                  );
                                  scrollToCompilerForm();
                                }}
                                className="rounded border border-[#00994d] bg-white px-2 py-0.5 text-[10px] font-bold text-[#00994d] hover:bg-emerald-50 cursor-pointer"
                              >
                                + Quiz
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteModule(m.id)}
                                className="text-[10px] font-bold text-red-600 hover:underline px-1 cursor-pointer"
                              >
                                Delete
                              </button>
                            </div>
                          </div>

                          {/* Topics inside this Week */}
                          <div className="pl-3 border-l-2 border-[#0a192f]/20 space-y-1.5">
                            {m.topics && m.topics.length > 0 ? (
                              m.topics.map((topic) => {
                                const imgCount = Array.isArray(topic.slideImagesJson)
                                  ? topic.slideImagesJson.length
                                  : 0;
                                return (
                                  <div
                                    key={topic.id}
                                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-[11px]"
                                  >
                                    <div className="min-w-0">
                                      <span className="font-bold text-[#00994d] mr-1.5">
                                        Topic {topic.orderIndex}:
                                      </span>
                                      <span className="font-semibold text-[#0a192f]">
                                        {topic.title}
                                      </span>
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
                                      <div className="mt-0.5 flex flex-wrap gap-1.5 text-[10px] text-slate-500">
                                        {topic.slideResourceUrl && (
                                          <span className="text-[#00994d] font-semibold">PDF Slide</span>
                                        )}
                                        {imgCount > 0 && (
                                          <span className="text-[#0a192f] font-semibold">
                                            {imgCount} Slide {imgCount === 1 ? 'Image' : 'Images'}
                                          </span>
                                        )}
                                        {topic.videoUrl && <span>Video Attached</span>}
                                        {topic.assessments?.map((ex) => (
                                          <span
                                            key={ex.id}
                                            className={`rounded px-1.5 py-0.5 font-bold ${
                                              ex.kind === 'TEST'
                                                ? 'bg-[#0a192f] text-[#00ff88]'
                                                : 'bg-emerald-100 text-emerald-800'
                                            }`}
                                          >
                                            {ex.kind === 'TEST' ? 'Test' : 'Quiz'}
                                          </span>
                                        ))}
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
                                            await apiRequest(`/admin/topics/${topic.id}/status`, {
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
                                            await loadCore();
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
                                            className="inline-flex items-center gap-1 rounded border border-slate-300 bg-[#f8fafc] px-1.5 py-0.5 text-[10px]"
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
                                            <span className="font-bold text-[#0a192f]">
                                              {doneSec}
                                            </span>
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
                                              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 15, 20].map(
                                                (n) => (
                                                  <option key={n} value={n}>
                                                    {n}
                                                  </option>
                                                )
                                              )}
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
                                            await apiRequest(`/admin/topics/${topic.id}/status`, {
                                              method: 'PATCH',
                                              body: JSON.stringify({ isLocked: !topic.isLocked }),
                                            });
                                            setBanner(
                                              `Topic "${topic.title}" ${topic.isLocked ? 'unlocked' : 'locked'} for this cohort.`
                                            );
                                            await loadCore();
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
                                            ? 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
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
                                            await apiRequest(`/admin/topics/${topic.id}/status`, {
                                              method: 'PATCH',
                                              body: JSON.stringify({
                                                isCompleted: !topic.isCompleted,
                                              }),
                                            });
                                            setBanner(
                                              `Topic "${topic.title}" marked ${topic.isCompleted ? 'In Progress' : 'Completed'} for this cohort.`
                                            );
                                            await loadCore();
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
                                            ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                                            : 'border border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
                                        }`}
                                      >
                                        <CheckCircle2 className="w-3 h-3" />
                                        {topic.isCompleted ? 'Done' : 'Mark Done'}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setQuizForm((f) => ({
                                            ...f,
                                            cohortId: activeCohort.id,
                                            moduleId: m.id,
                                            topicId: topic.id,
                                            kind: 'QUIZ',
                                            durationMinutes: '10',
                                            title: `Week ${m.weekNumber} · Topic ${topic.orderIndex} Quiz — ${topic.title}`,
                                            description:
                                              'Complete all questions carefully before submitting.',
                                          }));
                                          setCompilerTool('quiz');
                                          setBanner(
                                            `Ready to create Topic Quiz for "${topic.title}" — upload your Excel file and click Create & Publish.`
                                          );
                                          scrollToCompilerForm();
                                        }}
                                        className="rounded bg-emerald-50 border border-emerald-300 px-2 py-0.5 text-[10px] font-bold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                                      >
                                        + Quiz
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setQuizForm((f) => ({
                                            ...f,
                                            cohortId: activeCohort.id,
                                            moduleId: m.id,
                                            topicId: topic.id,
                                            kind: 'TEST',
                                            durationMinutes: '25',
                                            title: `Week ${m.weekNumber} · Topic ${topic.orderIndex} Test — ${topic.title}`,
                                            description:
                                              'Timed topic checkpoint test. Complete all questions before the timer ends.',
                                          }));
                                          setCompilerTool('quiz');
                                          setBanner(
                                            `Ready to create Topic Test for "${topic.title}" — upload your Excel file and click Create & Publish.`
                                          );
                                          scrollToCompilerForm();
                                        }}
                                        className="rounded bg-[#0a192f] px-2 py-0.5 text-[10px] font-bold text-[#00ff88] hover:bg-[#1e3a5f] cursor-pointer"
                                      >
                                        + Test
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setTopicStudio({
                                            cohortCode: activeCohort.code,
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
                                            await apiRequest(`/admin/topics/${topic.id}`, {
                                              method: 'DELETE',
                                            });
                                            setBanner(`Topic "${topic.title}" deleted.`);
                                            await loadCore();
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
                                No topics under Week {m.weekNumber} yet — click &ldquo;+ Add Topic&rdquo; to upload topic slides, images, and notes.
                              </div>
                            )}
                          </div>

                          {m.assignments && m.assignments.length > 0 && (
                            <div className="pl-3 border-l-2 border-[#00994d] space-y-1">
                              {m.assignments.map((a) => (
                                <div
                                  key={a.id}
                                  className="flex items-center justify-between text-[11px] text-slate-700"
                                >
                                  <span>
                                    <span
                                      className={`inline-block rounded px-1.5 py-0.5 text-[9px] font-bold uppercase mr-1.5 ${
                                        a.type === 'FINAL_PROJECT'
                                          ? 'bg-[#0a192f] text-[#00ff88]'
                                          : a.type === 'MINI_PROJECT'
                                            ? 'bg-blue-100 text-blue-800'
                                            : 'bg-slate-200 text-slate-700'
                                      }`}
                                    >
                                      {a.type === 'FINAL_PROJECT'
                                        ? 'Final Project'
                                        : a.type === 'MINI_PROJECT'
                                          ? 'Mini-Project'
                                          : 'Assignment'}
                                    </span>
                                    <strong>{a.title}</strong> (Due{' '}
                                    {new Date(a.deadline).toLocaleDateString()})
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteAssignment(a.id)}
                                    className="text-[10px] text-red-600 hover:underline cursor-pointer"
                                  >
                                    Remove
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                      {activeCohort.modules.length === 0 && (
                        <p className="text-xs text-slate-400 py-4 text-center">
                          No modules compiled yet for this cohort. Use the form on the left to add Week 1.
                        </p>
                      )}
                    </div>

                    {/* Active Cohort Quizzes List (with Manage & Delete) */}
                    <div className="mt-5 pt-4 border-t border-slate-100">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2.5">
                        Published Quizzes ({assessments.filter((ex) => ex.cohort.code === activeCohort.code).length})
                      </div>
                      <div className="space-y-2">
                        {assessments
                          .filter((ex) => ex.cohort.code === activeCohort.code)
                          .map((ex) => (
                            <div
                              key={ex.id}
                              className="rounded-xl border border-slate-200 bg-[#f8fafc] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                            >
                              <div>
                                <div className="font-bold text-[#0a192f]">{ex.title}</div>
                                <div className="text-[10px] text-slate-500">
                                  {ex._count.questions} Qs · {ex.durationMinutes} min · Pass {ex.passingScorePercent}%
                                </div>
                              </div>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setCompilerTool('quiz');
                                    void loadQuizQuestions(ex.id);
                                  }}
                                  className="rounded border border-[#0a192f] bg-white px-2.5 py-0.5 text-[10px] font-bold text-[#0a192f] hover:bg-[#0a192f] hover:text-white cursor-pointer"
                                >
                                  Questions
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteQuiz(ex.id)}
                                  className="text-[10px] font-bold text-red-600 hover:underline px-1 cursor-pointer"
                                >
                                  Delete
                                </button>
                              </div>
                            </div>
                          ))}
                        {assessments.filter((ex) => ex.cohort.code === activeCohort.code).length ===
                          0 && (
                          <p className="text-xs text-slate-400">
                            No quizzes created for this cohort yet.
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
          );
        })()}

        {/* TAB 3: ASSIGNMENT REVIEW QUEUE */}
        {tab === 'reviews' && (
          <div className="space-y-4">
            {submissions.map((sub) => {
              const draft = reviewDrafts[sub.id] || {
                score: String(sub.score ?? sub.assignment.maxScore),
                feedback: sub.adminFeedback || '',
              };
              return (
                <div key={sub.id} className="rounded-xl border border-slate-200 bg-white p-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
                    <div>
                      <div className="text-xs font-bold text-[#0a192f]">
                        {sub.user.fullName} ({sub.user.email})
                      </div>
                      <div className="text-xs text-slate-500">
                        Week {sub.assignment.module.weekNumber}: {sub.assignment.title}
                      </div>
                    </div>
                    <span className="rounded px-2.5 py-1 text-[10px] font-bold uppercase bg-slate-100 text-slate-800">
                      {sub.status.replace('_', ' ')}
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-3 text-xs">
                    {sub.repoUrl && (
                      <a
                        href={sub.repoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-[#1e3a5f] hover:underline"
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
                        className="inline-flex items-center gap-1 font-semibold text-slate-700 hover:underline"
                      >
                        Document / PRD <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                    {sub.screenshotUrl && (
                      <a
                        href={sub.screenshotUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-[#00994d] hover:underline"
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
                      className="mt-3 block w-fit rounded-xl border border-slate-200 overflow-hidden bg-[#f8fafc] hover:border-[#0a192f]"
                    >
                      <img
                        src={sub.screenshotUrl}
                        alt="Student submission screenshot"
                        className="max-h-48 w-auto object-contain"
                      />
                    </a>
                  )}

                  {sub.studentNotes && (
                    <p className="mt-2 text-xs text-slate-600 bg-[#f8fafc] rounded p-3">
                      {sub.studentNotes}
                    </p>
                  )}

                  <div className="mt-4 grid sm:grid-cols-[120px_1fr_auto] gap-3 items-center">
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
                      placeholder="Score"
                      className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                    />
                    <input
                      type="text"
                      value={draft.feedback}
                      onChange={(e) =>
                        setReviewDrafts((prev) => ({
                          ...prev,
                          [sub.id]: { ...draft, feedback: e.target.value },
                        }))
                      }
                      placeholder="Mentor review feedback..."
                      className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleReviewSubmission(sub.id, 'APPROVED')}
                        className="rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-800 cursor-pointer"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReviewSubmission(sub.id, 'REVISION_REQUIRED')}
                        className="rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-amber-700 cursor-pointer"
                      >
                        Request Revision
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
            {submissions.length === 0 && (
              <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
                No assignment submissions in the review queue.
              </div>
            )}
          </div>
        )}

        {/* TAB 4: PROCTORING AUDIT & CERTIFICATES */}
        {tab === 'exams' && (
          <div className="space-y-6">
            <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
              <h2 className="text-sm font-bold uppercase tracking-wider text-[#0a192f]">
                Proctored Assessments &amp; Violation Audit
              </h2>
              <div className="space-y-2">
                {assessments.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => loadAttempts(a.id)}
                    className={`w-full text-left rounded-lg border p-3.5 text-xs cursor-pointer ${
                      selectedAssessmentId === a.id
                        ? 'border-[#0c1f3a] bg-[#0c1f3a]/5'
                        : 'border-slate-200'
                    }`}
                  >
                    <div className="font-bold text-[#0a192f]">{a.title}</div>
                    <div className="text-slate-500 mt-0.5">
                      {a.cohort.code} · {a.durationMinutes} min · {a._count.attempts} attempt(s)
                    </div>
                  </button>
                ))}
              </div>

              {attempts.length > 0 && (
                <div className="pt-4 border-t border-slate-200 space-y-3">
                  <div className="text-xs font-bold uppercase text-slate-500">Student Attempts</div>
                  {attempts.map((att) => (
                    <div
                      key={att.id}
                      className="rounded-lg border border-slate-200 bg-[#f8fafc] p-3.5 text-xs space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="font-bold text-[#0a192f]">{att.user.fullName}</div>
                          <div className="text-slate-500">
                            {att.status} · Score: {att.scorePercent ?? 'In Progress'}% · Violations:{' '}
                            {att.tabViolationCount}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleResetAttempt(att.id)}
                          className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" /> Reset
                        </button>
                      </div>
                      {Array.isArray(att.violationLogsJson) && att.violationLogsJson.length > 0 && (
                        <div className="text-[11px] text-red-700 font-mono">
                          {att.violationLogsJson.map((v) => (
                            <div key={v.violationNumber}>
                              #{v.violationNumber} {v.type} @ {new Date(v.timestamp).toLocaleTimeString()}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
              <h2 className="text-sm font-bold uppercase tracking-wider text-[#0a192f] flex items-center gap-2">
                <Award className="w-4 h-4 text-[#00994d]" />
                Certificate Issuance &amp; Revocation
              </h2>

              <form onSubmit={handleIssueCertificate} className="space-y-3">
                <select
                  required
                  value={certForm.userId}
                  onChange={(e) => {
                    const st = students.find((s) => s.id === e.target.value);
                    setCertForm((f) => ({
                      ...f,
                      userId: e.target.value,
                      cohortId: st?.cohortId || f.cohortId,
                    }));
                  }}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                >
                  <option value="">Select Graduate Student...</option>
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.fullName} ({s.email})
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  required
                  value={certForm.capstoneTitle}
                  onChange={(e) => setCertForm((f) => ({ ...f, capstoneTitle: e.target.value }))}
                  placeholder="Verified Capstone Project Title"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
                <input
                  type="url"
                  value={certForm.capstoneLiveUrl}
                  onChange={(e) => setCertForm((f) => ({ ...f, capstoneLiveUrl: e.target.value }))}
                  placeholder="Capstone Live URL (optional)"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  className="w-full rounded-lg bg-[#0c1f3a] py-2.5 text-xs font-bold text-white hover:bg-[#1e3a5f] cursor-pointer"
                >
                  Issue Official Serial Certificate
                </button>
              </form>

              <div className="pt-4 border-t border-slate-200 space-y-2">
                {certificates.map((c) => (
                  <div
                    key={c.id}
                    className="rounded-lg border border-slate-200 p-3 flex items-center justify-between text-xs"
                  >
                    <div>
                      <div className="font-mono font-bold text-[#0a192f]">{c.serialNumber}</div>
                      <div className="text-slate-600">
                        {c.user.fullName} · {c.capstoneTitle}
                      </div>
                    </div>
                    {!c.isRevoked ? (
                      <button
                        type="button"
                        onClick={() => handleRevokeCertificate(c.id)}
                        className="rounded border border-red-200 px-2.5 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-50 cursor-pointer"
                      >
                        Revoke
                      </button>
                    ) : (
                      <span className="text-[10px] font-bold uppercase text-red-700">Revoked</span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: STUDENT FOLLOW-UP ENGINE (EMAIL & WHATSAPP) */}
        {tab === 'followup' && (
          <div className="space-y-6">
            <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
              <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { key: 'ALL', label: 'All Students' },
                      { key: 'UNPAID', label: 'Unpaid Signups' },
                      { key: 'INACTIVE_5D', label: 'Inactive (5+ Days)' },
                      { key: 'OVERDUE_ASSIGNMENTS', label: 'Overdue Assignments' },
                      { key: 'ALL_ACTIVE', label: 'All Active' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.key}
                      type="button"
                      onClick={() => {
                        setStudentFilter(f.key);
                        setSelectedStudentIds([]);
                      }}
                      className={`rounded-md px-3 py-1.5 text-[11px] font-semibold cursor-pointer ${
                        studentFilter === f.key
                          ? 'bg-[#0c1f3a] text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
                <span className="text-xs font-semibold text-slate-500">
                  {selectedStudentIds.length} selected
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#f8fafc] border-b border-slate-200 text-slate-500 uppercase">
                    <tr>
                      <th className="py-2.5 px-3">Sel</th>
                      <th className="py-2.5 px-3">Student</th>
                      <th className="py-2.5 px-3">Start &amp; Advisor</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {students.map((st) => (
                      <tr key={st.id}>
                        <td className="py-2.5 px-3">
                          <input
                            type="checkbox"
                            checked={selectedStudentIds.includes(st.id)}
                            onChange={() => toggleStudentSelection(st.id)}
                          />
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-bold text-[#0a192f]">{st.fullName}</span>
                            {st.isScholarshipSeat && (
                              <span className="rounded bg-[#00994d]/15 px-1.5 py-0.5 text-[9px] font-bold uppercase text-[#00994d]">
                                Scholarship
                              </span>
                            )}
                          </div>
                          <div className="text-slate-500">{st.email}</div>
                          <div className="font-mono text-[10px] text-slate-400">{st.whatsappNumber}</div>
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="text-[11px] font-semibold text-[#0a192f]">
                            {st.courseStartDate
                              ? new Date(st.courseStartDate).toLocaleDateString('en-NG', {
                                  month: 'short',
                                  day: 'numeric',
                                  year: 'numeric',
                                })
                              : 'Not scheduled'}
                          </div>
                          {st.classGroup && (
                            <div className="text-[10px] font-semibold text-[#00994d]">
                              {st.classGroup.name} · {st.classGroup.scheduleDays} ({st.classGroup.scheduleTime})
                            </div>
                          )}
                          <div className="text-[11px] text-slate-500">
                            {st.assignedAdvisor ? `Advisor: ${st.assignedAdvisor.fullName}` : 'No advisor yet'}
                          </div>
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase">
                            {st.enrollmentStatus}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right space-x-1.5 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() =>
                              setProgressionStudent({ id: st.id, fullName: st.fullName })
                            }
                            className="inline-flex items-center gap-1 rounded border border-[#0a192f] bg-white px-2.5 py-1 text-[10px] font-bold text-[#0a192f] hover:bg-[#0a192f] hover:text-white cursor-pointer"
                            title="Manage this student's individual course progress & locks"
                          >
                            <Lock className="w-3 h-3" />
                            Progress &amp; Locks
                          </button>
                          <button
                            type="button"
                            disabled={impersonatingStudentId === st.id}
                            onClick={() => handleImpersonateStudent(st)}
                            className="inline-flex items-center gap-1 rounded bg-[#00994d] px-2.5 py-1 text-[10px] font-bold text-white hover:bg-[#007a3d] disabled:opacity-50 cursor-pointer"
                            title="Log into this student's account to view their dashboard"
                          >
                            <LogIn className="w-3 h-3" />
                            {impersonatingStudentId === st.id ? 'Opening...' : 'Login as Student'}
                          </button>
                          <button
                            type="button"
                            onClick={() => openOnboardingEditor(st)}
                            className="rounded bg-[#0a192f] px-2.5 py-1 text-[10px] font-bold text-white hover:bg-[#1e3a5f] cursor-pointer"
                          >
                            Start / Advisor
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleStudentAccess(st)}
                            className={`rounded px-2 py-1 text-[10px] font-bold cursor-pointer ${
                              st.enrollmentStatus === 'SUSPENDED'
                                ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                                : 'bg-red-100 text-red-800 hover:bg-red-200'
                            }`}
                          >
                            {st.enrollmentStatus === 'SUSPENDED' ? 'Unblock' : 'Block (Fee Due)'}
                          </button>
                          <button
                            type="button"
                            onClick={() => openCommHistory(st)}
                            className="text-[#1e3a5f] font-semibold hover:underline cursor-pointer"
                          >
                            Logs ({st._count.communicationsRecv})
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {onboardingModalStudent && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-6 overflow-y-auto">
                  <form
                    onSubmit={handleSaveStudentOnboarding}
                    className={`w-full rounded-2xl border border-slate-200 bg-white shadow-2xl flex flex-col transition-all duration-200 ${
                      expandedOnboardingModal
                        ? 'max-w-6xl min-h-[82vh]'
                        : 'max-w-3xl max-h-[90vh]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-4">
                      <div>
                        <h3 className="text-base font-bold text-[#0a192f]">
                          Student Action Panel — Start Date, Programme &amp; Advisor
                        </h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {onboardingModalStudent.fullName} · {onboardingModalStudent.email} ·{' '}
                          <span className="font-semibold text-[#0a192f]">
                            {onboardingModalStudent.enrollmentStatus}
                          </span>
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleImpersonateStudent(onboardingModalStudent)}
                          disabled={impersonatingStudentId === onboardingModalStudent.id}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#00994d] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#007a3d] disabled:opacity-50 cursor-pointer"
                        >
                          <LogIn className="w-3.5 h-3.5" />
                          {impersonatingStudentId === onboardingModalStudent.id
                            ? 'Opening...'
                            : 'Login as Student'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setExpandedOnboardingModal((v) => !v)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          {expandedOnboardingModal ? (
                            <>
                              <Minimize2 className="w-3.5 h-3.5" />
                              Restore
                            </>
                          ) : (
                            <>
                              <Maximize2 className="w-3.5 h-3.5" />
                              Expand
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => setOnboardingModalStudent(null)}
                          className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                          aria-label="Close modal"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="flex-1 overflow-y-auto p-6 space-y-5">
                      <div className="grid sm:grid-cols-2 gap-5">
                        <div>
                          <div className="flex items-center justify-between mb-1.5">
                            <label className="text-[11px] font-bold uppercase text-slate-600">
                              Course Start Date &amp; Time
                            </label>
                            <button
                              type="button"
                              onClick={() => {
                                const d = new Date(Date.now() + 72 * 60 * 60 * 1000);
                                const pad = (n: number) => String(n).padStart(2, '0');
                                setOnboardingForm((f) => ({
                                  ...f,
                                  courseStartDate: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`,
                                }));
                              }}
                              className="text-[11px] font-bold text-[#00994d] hover:underline cursor-pointer"
                            >
                              Set +72 Hours
                            </button>
                          </div>
                          <input
                            type="datetime-local"
                            value={onboardingForm.courseStartDate}
                            onChange={(e) =>
                              setOnboardingForm((f) => ({ ...f, courseStartDate: e.target.value }))
                            }
                            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#0a192f]"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1.5">
                            Assign 1-on-1 Tutor / Course Advisor
                          </label>
                          <select
                            value={onboardingForm.assignedAdvisorId}
                            onChange={(e) =>
                              setOnboardingForm((f) => ({ ...f, assignedAdvisorId: e.target.value }))
                            }
                            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#0a192f]"
                          >
                            <option value="">-- Unassigned --</option>
                            {advisors.map((adv) => (
                              <option key={adv.id} value={adv.id}>
                                {adv.fullName} ({adv.role})
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="grid sm:grid-cols-2 gap-5">
                        <div>
                          <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1.5">
                            Assign Class Stream (Days &amp; Time)
                          </label>
                          <select
                            value={onboardingForm.classGroupId}
                            onChange={(e) => {
                              const pickedId = e.target.value;
                              const studentCohort = cohorts.find(
                                (c) => c.id === onboardingModalStudent.cohortId
                              );
                              const grp = studentCohort?.classGroups?.find((g) => g.id === pickedId);
                              setOnboardingForm((f) => ({
                                ...f,
                                classGroupId: pickedId,
                                assignedAdvisorId:
                                  !f.assignedAdvisorId && grp?.tutorId
                                    ? grp.tutorId
                                    : f.assignedAdvisorId,
                              }));
                            }}
                            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#0a192f]"
                          >
                            <option value="">-- No Stream Assigned --</option>
                            {(
                              cohorts.find((c) => c.id === onboardingModalStudent.cohortId)
                                ?.classGroups || []
                            ).map((g) => (
                              <option key={g.id} value={g.id}>
                                {g.name} ({g.scheduleDays} · {g.scheduleTime})
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1.5">
                            Programme Track (only changeable before coursework starts)
                          </label>
                          <select
                            value={onboardingForm.toTrack}
                            onChange={(e) =>
                              setOnboardingForm((f) => ({ ...f, toTrack: e.target.value as Track }))
                            }
                            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#0a192f]"
                          >
                            {(Object.keys(TRACK_LABELS) as Track[]).map((t) => (
                              <option key={t} value={t}>
                                {TRACK_LABELS[t]}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1.5">
                          Optional Roadmap Note (included in email)
                        </label>
                        <textarea
                          rows={expandedOnboardingModal ? 5 : 3}
                          value={onboardingForm.note}
                          onChange={(e) =>
                            setOnboardingForm((f) => ({ ...f, note: e.target.value }))
                          }
                          placeholder="e.g. Your catch-up roadmap for Week 1 is ready on your dashboard."
                          className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#0a192f]"
                        />
                      </div>

                      <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={onboardingForm.notifyStudent}
                          onChange={(e) =>
                            setOnboardingForm((f) => ({ ...f, notifyStudent: e.target.checked }))
                          }
                        />
                        Email student their updated start date &amp; advisor immediately
                      </label>
                    </div>

                    <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 px-6 py-4 bg-slate-50/70 rounded-b-2xl">
                      <button
                        type="button"
                        onClick={() => setOnboardingModalStudent(null)}
                        className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={savingOnboarding}
                        className="rounded-lg bg-[#0a192f] px-5 py-2 text-xs font-bold text-white hover:bg-[#00994d] disabled:opacity-50 cursor-pointer"
                      >
                        {savingOnboarding ? 'Saving...' : 'Save & Notify'}
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </div>

            {/* Direct Follow-Up Drawer */}
            <div className="space-y-5">
              <AdminScholarshipApplicationsPanel onReviewed={() => void loadStudents(studentFilter)} />
              <AdminTrackChangePanel onReviewed={() => void loadStudents(studentFilter)} />
              <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#0a192f] flex items-center gap-2">
                  <Mail className="w-4 h-4 text-[#00994d]" />
                  Direct Email Dispatch (academy@extremesolutions.com.ng)
                </h3>
                <select
                  value={emailTemplate}
                  onChange={(e) =>
                    setEmailTemplate(
                      e.target.value as
                        | 'TUITION_REMINDER'
                        | 'MISSING_ASSIGNMENT'
                        | 'CAPSTONE_REVIEW'
                        | 'CUSTOM'
                    )
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                >
                  <option value="TUITION_REMINDER">Template: Tuition Completion Reminder</option>
                  <option value="MISSING_ASSIGNMENT">Template: Missing Assignment Check-In</option>
                  <option value="CAPSTONE_REVIEW">Template: Capstone Review Notice</option>
                  <option value="CUSTOM">Custom Email Copy</option>
                </select>

                {emailTemplate === 'CUSTOM' && (
                  <>
                    <input
                      type="text"
                      value={emailSubject}
                      onChange={(e) => setEmailSubject(e.target.value)}
                      placeholder="Email Subject"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                    />
                    <textarea
                      rows={3}
                      value={emailBody}
                      onChange={(e) => setEmailBody(e.target.value)}
                      placeholder="Write official email message..."
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                    />
                  </>
                )}

                <button
                  type="button"
                  onClick={handleDispatchEmail}
                  className="w-full rounded-lg bg-[#0c1f3a] py-2.5 text-xs font-bold text-white hover:bg-[#1e3a5f] cursor-pointer"
                >
                  Send Email to Selected ({selectedStudentIds.length})
                </button>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#0a192f] flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-[#00994d]" />
                  Direct WhatsApp Outreach (Cloud API + wa.me Fallback)
                </h3>
                <textarea
                  rows={3}
                  value={waMessage}
                  onChange={(e) => setWaMessage(e.target.value)}
                  placeholder="Use {{name}} to personalize per student..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
                <button
                  type="button"
                  onClick={handleDispatchWhatsApp}
                  className="w-full rounded-lg bg-[#00994d] py-2.5 text-xs font-bold text-white hover:bg-[#007a3d] cursor-pointer"
                >
                  Dispatch &amp; Log WhatsApp Outreach ({selectedStudentIds.length})
                </button>

                {waLinks.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-slate-100">
                    <div className="text-[11px] font-bold text-slate-600">
                      Direct WhatsApp Launch Links:
                    </div>
                    {waLinks.map((item, idx) => (
                      <a
                        key={idx}
                        href={item.deepLinkUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
                      >
                        <span>
                          {item.fullName} ({item.mode})
                        </span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    ))}
                  </div>
                )}
              </div>

              {commHistoryStudent && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-6">
                  <div
                    className={`w-full rounded-2xl border border-slate-200 bg-white shadow-2xl flex flex-col transition-all duration-200 ${
                      expandedCommModal
                        ? 'max-w-6xl h-[85vh]'
                        : 'max-w-3xl max-h-[82vh]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-6 py-4">
                      <div>
                        <h3 className="text-sm font-bold text-[#0a192f]">
                          Outreach History: {commHistoryStudent.fullName}
                        </h3>
                        <p className="text-xs text-slate-500">{commHistoryStudent.email}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setExpandedCommModal((v) => !v)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          {expandedCommModal ? (
                            <>
                              <Minimize2 className="w-3.5 h-3.5" />
                              Restore
                            </>
                          ) : (
                            <>
                              <Maximize2 className="w-3.5 h-3.5" />
                              Expand
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => setCommHistoryStudent(null)}
                          className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                          aria-label="Close outreach history"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    <div className="flex-1 overflow-y-auto p-6 space-y-3">
                      {commLogs.map((log) => (
                        <div
                          key={log.id}
                          className="rounded-xl border border-slate-200 bg-[#f8fafc] p-4 text-xs"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 font-bold text-[#0a192f]">
                            <span>
                              {log.channel} {log.subject ? `· ${log.subject}` : ''}
                            </span>
                            <span className="text-slate-500 font-normal">
                              {new Date(log.sentAt).toLocaleString()} · {log.deliveryStatus}
                            </span>
                          </div>
                          <p className="mt-2 text-slate-700 whitespace-pre-wrap leading-relaxed">
                            {log.messageBody}
                          </p>
                        </div>
                      ))}
                      {commLogs.length === 0 && (
                        <p className="text-sm text-slate-500 text-center py-8">
                          No outreach logged yet for this student.
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

          {/* TAB: TUTORS & COURSE ASSIGNMENTS (ADMIN-ONLY INVITE) */}
          {tab === 'tutors' && (
            <div className="space-y-6">
              <form
                onSubmit={handleInviteTutor}
                className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4 h-fit"
              >
                <div>
                  <h2 className="text-sm font-bold text-[#0a192f]">Invite New Tutor via Email</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Only Admins can create Tutor accounts. An email invite link will be sent for
                    password setup.
                  </p>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={inviteTutorForm.fullName}
                    onChange={(e) =>
                      setInviteTutorForm({ ...inviteTutorForm, fullName: e.target.value })
                    }
                    placeholder="e.g. Samuel Ekunyan"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-[#0a192f]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={inviteTutorForm.email}
                    onChange={(e) =>
                      setInviteTutorForm({ ...inviteTutorForm, email: e.target.value })
                    }
                    placeholder="tutor@extremesolutions.com.ng"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-[#0a192f]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Phone Number (Optional)
                  </label>
                  <input
                    type="tel"
                    value={inviteTutorForm.phoneNumber}
                    onChange={(e) =>
                      setInviteTutorForm({ ...inviteTutorForm, phoneNumber: e.target.value })
                    }
                    placeholder="+234 800 000 0000"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-[#0a192f]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1.5">
                    Assign Courses / Cohorts
                  </label>
                  <div className="space-y-1.5 max-h-48 overflow-y-auto rounded-xl border border-slate-200 p-3 bg-[#f8fafc]">
                    {cohorts.map((c) => {
                      const checked = inviteTutorForm.cohortIds.includes(c.id);
                      return (
                        <label
                          key={c.id}
                          className="flex items-center gap-2 text-xs text-[#0a192f] cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setInviteTutorForm((prev) => ({
                                ...prev,
                                cohortIds: checked
                                  ? prev.cohortIds.filter((id) => id !== c.id)
                                  : [...prev.cohortIds, c.id],
                              }))
                            }
                          />
                          <span className="font-semibold">{c.name}</span>
                          <span className="text-[10px] text-slate-400">({c.code})</span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={invitingTutor}
                  className="w-full rounded-xl bg-[#0a192f] py-2.5 text-xs font-bold text-white hover:bg-[#00994d] disabled:opacity-60 cursor-pointer"
                >
                  {invitingTutor ? 'Sending Invite...' : 'Send Tutor Invitation Email'}
                </button>

                {lastTutorInviteUrl && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-[11px] break-all">
                    <div className="font-bold text-amber-900 mb-1">Direct Invite Link:</div>
                    <code className="text-amber-950">{lastTutorInviteUrl}</code>
                  </div>
                )}
              </form>

              <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
                <h2 className="text-sm font-bold text-[#0a192f]">
                  Active &amp; Invited Tutors ({tutors.length})
                </h2>

                <div className="space-y-3">
                  {tutors.map((t) => (
                    <div
                      key={t.id}
                      className="rounded-xl border border-slate-200 p-4 space-y-3 text-xs"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <div className="font-bold text-[#0a192f] text-sm">{t.fullName}</div>
                          <div className="text-slate-500">{t.email}</div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span
                            className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                              t.status === 'INVITE_PENDING'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {t.status === 'INVITE_PENDING' ? 'Pending Invite' : 'Active'}
                          </span>
                          {t.status === 'INVITE_PENDING' && (
                            <button
                              type="button"
                              onClick={() => handleResendTutorInvite(t.id)}
                              className="rounded-lg border border-slate-300 px-2.5 py-1 text-[11px] font-semibold text-[#0a192f] hover:border-[#0a192f] cursor-pointer"
                            >
                              Resend Invite
                            </button>
                          )}
                        </div>
                      </div>

                      <div>
                        <div className="text-[10px] font-bold uppercase text-slate-400 mb-1.5">
                          Assigned Cohorts (toggle to assign/remove)
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {cohorts.map((c) => {
                            const assigned = t.cohorts.some((tc) => tc.id === c.id);
                            return (
                              <button
                                key={c.id}
                                type="button"
                                onClick={() => handleToggleTutorCohort(t, c.id)}
                                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold border transition-colors cursor-pointer ${
                                  assigned
                                    ? 'bg-[#0a192f] text-white border-[#0a192f]'
                                    : 'bg-white text-slate-600 border-slate-200 hover:border-[#0a192f]'
                                }`}
                              >
                                {c.code}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  ))}
                  {tutors.length === 0 && (
                    <div className="py-8 text-center text-xs text-slate-400">
                      No tutors invited yet. Use the form on the left to invite your first tutor.
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {showQuizPreview && activeQuizId && (
        <QuizPreviewModal
          title={assessments.find((a) => a.id === activeQuizId)?.title || 'Quiz Preview'}
          durationMinutes={assessments.find((a) => a.id === activeQuizId)?.durationMinutes}
          passingScorePercent={assessments.find((a) => a.id === activeQuizId)?.passingScorePercent}
          questions={quizQuestions}
          onClose={() => setShowQuizPreview(false)}
        />
      )}

      {topicStudio && (
        <TopicStudioModal
          role="admin"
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
            await loadCore();
          }}
        />
      )}
      {progressionStudent && (
        <StudentProgressionModal
          role="admin"
          studentId={progressionStudent.id}
          studentName={progressionStudent.fullName}
          onClose={() => setProgressionStudent(null)}
        />
      )}
    </div>
  );
};
