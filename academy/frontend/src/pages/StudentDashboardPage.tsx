import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  ExternalLink,
  FileText,
  Megaphone,
  PlayCircle,
  Printer,
  ShieldCheck,
  Video,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ApiError, apiRequest } from '../lib/api';
import { BrandLogo } from '../components/BrandLogo';

interface ModuleItem {
  id: string;
  weekNumber: number;
  title: string;
  summary: string;
  zoomJoinUrl: string | null;
  scheduledAt: string | null;
  replayVideoUrl: string | null;
  slideResourceUrl: string | null;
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
    slackOrDiscordUrl: string | null;
  };
  progress: {
    overallProgressPercent: number;
    modulesTotal: number;
    modulesCompleted: number;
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
  announcements: AnnouncementItem[];
}

interface AssignmentRow {
  id: string;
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
    studentNotes: string | null;
    status: 'SUBMITTED' | 'REVISION_REQUIRED' | 'APPROVED';
    score: number | null;
    adminFeedback: string | null;
    reviewedAt: string | null;
  } | null;
}

interface AssessmentRow {
  id: string;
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

type TabKey = 'overview' | 'notices' | 'assignments' | 'exams' | 'certificate';

export const StudentDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<TabKey>('overview');
  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [assignments, setAssignments] = useState<AssignmentRow[]>([]);
  const [assessments, setAssessments] = useState<AssessmentRow[]>([]);
  const [certificate, setCertificate] = useState<StudentCertificate | null>(null);
  const [certMissing, setCertMissing] = useState<string[]>([]);
  const [selectedReplay, setSelectedReplay] = useState<ModuleItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Assignment submission state
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [formState, setFormState] = useState<
    Record<string, { repoUrl: string; liveUrl: string; documentUrl: string; studentNotes: string }>
  >({});
  const [feedbackBanner, setFeedbackBanner] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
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
      setAssignments(asg.assignments);
      setAssessments(exm.assessments);
      setCertificate(cert.certificate);
      setCertMissing(cert.missingRequirements || []);

      const firstReplay = ov.modules.find((m) => m.replayVideoUrl) ?? null;
      setSelectedReplay((prev) => prev ?? firstReplay);

      const initialForms: Record<
        string,
        { repoUrl: string; liveUrl: string; documentUrl: string; studentNotes: string }
      > = {};
      for (const a of asg.assignments) {
        initialForms[a.id] = {
          repoUrl: a.submission?.repoUrl || '',
          liveUrl: a.submission?.liveUrl || '',
          documentUrl: a.submission?.documentUrl || '',
          studentNotes: a.submission?.studentNotes || '',
        };
      }
      setFormState(initialForms);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load student portal data.');
    } finally {
      setLoading(false);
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

  if (loading) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center bg-[#f8fafc] text-sm text-slate-600">
        Loading Student Console...
      </div>
    );
  }

  return (
    <div className="min-h-[85vh] bg-[#f8fafc] pb-16">
      {/* Console Sub-Header */}
      <div className="no-print bg-[#0a192f] text-white border-b border-white/10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#00ff88]">
                {overview?.cohort?.code || 'COHORT'} · {user?.track.replace('_', ' ')}
              </div>
              <h1 className="mt-1 text-xl sm:text-2xl font-bold">
                {user?.fullName} — Student Console
              </h1>
              <p className="text-xs text-white/65 mt-0.5">{overview?.cohort?.name}</p>
            </div>
            <div className="flex items-center gap-3">
              <span className="rounded-md border border-[#00ff88]/30 bg-[#00ff88]/10 px-3 py-1.5 text-xs font-bold uppercase text-[#00ff88]">
                Status: {user?.enrollmentStatus}
              </span>
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="mt-6 flex items-center gap-2 overflow-x-auto pb-1">
            {(
              [
                { key: 'overview', label: 'Overview & Replays', icon: BookOpen },
                { key: 'notices', label: 'Notice Board', icon: Megaphone },
                { key: 'assignments', label: 'Assignments', icon: ClipboardCheck },
                { key: 'exams', label: 'Proctored Exams', icon: ShieldCheck },
                { key: 'certificate', label: 'Certificate Vault', icon: Award },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#00ff88] text-[#0a192f]'
                      : 'bg-white/5 text-white/80 hover:bg-white/10'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 mt-8 space-y-6">
        {overview?.billing && overview.billing.remainingBalanceNgn > 0 && (
          <div className="no-print rounded-xl border border-amber-300 bg-amber-50 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs text-amber-950">
              <strong>Outstanding Tuition Balance:</strong> NGN{' '}
              {new Intl.NumberFormat('en-NG').format(overview.billing.remainingBalanceNgn)} remaining.
              Settle your 2nd installment to maintain uninterrupted access and unlock graduation certification.
            </div>
            <Link
              to="/checkout"
              className="rounded-lg bg-[#0a192f] px-4 py-2 text-xs font-bold text-white hover:bg-[#00994d] whitespace-nowrap text-center"
            >
              Pay Remaining Balance
            </Link>
          </div>
        )}
        {error && (
          <div className="no-print rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
            {error}
          </div>
        )}
        {feedbackBanner && (
          <div className="no-print rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
            {feedbackBanner}
          </div>
        )}

        {/* TAB 1: OVERVIEW & REPLAY VAULT */}
        {activeTab === 'overview' && overview && (
          <div className="space-y-6">
            {/* Progress KPI Row */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Cohort Progress
                </div>
                <div className="mt-2 text-2xl font-bold text-[#0a192f]">
                  {overview.progress.overallProgressPercent}%
                </div>
                <div className="mt-2.5 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full bg-[#00994d]"
                    style={{ width: `${overview.progress.overallProgressPercent}%` }}
                  />
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Modules Completed
                </div>
                <div className="mt-2 text-2xl font-bold text-[#0a192f]">
                  {overview.progress.modulesCompleted} / {overview.progress.modulesTotal}
                </div>
                <div className="mt-1 text-xs text-slate-500">Published weekly curriculum</div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Assignments Approved
                </div>
                <div className="mt-2 text-2xl font-bold text-[#0a192f]">
                  {overview.progress.assignmentsApproved} / {overview.progress.assignmentsTotal}
                </div>
                <div className="mt-1 text-xs text-slate-500">Mentor-reviewed deliverables</div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Assessment Score
                </div>
                <div className="mt-2 text-2xl font-bold text-[#0a192f]">
                  {overview.progress.averageAssessmentScore !== null
                    ? `${overview.progress.averageAssessmentScore}%`
                    : 'Not Taken'}
                </div>
                <div className="mt-1 text-xs text-slate-500">
                  {overview.progress.passedAssessmentsCount} exam(s) passed
                </div>
              </div>
            </div>

            {/* Live Zoom Class Card */}
            <div className="rounded-xl border border-slate-200 bg-[#0c1f3a] text-white p-6 flex flex-col md:flex-row md:items-center justify-between gap-5">
              <div className="flex items-start gap-4">
                <div className="w-11 h-11 rounded-lg bg-[#00ff88]/15 border border-[#00ff88]/30 text-[#00ff88] flex items-center justify-center flex-shrink-0">
                  <Video className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#00ff88]">
                    Next Scheduled Live Class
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
                          : 'Schedule announced on Notice Board'}
                      </p>
                    </>
                  ) : (
                    <p className="mt-1 text-sm text-white/75">
                      No upcoming live session scheduled yet. Check the Replay Vault below.
                    </p>
                  )}
                </div>
              </div>
              {overview.nextLiveClass?.zoomJoinUrl && (
                <a
                  href={overview.nextLiveClass.zoomJoinUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#00ff88] px-5 py-3 text-xs font-bold text-[#0a192f] hover:bg-[#00cc6a] transition-colors whitespace-nowrap"
                >
                  Join Live Zoom Session
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>

            {/* Class Replay Vault */}
            <div className="grid lg:grid-cols-[1.5fr_1fr] gap-6">
              <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#00994d]">
                      Class Replay Vault
                    </div>
                    <h3 className="text-sm font-bold text-[#0a192f] mt-0.5">
                      {selectedReplay
                        ? `Week ${selectedReplay.weekNumber}: ${selectedReplay.title}`
                        : 'Select a Module Recording'}
                    </h3>
                  </div>
                  {selectedReplay?.slideResourceUrl && (
                    <a
                      href={selectedReplay.slideResourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 px-3 py-1.5 text-xs font-semibold text-[#0c1f3a] hover:bg-slate-50"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      Slides &amp; Notes
                    </a>
                  )}
                </div>

                <div className="bg-[#0a192f] aspect-video flex items-center justify-center">
                  {selectedReplay?.replayVideoUrl ? (
                    <iframe
                      src={selectedReplay.replayVideoUrl}
                      title={selectedReplay.title}
                      className="w-full h-full border-0"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  ) : (
                    <div className="text-center px-6 text-white/60 text-xs">
                      Select a module with an uploaded replay link to watch here.
                    </div>
                  )}
                </div>

                {selectedReplay && (
                  <div className="p-5 text-xs sm:text-sm text-slate-600 leading-relaxed">
                    {selectedReplay.summary}
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
                  Weekly Curriculum Modules
                </h3>
                <div className="space-y-2.5 max-h-[440px] overflow-y-auto pr-1">
                  {overview.modules.map((mod) => {
                    const isSelected = selectedReplay?.id === mod.id;
                    return (
                      <button
                        key={mod.id}
                        type="button"
                        onClick={() => setSelectedReplay(mod)}
                        className={`w-full text-left rounded-lg border p-3.5 transition-colors cursor-pointer ${
                          isSelected
                            ? 'border-[#0c1f3a] bg-[#0c1f3a]/5'
                            : 'border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold uppercase text-[#00994d]">
                            Week {mod.weekNumber}
                          </span>
                          {mod.replayVideoUrl && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-500">
                              <PlayCircle className="w-3 h-3" /> Replay Ready
                            </span>
                          )}
                        </div>
                        <div className="mt-1 text-sm font-bold text-[#0a192f]">{mod.title}</div>
                      </button>
                    );
                  })}
                  {overview.modules.length === 0 && (
                    <p className="text-xs text-slate-500">
                      Modules will appear here as soon as your instructor publishes Week 1.
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: INFORMATION & NOTICE BOARD */}
        {activeTab === 'notices' && overview && (
          <div className="grid lg:grid-cols-[1.6fr_1fr] gap-6">
            <div className="space-y-4">
              <h2 className="text-sm font-bold uppercase tracking-wider text-[#0c1f3a]">
                Official Cohort Announcements
              </h2>
              {overview.announcements.map((ann) => (
                <div
                  key={ann.id}
                  className={`rounded-xl border bg-white p-5 ${
                    ann.priority === 'URGENT' ? 'border-l-4 border-l-red-600 border-slate-200' : 'border-slate-200'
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
                <div className="rounded-xl border border-slate-200 bg-white p-6 text-xs text-slate-500">
                  No announcements posted yet.
                </div>
              )}
            </div>

            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#00994d]">
                  Cohort Operating Standards
                </h3>
                <div className="space-y-3 text-xs text-slate-600 leading-relaxed">
                  <div>
                    <div className="font-bold text-[#0a192f]">1. Grading &amp; Graduation Criteria</div>
                    <p className="mt-0.5">
                      Students must receive Approved status on 100% of required weekly assignments and score at least 70% on proctored assessments to qualify for certification.
                    </p>
                  </div>
                  <div>
                    <div className="font-bold text-[#0a192f]">2. Live Zoom Etiquette</div>
                    <p className="mt-0.5">
                      Join 5 minutes before scheduled WAT start time. Keep microphones muted unless called upon during code reviews. Replays are archived within 12 hours.
                    </p>
                  </div>
                  <div>
                    <div className="font-bold text-[#0a192f]">3. Academic &amp; Exam Integrity</div>
                    <p className="mt-0.5">
                      Proctored exams run in strict fullscreen mode. Switching tabs or exiting fullscreen twice automatically terminates and grades the attempt.
                    </p>
                  </div>
                </div>

                {overview.cohort.slackOrDiscordUrl && (
                  <a
                    href={overview.cohort.slackOrDiscordUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#0c1f3a] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#1e3a5f] transition-colors"
                  >
                    Open Cohort Slack / Discord Workspace
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: ASSIGNMENTS PORTAL */}
        {activeTab === 'assignments' && (
          <div className="space-y-5">
            {assignments.map((asg) => {
              const vals = formState[asg.id] || {
                repoUrl: '',
                liveUrl: '',
                documentUrl: '',
                studentNotes: '',
              };
              const locked = asg.submission?.status === 'APPROVED';

              return (
                <div key={asg.id} className="rounded-xl border border-slate-200 bg-white p-6">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-slate-100">
                    <div>
                      <div className="text-[11px] font-bold uppercase tracking-wider text-[#00994d]">
                        Week {asg.weekNumber} · {asg.moduleTitle}
                      </div>
                      <h3 className="mt-1 text-lg font-bold text-[#0a192f]">{asg.title}</h3>
                      <p className="mt-1.5 text-xs sm:text-sm text-slate-600 leading-relaxed">
                        {asg.instructions}
                      </p>
                    </div>
                    <div className="text-left sm:text-right flex-shrink-0">
                      <span
                        className={`inline-block rounded px-2.5 py-1 text-[10px] font-bold uppercase ${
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
                    <div className="mt-4 rounded-lg border border-slate-200 bg-[#f8fafc] p-4 text-xs">
                      <div className="font-bold uppercase tracking-wider text-[#1e3a5f]">
                        Mentor Review Feedback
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
                        placeholder="Summarize architecture decisions, test coverage, or trade-offs..."
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 disabled:bg-slate-100"
                      />
                    </div>

                    {!locked && (
                      <div className="sm:col-span-3 flex justify-end">
                        <button
                          type="submit"
                          disabled={submittingId === asg.id}
                          className="rounded-lg bg-[#0c1f3a] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#1e3a5f] disabled:opacity-60 transition-colors cursor-pointer"
                        >
                          {submittingId === asg.id
                            ? 'Submitting...'
                            : asg.submission
                              ? 'Update & Resubmit Assignment'
                              : 'Submit Assignment'}
                        </button>
                      </div>
                    )}
                  </form>
                </div>
              );
            })}

            {assignments.length === 0 && (
              <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
                No assignments published for your cohort yet.
              </div>
            )}
          </div>
        )}

        {/* TAB 4: PROCTORED EXAMS */}
        {activeTab === 'exams' && (
          <div className="space-y-4">
            <div className="rounded-xl border border-slate-200 bg-[#0c1f3a] text-white p-5">
              <div className="text-xs font-bold uppercase tracking-wider text-[#00ff88]">
                Proctored Examination Policy
              </div>
              <p className="mt-1 text-xs text-white/80 leading-relaxed">
                All assessments enforce a server-authoritative countdown timer and require fullscreen mode. Switching browser tabs, minimizing, or exiting fullscreen twice terminates and auto-grades your session immediately.
              </p>
            </div>

            <div className="grid md:grid-cols-2 gap-5">
              {assessments.map((exam) => (
                <div key={exam.id} className="rounded-xl border border-slate-200 bg-white p-6 flex flex-col justify-between">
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
                      <div className="text-xs">
                        <span
                          className={`inline-block rounded px-2 py-0.5 font-bold uppercase ${
                            exam.attempt.passed
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-red-100 text-red-800'
                          }`}
                        >
                          {exam.attempt.status.replace(/_/g, ' ')}
                        </span>
                        <span className="ml-2 font-bold text-[#0a192f]">
                          Score: {exam.attempt.scorePercent ?? 0}%
                        </span>
                      </div>
                    ) : (
                      <Link
                        to={`/exams/${exam.id}`}
                        className="w-full text-center rounded-lg bg-[#0c1f3a] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#1e3a5f] transition-colors"
                      >
                        {exam.attempt?.status === 'IN_PROGRESS'
                          ? 'Resume Active Assessment'
                          : 'Enter Proctored Exam Room'}
                      </Link>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 5: CERTIFICATE & VERIFICATION VAULT */}
        {activeTab === 'certificate' && overview && (
          <div className="space-y-6">
            <div className="no-print rounded-xl border border-slate-200 bg-white p-6">
              <h2 className="text-sm font-bold uppercase tracking-wider text-[#0c1f3a]">
                Graduation Eligibility Checklist
              </h2>
              <div className="mt-4 grid sm:grid-cols-3 gap-4 text-xs">
                <div className="rounded-lg border border-slate-200 p-4 flex items-start gap-3">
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

                <div className="rounded-lg border border-slate-200 p-4 flex items-start gap-3">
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

                <div className="rounded-lg border border-slate-200 p-4 flex items-start gap-3">
                  <CheckCircle2
                    className={`w-4 h-4 flex-shrink-0 mt-0.5 ${
                      overview.graduationChecklist.certificateIssued
                        ? 'text-emerald-600'
                        : 'text-slate-300'
                    }`}
                  />
                  <div>
                    <div className="font-bold text-[#0a192f]">Admin Verification</div>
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
                    className="inline-flex items-center gap-2 rounded-lg bg-[#0c1f3a] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#1e3a5f] cursor-pointer"
                  >
                    <Printer className="w-4 h-4" />
                    Print / Save High-Res PDF Certificate
                  </button>
                </div>

                {/* High-Resolution Print-Ready Certificate */}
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
                      has successfully completed all rigorous cohort modules, mentor-graded production deliverables, and proctored assessments in{' '}
                      <strong className="text-[#0a192f]">
                        {certificate.user.track.replace('_', ' ')}
                      </strong>{' '}
                      ({certificate.cohort.name}).
                    </p>

                    <div className="mt-6 inline-block rounded-lg border border-slate-200 bg-[#f8fafc] px-5 py-3 text-xs text-slate-700">
                      Verified Capstone:{' '}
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
                        <div className="mt-1">
                          ExtremeSolutions · Registered in Nigeria (CAC)
                        </div>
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
              <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
                <Award className="w-8 h-8 text-slate-400 mx-auto" />
                <h3 className="mt-3 text-sm font-bold text-[#0a192f]">
                  Certificate Download Locked Until Course Completion
                </h3>
                {certMissing.length > 0 ? (
                  <ul className="mt-3 max-w-md mx-auto text-left text-xs text-slate-600 space-y-1.5 list-disc pl-5">
                    {certMissing.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1 text-xs text-slate-500 max-w-md mx-auto">
                    Complete all required assignments, pass your proctored cohort assessment, and settle full tuition to unlock certificate download.
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
