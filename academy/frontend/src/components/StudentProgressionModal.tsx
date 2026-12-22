import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Lock, Maximize2, Minimize2, RotateCcw, Unlock, X } from 'lucide-react';
import { ApiError, apiRequest } from '../lib/api';

interface ProgressionTopic {
  id: string;
  orderIndex: number;
  title: string;
  totalSections?: number;
  cohortCompletedSections?: number;
  overrideCompletedSections?: number | null;
  effectiveCompletedSections?: number;
  progressPercent?: number;
  cohortLocked: boolean;
  cohortCompleted: boolean;
  overrideLocked: boolean | null;
  overrideCompleted: boolean | null;
  effectiveLocked: boolean;
  effectiveCompleted: boolean;
}

interface ProgressionModule {
  id: string;
  weekNumber: number;
  title: string;
  cohortLocked: boolean;
  cohortCompleted: boolean;
  overrideLocked: boolean | null;
  overrideCompleted: boolean | null;
  effectiveLocked: boolean;
  effectiveCompleted: boolean;
  weekProgressPercent?: number;
  topics: ProgressionTopic[];
}

interface ProgressionResponse {
  student: {
    id: string;
    fullName: string;
    email: string;
    cohort: { id: string; name: string; code: string } | null;
  };
  modules: ProgressionModule[];
}

interface StudentProgressionModalProps {
  role: 'admin' | 'tutor';
  studentId: string;
  studentName: string;
  onClose: () => void;
}

export const StudentProgressionModal: React.FC<StudentProgressionModalProps> = ({
  role,
  studentId,
  studentName,
  onClose,
}) => {
  const prefix = role === 'admin' ? '/admin' : '/tutor';
  const [data, setData] = useState<ProgressionResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [expanded, setExpanded] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      const res = await apiRequest<ProgressionResponse>(
        `${prefix}/students/${studentId}/progression`
      );
      setData(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load student progression.');
    } finally {
      setLoading(false);
    }
  }, [prefix, studentId]);

  useEffect(() => {
    void load();
  }, [load]);

  const updateControl = async (
    targetType: 'MODULE' | 'TOPIC',
    targetId: string,
    patch: { isLocked?: boolean | null; isCompleted?: boolean | null; completedSections?: number | null }
  ) => {
    setSavingKey(`${targetType}:${targetId}`);
    setError('');
    try {
      await apiRequest(`${prefix}/students/${studentId}/progression`, {
        method: 'PUT',
        body: JSON.stringify({ targetType, targetId, ...patch }),
      });
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to update progression.');
    } finally {
      setSavingKey(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-6">
      <div
        className={`w-full rounded-2xl border border-slate-200 bg-white shadow-2xl flex flex-col transition-all duration-200 ${
          expanded ? 'max-w-6xl h-[88vh]' : 'max-w-4xl max-h-[85vh]'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-4">
          <div>
            <h3 className="text-base font-bold text-[#0a192f]">
              Individual Course Progress &amp; Locks — {studentName}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {data?.student.cohort
                ? `${data.student.cohort.name} (${data.student.cohort.code}) · Overrides apply to this student only; reset any item to inherit cohort status.`
                : 'Manage individual week & topic locks and completion for 1-on-1 pacing.'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              {expanded ? (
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
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-700">
              {error}
            </div>
          )}

          {loading ? (
            <div className="py-12 text-center text-xs text-slate-500">
              Loading cohort modules and individual progression...
            </div>
          ) : !data || data.modules.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500">
              No published modules found for this student&apos;s cohort yet.
            </div>
          ) : (
            data.modules.map((m) => {
              const modBusy = savingKey === `MODULE:${m.id}`;
              const hasModOverride = m.overrideLocked !== null || m.overrideCompleted !== null;
              return (
                <div
                  key={m.id}
                  className="rounded-xl border border-slate-200 bg-[#f8fafc] p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-[#0a192f]">
                          Week {m.weekNumber}: {m.title}
                        </span>
                        <span className="rounded-full bg-[#0a192f]/10 px-2 py-0.5 text-[10px] font-bold text-[#0a192f]">
                          {m.weekProgressPercent ?? (m.effectiveCompleted ? 100 : 0)}%
                        </span>
                        {m.effectiveCompleted ? (
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                            Completed
                          </span>
                        ) : (
                          <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                            In Progress
                          </span>
                        )}
                        {m.effectiveLocked && (
                          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                            Locked
                          </span>
                        )}
                        {hasModOverride && (
                          <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-800">
                            Individual Override
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        disabled={modBusy}
                        onClick={() =>
                          void updateControl('MODULE', m.id, { isLocked: !m.effectiveLocked })
                        }
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold border cursor-pointer disabled:opacity-50 ${
                          m.effectiveLocked
                            ? 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                            : 'border-slate-300 bg-white text-slate-700 hover:border-[#0a192f]'
                        }`}
                      >
                        {m.effectiveLocked ? (
                          <>
                            <Unlock className="w-3 h-3" /> Unlock Week
                          </>
                        ) : (
                          <>
                            <Lock className="w-3 h-3" /> Lock Week
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        disabled={modBusy}
                        onClick={() =>
                          void updateControl('MODULE', m.id, {
                            isCompleted: !m.effectiveCompleted,
                          })
                        }
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer disabled:opacity-50 ${
                          m.effectiveCompleted
                            ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                            : 'bg-[#0a192f] text-white hover:bg-[#00994d]'
                        }`}
                      >
                        <CheckCircle2 className="w-3 h-3" />
                        {m.effectiveCompleted ? 'Completed' : 'Mark Complete'}
                      </button>
                      {hasModOverride && (
                        <button
                          type="button"
                          disabled={modBusy}
                          onClick={() =>
                            void updateControl('MODULE', m.id, {
                              isLocked: null,
                              isCompleted: null,
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-500 hover:text-[#0a192f] cursor-pointer"
                          title="Reset to cohort default"
                        >
                          <RotateCcw className="w-3 h-3" /> Cohort Default
                        </button>
                      )}
                    </div>
                  </div>

                  {m.topics.length > 0 && (
                    <div className="space-y-1.5 pl-3 border-l-2 border-slate-200">
                      {m.topics.map((t) => {
                        const topBusy = savingKey === `TOPIC:${t.id}`;
                        const hasTopOverride =
                          t.overrideLocked !== null ||
                          t.overrideCompleted !== null ||
                          t.overrideCompletedSections !== null;
                        const totalSec = Math.max(1, t.totalSections ?? 1);
                        const doneSec = t.effectiveCompletedSections ?? (t.effectiveCompleted ? totalSec : 0);
                        const pct = t.progressPercent ?? Math.round((doneSec / totalSec) * 100);
                        return (
                          <div
                            key={t.id}
                            className="rounded-lg border border-slate-200 bg-white px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
                          >
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-semibold text-[#0a192f]">
                                Topic {t.orderIndex}: {t.title}
                              </span>
                              <span className="rounded bg-[#00994d]/10 px-1.5 py-0.5 text-[10px] font-bold text-[#00994d]">
                                {doneSec}/{totalSec} sections · {pct}%
                              </span>
                              {t.effectiveCompleted && (
                                <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                                  Done
                                </span>
                              )}
                              {t.effectiveLocked && (
                                <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                                  Locked
                                </span>
                              )}
                              {hasTopOverride && (
                                <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700">
                                  Custom
                                </span>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <div className="inline-flex items-center rounded border border-slate-200 bg-slate-50">
                                <button
                                  type="button"
                                  disabled={topBusy || doneSec <= 0}
                                  onClick={() =>
                                    void updateControl('TOPIC', t.id, {
                                      completedSections: Math.max(0, doneSec - 1),
                                    })
                                  }
                                  className="px-1.5 py-0.5 text-[11px] font-bold text-slate-700 hover:bg-slate-200 disabled:opacity-40 cursor-pointer"
                                  title="Decrease covered sections"
                                >
                                  −
                                </button>
                                <span className="px-1.5 text-[10px] font-bold text-[#0a192f]">
                                  {doneSec}/{totalSec}
                                </span>
                                <button
                                  type="button"
                                  disabled={topBusy || doneSec >= totalSec}
                                  onClick={() =>
                                    void updateControl('TOPIC', t.id, {
                                      completedSections: Math.min(totalSec, doneSec + 1),
                                    })
                                  }
                                  className="px-1.5 py-0.5 text-[11px] font-bold text-slate-700 hover:bg-slate-200 disabled:opacity-40 cursor-pointer"
                                  title="Increase covered sections"
                                >
                                  +
                                </button>
                              </div>
                              <button
                                type="button"
                                disabled={topBusy}
                                onClick={() =>
                                  void updateControl('TOPIC', t.id, {
                                    isLocked: !t.effectiveLocked,
                                  })
                                }
                                className={`inline-flex items-center gap-1 rounded px-2 py-1 text-[10px] font-bold border cursor-pointer disabled:opacity-50 ${
                                  t.effectiveLocked
                                    ? 'border-amber-300 bg-amber-50 text-amber-900'
                                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-[#0a192f]'
                                }`}
                              >
                                {t.effectiveLocked ? (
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
                                disabled={topBusy}
                                onClick={() =>
                                  void updateControl('TOPIC', t.id, {
                                    isCompleted: !t.effectiveCompleted,
                                  })
                                }
                                className={`inline-flex items-center gap-1 rounded px-2 py-1 text-[10px] font-bold cursor-pointer disabled:opacity-50 ${
                                  t.effectiveCompleted
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-[#0a192f] text-white hover:bg-[#00994d]'
                                }`}
                              >
                                <CheckCircle2 className="w-3 h-3" />
                                {t.effectiveCompleted ? 'Completed' : 'Mark Done'}
                              </button>
                              {hasTopOverride && (
                                <button
                                  type="button"
                                  disabled={topBusy}
                                  onClick={() =>
                                    void updateControl('TOPIC', t.id, {
                                      isLocked: null,
                                      isCompleted: null,
                                      completedSections: null,
                                    })
                                  }
                                  className="rounded border border-slate-200 px-1.5 py-1 text-[10px] font-semibold text-slate-500 hover:text-[#0a192f] cursor-pointer"
                                  title="Reset to cohort default"
                                >
                                  Reset
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
