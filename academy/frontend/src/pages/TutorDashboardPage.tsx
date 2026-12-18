import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bell,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  PlusCircle,
  ShieldCheck,
  User,
  Users,
  Video,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ApiError, apiRequest } from '../lib/api';
import { BrandLogo } from '../components/BrandLogo';

interface TutorCohort {
  id: string;
  name: string;
  code: string;
  track: string;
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
  cohort: { id: string; name: string; code: string };
  _count: { assignments: number };
}

interface TutorSubmission {
  id: string;
  repoUrl: string | null;
  liveUrl: string | null;
  documentUrl: string | null;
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
            <div className="grid lg:grid-cols-2 gap-6">
              <form
                onSubmit={handleSaveModule}
                className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4 h-fit"
              >
                <div className="flex items-center gap-2 text-sm font-bold text-[#0a192f]">
                  <PlusCircle className="w-4 h-4 text-[#00994d]" />
                  Publish / Update Weekly Module
                </div>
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
                <div className="grid sm:grid-cols-2 gap-3">
                  <input
                    type="url"
                    placeholder="Replay Embed URL"
                    value={modForm.replayVideoUrl}
                    onChange={(e) => setModForm({ ...modForm, replayVideoUrl: e.target.value })}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                  <input
                    type="url"
                    placeholder="Slides / Notes URL"
                    value={modForm.slideResourceUrl}
                    onChange={(e) => setModForm({ ...modForm, slideResourceUrl: e.target.value })}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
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

              <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3">
                <h3 className="text-sm font-bold text-[#0a192f]">
                  Published Modules ({data.modules.length})
                </h3>
                <div className="space-y-2.5 max-h-[520px] overflow-y-auto">
                  {data.modules.map((m) => (
                    <div key={m.id} className="rounded-xl border border-slate-200 p-3.5 text-xs">
                      <div className="flex justify-between">
                        <span className="font-bold text-[#00994d]">
                          {m.cohort.code} · Week {m.weekNumber}
                        </span>
                        <span className="text-slate-500">{m._count.assignments} assignments</span>
                      </div>
                      <div className="font-bold text-[#0a192f] mt-1">{m.title}</div>
                      <div className="text-slate-500 mt-0.5 line-clamp-2">{m.summary}</div>
                    </div>
                  ))}
                  {data.modules.length === 0 && (
                    <p className="text-xs text-slate-400">No modules published yet.</p>
                  )}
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
                    <th className="py-2.5 pr-4">Status</th>
                    <th className="py-2.5">Last Sign-In</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.students.map((s) => (
                    <tr key={s.id}>
                      <td className="py-3 pr-4">
                        <div className="font-bold text-[#0a192f]">{s.fullName}</div>
                        <div className="text-[11px] text-slate-500">{s.email}</div>
                      </td>
                      <td className="py-3 pr-4 text-slate-700">{s.cohort?.name || '—'}</td>
                      <td className="py-3 pr-4">
                        <span className="rounded bg-emerald-100 text-emerald-800 px-2 py-0.5 text-[10px] font-bold uppercase">
                          {s.enrollmentStatus}
                        </span>
                      </td>
                      <td className="py-3 text-slate-500">
                        {s.lastLoginAt ? new Date(s.lastLoginAt).toLocaleDateString() : 'Never'}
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
                    </div>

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

          {/* VIEW 6: ASSESSMENTS */}
          {activeView === 'assessments' && data && (
            <div className="grid md:grid-cols-2 gap-4">
              {data.assessments.map((ex) => (
                <div key={ex.id} className="rounded-2xl border border-slate-200 bg-white p-5">
                  <div className="text-[10px] font-bold uppercase text-[#00994d]">
                    {ex.cohort.code} · {ex.durationMinutes} min · Pass {ex.passingScorePercent}%
                  </div>
                  <div className="mt-1 text-base font-bold text-[#0a192f]">{ex.title}</div>
                  <div className="mt-3 flex gap-4 text-xs text-slate-500">
                    <span>{ex._count.questions} questions</span>
                    <span>{ex._count.attempts} attempts</span>
                  </div>
                </div>
              ))}
              {data.assessments.length === 0 && (
                <div className="md:col-span-2 rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
                  No assessments in your assigned cohorts yet.
                </div>
              )}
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
    </div>
  );
};
