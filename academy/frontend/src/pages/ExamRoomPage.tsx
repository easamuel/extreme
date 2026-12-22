import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Clock, Maximize2, ShieldAlert, XCircle } from 'lucide-react';
import { ApiError, apiRequest } from '../lib/api';

interface ExamQuestion {
  id: string;
  questionText: string;
  codeSnippet: string | null;
  optionsJson: string[];
  points: number;
  orderIndex: number;
}

interface ReviewItem {
  questionId: string;
  questionText: string;
  codeSnippet: string | null;
  options: string[];
  selectedOptionIndex: number | null;
  correctOptionIndex: number;
  isCorrect: boolean;
  points: number;
  earnedPoints: number;
}

interface StartExamResponse {
  serverNow: string;
  assessment: {
    id: string;
    slug?: string | null;
    kind?: 'QUIZ' | 'TEST';
    title: string;
    description: string;
    durationMinutes: number;
    passingScorePercent: number;
    maxTabViolations: number;
  };
  attempt: {
    id: string;
    startedAt: string;
    expiresAt: string;
    status: string;
    tabViolationCount: number;
    answers: Record<string, number>;
  };
  questions: ExamQuestion[];
}

export const ExamRoomPage: React.FC = () => {
  const { id: assessmentId } = useParams<{ id: string }>();

  const [phase, setPhase] = useState<'LOBBY' | 'ACTIVE' | 'FINISHED' | 'TERMINATED'>('LOBBY');
  const [examData, setExamData] = useState<StartExamResponse | null>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [currentIdx, setCurrentIdx] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState<number>(0);
  const [violationCount, setViolationCount] = useState(0);
  const [violationModal, setViolationModal] = useState<string | null>(null);
  const [result, setResult] = useState<{
    status: string;
    scorePercent: number;
    passed: boolean;
    review?: ReviewItem[];
  } | null>(null);
  const [showConfirmSubmit, setShowConfirmSubmit] = useState(false);
  const [submittingExam, setSubmittingExam] = useState(false);
  const [savingStatus, setSavingStatus] = useState<'IDLE' | 'SAVING' | 'SAVED'>('IDLE');
  const [error, setError] = useState('');

  const serverOffsetRef = useRef(0);
  const violationCooldownRef = useRef(0);
  const activePhaseRef = useRef(false);

  // If student already completed this quiz, load their score + full Correct/Incorrect review immediately
  useEffect(() => {
    if (!assessmentId) return;
    apiRequest<{
      assessment: StartExamResponse['assessment'];
      attempt: {
        status: string;
        scorePercent: number | null;
        passed: boolean;
      } | null;
      review?: ReviewItem[];
    }>(`/exams/${assessmentId}`)
      .then((res) => {
        if (res.attempt && res.attempt.status !== 'IN_PROGRESS') {
          setResult({
            status: res.attempt.status,
            scorePercent: res.attempt.scorePercent ?? 0,
            passed: res.attempt.passed,
            review: res.review || [],
          });
          setPhase(
            res.attempt.status === 'TERMINATED_VIOLATION' ? 'TERMINATED' : 'FINISHED'
          );
        }
      })
      .catch(() => {
        // stay in lobby
      });
  }, [assessmentId]);

  const handleSubmitExam = useCallback(async () => {
    if (!assessmentId) return;
    setSubmittingExam(true);
    try {
      const res = await apiRequest<{
        status: string;
        scorePercent: number;
        passed: boolean;
        review?: ReviewItem[];
      }>(`/exams/${assessmentId}/submit`, { method: 'POST' });
      activePhaseRef.current = false;
      setShowConfirmSubmit(false);
      setResult(res);
      setPhase('FINISHED');
      if (document.fullscreenElement) {
        await document.exitFullscreen().catch(() => {});
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to submit exam.');
    } finally {
      setSubmittingExam(false);
    }
  }, [assessmentId]);

  const reportViolation = useCallback(
    async (
      type:
        | 'LEFT_TAB'
        | 'WINDOW_BLUR'
        | 'EXITED_FULLSCREEN'
        | 'DEVTOOLS_SHORTCUT'
        | 'CLIPBOARD_ATTEMPT',
      detail: string
    ) => {
      if (!activePhaseRef.current || !assessmentId) return;
      // Debounce simultaneous blur + visibilitychange events within 1.5s
      const now = Date.now();
      if (now - violationCooldownRef.current < 1500) return;
      violationCooldownRef.current = now;

      try {
        const res = await apiRequest<{
          terminated: boolean;
          tabViolationCount: number;
          warning?: string;
          status?: string;
          scorePercent?: number;
          passed?: boolean;
        }>(`/exams/${assessmentId}/violation`, {
          method: 'POST',
          body: JSON.stringify({ type, detail }),
        });

        setViolationCount(res.tabViolationCount);

        if (res.terminated) {
          activePhaseRef.current = false;
          setResult({
            status: res.status || 'TERMINATED_VIOLATION',
            scorePercent: res.scorePercent ?? 0,
            passed: Boolean(res.passed),
          });
          setPhase('TERMINATED');
          if (document.fullscreenElement) {
            await document.exitFullscreen().catch(() => {});
          }
        } else if (res.warning) {
          setViolationModal(res.warning);
        }
      } catch {
        // Fallback warning if network briefly drops
      }
    },
    [assessmentId]
  );

  const startProctoredExam = async () => {
    if (!assessmentId) return;
    setError('');
    try {
      // Mandatory Fullscreen API activation before rendering exam questions
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      }

      const data = await apiRequest<StartExamResponse>(`/exams/${assessmentId}/start`, {
        method: 'POST',
      });

      serverOffsetRef.current = Date.parse(data.serverNow) - Date.now();
      setExamData(data);
      setAnswers(data.attempt.answers || {});
      setViolationCount(data.attempt.tabViolationCount || 0);
      activePhaseRef.current = true;
      setPhase('ACTIVE');
    } catch (err) {
      if (document.fullscreenElement) {
        await document.exitFullscreen().catch(() => {});
      }
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Fullscreen activation is required to enter the proctored assessment.');
      }
    }
  };

  // Server-authoritative countdown timer
  useEffect(() => {
    if (phase !== 'ACTIVE' || !examData) return;

    const expiresMs = Date.parse(examData.attempt.expiresAt);
    const tick = () => {
      const serverNowApprox = Date.now() + serverOffsetRef.current;
      const remainingSec = Math.max(0, Math.floor((expiresMs - serverNowApprox) / 1000));
      setSecondsLeft(remainingSec);
      if (remainingSec <= 0) {
        void handleSubmitExam();
      }
    };

    tick();
    const interval = window.setInterval(tick, 1000);
    return () => window.clearInterval(interval);
  }, [phase, examData, handleSubmitExam]);

  // Strict Anti-Tab-Switching, Fullscreen, Clipboard & DevTools Proctoring Listeners
  useEffect(() => {
    if (phase !== 'ACTIVE') return;

    const onVisibilityChange = () => {
      if (document.hidden) {
        void reportViolation('LEFT_TAB', 'Document became hidden (tab switch)');
      }
    };

    const onWindowBlur = () => {
      void reportViolation('WINDOW_BLUR', 'Exam window lost focus');
    };

    const onFullscreenChange = () => {
      if (!document.fullscreenElement) {
        void reportViolation('EXITED_FULLSCREEN', 'User exited fullscreen mode');
      }
    };

    const onClipboardBlock = (e: Event) => {
      e.preventDefault();
      void reportViolation('CLIPBOARD_ATTEMPT', `Blocked ${e.type} event`);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (
        e.key === 'F12' ||
        (e.ctrlKey && e.shiftKey && (key === 'i' || key === 'j' || key === 'c')) ||
        (e.ctrlKey && key === 'u') ||
        (e.altKey && e.key === 'Tab')
      ) {
        e.preventDefault();
        void reportViolation('DEVTOOLS_SHORTCUT', `Blocked shortcut: ${e.key}`);
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('blur', onWindowBlur);
    document.addEventListener('fullscreenchange', onFullscreenChange);
    document.addEventListener('copy', onClipboardBlock);
    document.addEventListener('paste', onClipboardBlock);
    document.addEventListener('cut', onClipboardBlock);
    document.addEventListener('contextmenu', onClipboardBlock);
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('blur', onWindowBlur);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      document.removeEventListener('copy', onClipboardBlock);
      document.removeEventListener('paste', onClipboardBlock);
      document.removeEventListener('cut', onClipboardBlock);
      document.removeEventListener('contextmenu', onClipboardBlock);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [phase, reportViolation]);

  const handleSelectOption = async (questionId: string, optionIndex: number) => {
    if (!assessmentId || phase !== 'ACTIVE') return;
    setAnswers((prev) => ({ ...prev, [questionId]: optionIndex }));
    setSavingStatus('SAVING');
    try {
      await apiRequest(`/exams/${assessmentId}/answer`, {
        method: 'PUT',
        body: JSON.stringify({ questionId, selectedOptionIndex: optionIndex }),
      });
      setSavingStatus('SAVED');
    } catch (err) {
      if (err instanceof ApiError && err.status === 410) {
        activePhaseRef.current = false;
        setResult({
          status: 'AUTO_SUBMITTED_TIMEOUT',
          scorePercent: Number(err.data.scorePercent ?? 0),
          passed: Boolean(err.data.passed),
        });
        setPhase('FINISHED');
      }
    }
  };

  const formatTimer = (totalSec: number) => {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  if (phase === 'LOBBY') {
    return (
      <div className="min-h-[82vh] bg-[#f8fafc] py-12 px-4 sm:px-6 flex items-center justify-center">
        <div className="max-w-xl w-full rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm">
          <div className="bg-[#0a192f] px-6 py-6 border-b border-white/10">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#00ff88]">
              Proctored Examination Entry
            </div>
            <h1 className="mt-1 text-xl font-bold text-white">
              Security &amp; Fullscreen Verification Required
            </h1>
          </div>
          <div className="p-6 space-y-5 text-xs sm:text-sm text-slate-600">
            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
                {error}
              </div>
            )}
            <ul className="space-y-2.5 list-disc pl-5">
              <li>
                The countdown timer is strictly enforced by ExtremeSolutions servers. Refreshing or closing the browser does not pause the clock.
              </li>
              <li>
                Fullscreen mode is mandatory. Exiting fullscreen, switching tabs, or opening developer tools triggers an immediate recorded violation.
              </li>
              <li>
                <strong>2-Strike Termination Policy:</strong> Strike 1 displays a final warning. Strike 2 immediately locks, terminates, and auto-grades your assessment.
              </li>
              <li>
                Every selected answer is auto-saved asynchronously so unstable internet connections will not lose your progress.
              </li>
            </ul>

            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <button
                type="button"
                onClick={startProctoredExam}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg bg-[#0c1f3a] px-5 py-3 text-xs font-bold text-white hover:bg-[#1e3a5f] cursor-pointer"
              >
                <Maximize2 className="w-4 h-4 text-[#00ff88]" />
                Enter Fullscreen &amp; Begin Exam
              </button>
              <Link
                to="/dashboard"
                className="rounded-lg border border-slate-300 px-5 py-3 text-xs font-semibold text-slate-700 text-center hover:bg-slate-50"
              >
                Return to Dashboard
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (phase === 'FINISHED' || phase === 'TERMINATED') {
    const reviewItems = result?.review || [];
    const correctCount = reviewItems.filter((r) => r.isCorrect).length;
    const incorrectCount = reviewItems.length - correctCount;

    return (
      <div className="min-h-screen bg-[#f6f8fb] py-10 px-4 sm:px-6">
        <div className="mx-auto max-w-3xl space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm">
            <div
              className={`px-6 py-6 ${
                phase === 'TERMINATED' ? 'bg-red-950 text-white' : 'bg-[#0a192f] text-white'
              }`}
            >
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider">
                {phase === 'TERMINATED' ? (
                  <>
                    <ShieldAlert className="w-4 h-4 text-red-400" />
                    <span className="text-red-300">Assessment Terminated — Security Violation</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-[#00ff88]" />
                    <span className="text-[#00ff88]">Quiz Submitted &amp; Graded</span>
                  </>
                )}
              </div>
              <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
                <h1 className="text-3xl font-bold">Final Score: {result?.scorePercent ?? 0}%</h1>
                <span
                  className={`rounded-lg px-3 py-1 text-xs font-bold uppercase ${
                    result?.passed
                      ? 'bg-[#00ff88] text-[#0a192f]'
                      : 'bg-red-500/20 text-red-200 border border-red-400/40'
                  }`}
                >
                  {result?.passed ? 'PASSED' : 'DID NOT PASS'}
                </span>
              </div>
            </div>

            <div className="p-6 space-y-4">
              {reviewItems.length > 0 && (
                <div className="grid grid-cols-3 gap-3 text-center text-xs">
                  <div className="rounded-xl border border-slate-200 bg-[#f8fafc] p-3">
                    <div className="text-slate-500">Total Questions</div>
                    <div className="text-lg font-bold text-[#0a192f] mt-0.5">
                      {reviewItems.length}
                    </div>
                  </div>
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                    <div className="text-emerald-700 font-semibold">Correct</div>
                    <div className="text-lg font-bold text-emerald-800 mt-0.5">{correctCount}</div>
                  </div>
                  <div className="rounded-xl border border-red-200 bg-red-50 p-3">
                    <div className="text-red-700 font-semibold">Incorrect</div>
                    <div className="text-lg font-bold text-red-800 mt-0.5">{incorrectCount}</div>
                  </div>
                </div>
              )}

              <Link
                to="/dashboard"
                className="block w-full text-center rounded-xl bg-[#0a192f] px-5 py-3 text-xs font-bold text-white hover:bg-[#00994d] transition-colors"
              >
                Return to Course Dashboard
              </Link>
            </div>
          </div>

          {/* Full Question-by-Question Correct / Incorrect Answer Breakdown */}
          {reviewItems.length > 0 && (
            <div className="space-y-4">
              <h2 className="text-sm font-bold text-[#0a192f] uppercase tracking-wider">
                Answer Review ({correctCount} Correct · {incorrectCount} Incorrect)
              </h2>

              {reviewItems.map((item, idx) => (
                <div
                  key={item.questionId}
                  className={`rounded-2xl border bg-white p-5 space-y-3 ${
                    item.isCorrect ? 'border-emerald-200' : 'border-red-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="text-sm font-bold text-[#0a192f] leading-relaxed">
                      <span className="text-slate-400 mr-1.5">Q{idx + 1}.</span>
                      {item.questionText}
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[10px] font-bold uppercase whitespace-nowrap ${
                        item.isCorrect
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-red-100 text-red-700'
                      }`}
                    >
                      {item.isCorrect ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" /> Correct
                        </>
                      ) : (
                        <>
                          <XCircle className="w-3.5 h-3.5" /> Incorrect
                        </>
                      )}
                    </span>
                  </div>

                  {item.codeSnippet && (
                    <pre className="rounded-lg bg-[#0a192f] text-[#00ff88] p-3 text-xs font-mono overflow-x-auto">
                      <code>{item.codeSnippet}</code>
                    </pre>
                  )}

                  <div className="grid sm:grid-cols-2 gap-2">
                    {item.options.map((opt, optIdx) => {
                      const isCorrectOpt = optIdx === item.correctOptionIndex;
                      const isStudentChoice = optIdx === item.selectedOptionIndex;
                      let styleClass = 'border-slate-200 bg-[#f8fafc] text-slate-600';
                      if (isCorrectOpt) {
                        styleClass =
                          'border-emerald-500 bg-emerald-50 text-emerald-950 font-semibold';
                      } else if (isStudentChoice && !isCorrectOpt) {
                        styleClass = 'border-red-400 bg-red-50 text-red-900 font-semibold';
                      }
                      return (
                        <div
                          key={optIdx}
                          className={`rounded-lg border px-3.5 py-2.5 text-xs flex items-center justify-between gap-2 ${styleClass}`}
                        >
                          <span>
                            <strong className="mr-1.5">{String.fromCharCode(65 + optIdx)}.</strong>
                            {opt}
                          </span>
                          {isCorrectOpt && (
                            <span className="text-[10px] font-bold text-emerald-700 whitespace-nowrap">
                              Correct Answer
                            </span>
                          )}
                          {isStudentChoice && !isCorrectOpt && (
                            <span className="text-[10px] font-bold text-red-700 whitespace-nowrap">
                              Your Choice
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {item.selectedOptionIndex === null && (
                    <div className="text-[11px] font-semibold text-amber-700">
                      You did not select an answer for this question.
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  const questions = examData?.questions || [];
  const currentQ = questions[currentIdx];

  return (
    <div className="min-h-screen bg-[#0a192f] text-white select-none flex flex-col">
      {/* Top Proctored Bar */}
      <div className="border-b border-white/10 bg-[#0c1f3a] px-4 sm:px-8 py-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-[10px] font-bold uppercase tracking-wider text-[#00ff88]">
            Proctored Session Active
          </div>
          <h1 className="text-sm sm:text-base font-bold">{examData?.assessment.title}</h1>
        </div>

        <div className="flex items-center gap-4 text-xs">
          <div className="rounded-md border border-white/15 bg-white/5 px-3 py-1.5">
            Violations:{' '}
            <strong className={violationCount > 0 ? 'text-amber-400' : 'text-white'}>
              {violationCount} / {examData?.assessment.maxTabViolations ?? 2}
            </strong>
          </div>
          <div className="inline-flex items-center gap-1.5 rounded-md border border-[#00ff88]/30 bg-[#00ff88]/10 px-3.5 py-1.5 font-mono text-sm font-bold text-[#00ff88]">
            <Clock className="w-4 h-4" />
            {formatTimer(secondsLeft)}
          </div>
          <button
            type="button"
            onClick={() => setShowConfirmSubmit(true)}
            className="rounded-lg bg-[#00ff88] px-4 py-2 text-xs font-bold text-[#0a192f] hover:bg-[#00cc6a] cursor-pointer"
          >
            Submit Quiz
          </button>
        </div>
      </div>

      {/* Main Question Canvas OR Submit Confirmation Screen */}
      <div className="flex-1 mx-auto w-full max-w-4xl px-4 sm:px-6 py-8">
        {showConfirmSubmit ? (
          <div className="rounded-2xl border border-white/15 bg-[#0f2444] p-6 sm:p-8 space-y-6">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#00ff88]">
                Ready to Submit
              </div>
              <h2 className="mt-1 text-xl sm:text-2xl font-bold text-white">
                Confirm Your Quiz Submission
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-white/70">
                You have answered{' '}
                <strong className="text-white">
                  {Object.keys(answers).length} of {questions.length}
                </strong>{' '}
                question(s). Click any question number below to review before submitting.
              </p>
            </div>

            <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
              {questions.map((q, idx) => {
                const answered = typeof answers[q.id] === 'number';
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => {
                      setCurrentIdx(idx);
                      setShowConfirmSubmit(false);
                    }}
                    className={`rounded-lg py-2 text-xs font-bold border transition-colors cursor-pointer ${
                      answered
                        ? 'border-[#00ff88]/50 bg-[#00ff88]/15 text-[#00ff88]'
                        : 'border-amber-400/50 bg-amber-500/10 text-amber-300'
                    }`}
                  >
                    Q{idx + 1}
                  </button>
                );
              })}
            </div>

            {Object.keys(answers).length < questions.length && (
              <div className="rounded-xl border border-amber-400/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
                {questions.length - Object.keys(answers).length} question(s) are still unanswered
                (highlighted in amber above). You can go back or submit now.
              </div>
            )}

            <div className="pt-4 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setShowConfirmSubmit(false)}
                className="w-full sm:w-auto rounded-xl border border-white/25 px-5 py-3 text-xs font-bold text-white hover:bg-white/10 cursor-pointer"
              >
                Back to Questions
              </button>
              <button
                type="button"
                disabled={submittingExam}
                onClick={() => void handleSubmitExam()}
                className="w-full sm:w-auto rounded-xl bg-[#00ff88] px-7 py-3 text-sm font-bold text-[#0a192f] hover:bg-[#00cc6a] disabled:opacity-60 cursor-pointer"
              >
                {submittingExam ? 'Grading Quiz...' : 'Confirm & Submit Quiz'}
              </button>
            </div>
          </div>
        ) : currentQ ? (
          <div className="rounded-2xl border border-white/10 bg-[#0f2444] p-6 sm:p-8 space-y-6">
            <div className="flex items-center justify-between text-xs text-white/60">
              <span>
                Question {currentIdx + 1} of {questions.length} ({currentQ.points} pts)
              </span>
              <span>
                {savingStatus === 'SAVING'
                  ? 'Saving response...'
                  : savingStatus === 'SAVED'
                    ? 'Response synced to server'
                    : ''}
              </span>
            </div>

            <h2 className="text-base sm:text-lg font-semibold leading-relaxed text-white">
              {currentQ.questionText}
            </h2>

            {currentQ.codeSnippet && (
              <pre className="rounded-xl border border-white/10 bg-[#0a192f] p-4 text-xs font-mono text-[#00ff88] overflow-x-auto">
                <code>{currentQ.codeSnippet}</code>
              </pre>
            )}

            <div className="space-y-3">
              {currentQ.optionsJson.map((option, idx) => {
                const selected = answers[currentQ.id] === idx;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleSelectOption(currentQ.id, idx)}
                    className={`w-full text-left rounded-xl border px-4 py-3.5 text-sm transition-colors cursor-pointer ${
                      selected
                        ? 'border-[#00ff88] bg-[#00ff88]/15 text-white font-semibold'
                        : 'border-white/15 bg-white/5 text-white/85 hover:bg-white/10'
                    }`}
                  >
                    <span className="inline-block w-6 font-mono text-xs text-[#00ff88]">
                      {String.fromCharCode(65 + idx)}.
                    </span>
                    {option}
                  </button>
                );
              })}
            </div>

            <div className="pt-4 border-t border-white/10 flex items-center justify-between">
              <button
                type="button"
                disabled={currentIdx === 0}
                onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                className="rounded-lg border border-white/20 px-4 py-2 text-xs font-semibold text-white disabled:opacity-40 cursor-pointer"
              >
                Previous
              </button>
              {currentIdx >= questions.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setShowConfirmSubmit(true)}
                  className="rounded-lg bg-[#00ff88] text-[#0a192f] px-5 py-2.5 text-xs font-bold hover:bg-[#00cc6a] cursor-pointer"
                >
                  Review &amp; Submit Quiz
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))}
                  className="rounded-lg bg-white text-[#0a192f] px-5 py-2 text-xs font-bold hover:bg-slate-100 cursor-pointer"
                >
                  Next Question
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-white/15 bg-[#0f2444] p-8 text-center space-y-4">
            <h2 className="text-lg font-bold text-white">No Questions Loaded</h2>
            <p className="text-xs text-white/70 max-w-md mx-auto">
              This quiz currently has no published questions. Please notify your tutor or administrator.
            </p>
            <Link
              to="/dashboard"
              className="inline-flex items-center rounded-xl bg-[#00ff88] px-5 py-2.5 text-xs font-bold text-[#0a192f]"
            >
              Return to Student Dashboard
            </Link>
          </div>
        )}
      </div>

      {/* Uncompromising Violation Strike 1 Modal */}
      {violationModal && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-2xl border border-red-500/40 bg-[#0a192f] p-6 space-y-4">
            <div className="flex items-center gap-2.5 text-red-400 font-bold text-sm">
              <AlertTriangle className="w-5 h-5" />
              Proctoring Integrity Alert
            </div>
            <p className="text-xs sm:text-sm text-white/90 leading-relaxed">{violationModal}</p>
            <button
              type="button"
              onClick={async () => {
                setViolationModal(null);
                if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
                  await document.documentElement.requestFullscreen().catch(() => {});
                }
              }}
              className="w-full rounded-lg bg-red-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-red-700 cursor-pointer"
            >
              Acknowledge &amp; Return to Fullscreen
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
