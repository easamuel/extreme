import React, { useCallback, useEffect, useState } from 'react';
import { Award, CheckCircle2, RefreshCw, XCircle } from 'lucide-react';
import { ApiError, apiRequest, formatNgn } from '../lib/api';
import { TRACK_LABELS, type Track } from '../context/AuthContext';

interface ScholarshipApplicationItem {
  id: string;
  fullName: string;
  email: string;
  phoneNumber: string;
  whatsappNumber: string | null;
  track: Track;
  motivation: string | null;
  status: 'PENDING' | 'APPROVED' | 'DECLINED';
  adminNote: string | null;
  assignedCohortId: string | null;
  approvedUserId: string | null;
  reviewedAt: string | null;
  createdAt: string;
}

interface CohortOption {
  id: string;
  name: string;
  code: string;
  track: Track;
  scholarshipFeeNgn: number;
}

interface ApplicationsResponse {
  globalSeatLimit: number;
  globalPaidSeats: number;
  globalRemainingSeats: number;
  applications: ScholarshipApplicationItem[];
  cohorts: CohortOption[];
}

export const AdminScholarshipApplicationsPanel: React.FC<{ onReviewed?: () => void }> = ({
  onReviewed,
}) => {
  const [data, setData] = useState<ApplicationsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [cohortSelections, setCohortSelections] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<ApplicationsResponse>('/admin/scholarship-applications');
      setData(res);
      setCohortSelections((prev) => {
        const next = { ...prev };
        for (const app of res.applications) {
          if (!next[app.id]) {
            const match = res.cohorts.find((c) => c.track === app.track) || res.cohorts[0];
            if (match) next[app.id] = match.id;
          }
        }
        return next;
      });
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleDecision = async (appId: string, decision: 'APPROVED' | 'DECLINED') => {
    setBusyId(appId);
    setNotice('');
    setError('');
    try {
      await apiRequest(`/admin/scholarship-applications/${appId}/review`, {
        method: 'POST',
        body: JSON.stringify({
          decision,
          cohortId: cohortSelections[appId] || undefined,
          adminNote: notes[appId]?.trim() || undefined,
        }),
      });
      setNotice(
        decision === 'APPROVED'
          ? 'Application approved — student account created and admission email sent.'
          : 'Application declined and update email sent.'
      );
      await load();
      onReviewed?.();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to process application.');
    } finally {
      setBusyId(null);
    }
  };

  const pendingCount = (data?.applications || []).filter((a) => a.status === 'PENDING').length;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Award className="w-4 h-4 text-[#00994d]" />
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#0a192f]">
            Scholarship Seats &amp; Next-Cohort Applications
          </h3>
          {pendingCount > 0 && (
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
              {pendingCount} Pending
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {data && (
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-[#0a192f]">
              Current Intake: {data.globalPaidSeats}/{data.globalSeatLimit} Paid
            </span>
          )}
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:text-[#0a192f] cursor-pointer"
          >
            <RefreshCw className="w-3 h-3" />
            Refresh
          </button>
        </div>
      </div>

      {notice && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
          {notice}
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <p className="text-xs text-slate-500">Loading scholarship applications...</p>
      ) : !data || data.applications.length === 0 ? (
        <p className="text-xs text-slate-500">
          No next-cohort scholarship applications yet. Once all {data?.globalSeatLimit ?? 50} paid
          scholarship seats are filled, new applicants on /scholarship will appear here for your
          approval.
        </p>
      ) : (
        <div className="space-y-3">
          {data.applications.map((app) => {
            const trackCohorts = data.cohorts.filter((c) => c.track === app.track);
            const cohortList = trackCohorts.length > 0 ? trackCohorts : data.cohorts;
            return (
              <div
                key={app.id}
                className="rounded-xl border border-slate-200 bg-[#f8fafc] p-4 space-y-2.5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#0a192f]">{app.fullName}</div>
                    <div className="text-[11px] text-slate-500 break-all">
                      {app.email} &middot; {app.phoneNumber}
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                      app.status === 'APPROVED'
                        ? 'bg-emerald-100 text-emerald-800'
                        : app.status === 'DECLINED'
                          ? 'bg-red-100 text-red-700'
                          : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {app.status}
                  </span>
                </div>

                <div className="text-xs text-slate-700">
                  Programme: <strong className="text-[#0a192f]">{TRACK_LABELS[app.track]}</strong>
                </div>

                {app.motivation && (
                  <p className="text-xs text-slate-600 bg-white rounded-lg border border-slate-200 px-3 py-2">
                    &ldquo;{app.motivation}&rdquo;
                  </p>
                )}

                {app.status === 'PENDING' && (
                  <div className="pt-1 space-y-2.5">
                    <div className="grid sm:grid-cols-2 gap-2">
                      <select
                        value={cohortSelections[app.id] || ''}
                        onChange={(e) =>
                          setCohortSelections((prev) => ({ ...prev, [app.id]: e.target.value }))
                        }
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-[#0a192f]"
                      >
                        {cohortList.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name} ({formatNgn(c.scholarshipFeeNgn)})
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={notes[app.id] || ''}
                        onChange={(e) =>
                          setNotes((prev) => ({ ...prev, [app.id]: e.target.value }))
                        }
                        placeholder="Optional note to include in email..."
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-[#0a192f]"
                      />
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={busyId === app.id}
                        onClick={() => void handleDecision(app.id, 'APPROVED')}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#00994d] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#007a3d] disabled:opacity-50 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {busyId === app.id ? 'Processing...' : 'Approve & Email Admission'}
                      </button>
                      <button
                        type="button"
                        disabled={busyId === app.id}
                        onClick={() => void handleDecision(app.id, 'DECLINED')}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-bold text-red-700 hover:bg-red-50 disabled:opacity-50 cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        Decline
                      </button>
                    </div>
                  </div>
                )}

                {app.status !== 'PENDING' && app.adminNote && (
                  <div className="text-[11px] text-slate-500">Admin note: {app.adminNote}</div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
