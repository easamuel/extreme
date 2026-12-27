import React, { useCallback, useEffect, useState } from 'react';
import { ApiError, apiRequest } from '../lib/api';
import { TRACK_LABELS, Track } from '../context/AuthContext';

interface TrackChangeItem {
  id: string;
  fromTrack: Track;
  toTrack: Track;
  reason: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  adminNote: string | null;
  createdAt: string;
  reviewedAt: string | null;
}

interface TrackChangeStatusResponse {
  currentTrack: Track;
  currentCohort: { id: string; name: string; code: string } | null;
  hasStarted: boolean;
  hasPendingRequest: boolean;
  hasUsedChangeRequest?: boolean;
  canRequestChange: boolean;
  requests: TrackChangeItem[];
}

const ALL_TRACKS: Track[] = [
  'AI_SOFTWARE_DEVELOPMENT',
  'AI_AUTOMATION',
  'PRODUCT_MANAGEMENT',
  'NO_CODE_WEB_DEVELOPMENT',
  'FRONTEND_WEB_DEVELOPMENT',
  'BACKEND_WEB_DEVELOPMENT',
  'SOCIAL_MEDIA_MANAGEMENT',
];

export const TrackChangeRequestCard: React.FC = () => {
  const [status, setStatus] = useState<TrackChangeStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [toTrack, setToTrack] = useState<Track | ''>('');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadStatus = useCallback(async () => {
    try {
      const res = await apiRequest<TrackChangeStatusResponse>('/student/track-change');
      setStatus(res);
    } catch {
      // handled silently
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!toTrack) {
      setError('Please choose the programme you want to switch to.');
      return;
    }
    setSubmitting(true);
    setError('');
    setSuccess('');
    try {
      await apiRequest('/student/track-change', {
        method: 'POST',
        body: JSON.stringify({ toTrack, reason }),
      });
      setSuccess(
        'Your programme change request has been sent to the Admin team. You will receive an email once reviewed.'
      );
      setToTrack('');
      setReason('');
      await loadStatus();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Unable to submit programme change request.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 max-w-xl text-xs text-slate-500">
        Checking programme change eligibility...
      </div>
    );
  }

  if (!status) return null;

  const selectableTracks = ALL_TRACKS.filter((t) => t !== status.currentTrack);
  const hasUsedChangeRequest = status.hasUsedChangeRequest ?? status.requests.length > 0;
  const latestRequest = status.requests[0] ?? null;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 max-w-xl space-y-4">
      <div>
        <h3 className="text-base font-bold text-[#0a192f]">Request Programme Change</h3>
        <p className="mt-1 text-xs text-slate-500 leading-relaxed">
          You can request a one-time programme switch before starting any lessons, quizzes or
          assignments. All switches require Admin approval.
        </p>
      </div>

      {status.hasPendingRequest ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <span className="font-bold">Pending Admin Approval:</span> Your programme change request
          is currently being reviewed. You will be notified by email once approved or declined.
        </div>
      ) : hasUsedChangeRequest ? (
        <div
          className={`rounded-xl border px-4 py-3 text-xs ${
            latestRequest?.status === 'APPROVED'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-slate-200 bg-[#f8fafc] text-slate-700'
          }`}
        >
          <span className="font-bold">
            {latestRequest?.status === 'APPROVED'
              ? 'Programme Change Completed:'
              : 'One-Time Request Used:'}
          </span>{' '}
          You have already used your one-time programme change request. Further programme switches
          are not available from your dashboard.
        </div>
      ) : status.hasStarted ? (
        <div className="rounded-xl border border-slate-200 bg-[#f8fafc] px-4 py-3 text-xs text-slate-700">
          <span className="font-bold text-[#0a192f]">Programme Locked:</span> You have already
          started coursework in{' '}
          <span className="font-semibold">{TRACK_LABELS[status.currentTrack]}</span>, so switching
          to another programme is no longer available.
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
              Switch To Programme
            </label>
            <select
              value={toTrack}
              onChange={(e) => setToTrack(e.target.value as Track)}
              required
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-medium text-[#0a192f] focus:border-[#00994d] focus:outline-none"
            >
              <option value="">-- Select New Programme --</option>
              {selectableTracks.map((t) => (
                <option key={t} value={t}>
                  {TRACK_LABELS[t]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
              Reason for Switching
            </label>
            <textarea
              rows={3}
              required
              minLength={5}
              maxLength={1000}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Briefly explain why you would like to switch programmes..."
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs text-[#0a192f] focus:border-[#00994d] focus:outline-none"
            />
          </div>

          {error && <p className="text-xs font-semibold text-red-700">{error}</p>}
          {success && <p className="text-xs font-semibold text-[#00994d]">{success}</p>}

          <button
            type="submit"
            disabled={submitting}
            className="rounded-xl bg-[#0a192f] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#00994d] disabled:opacity-60 transition-colors cursor-pointer"
          >
            {submitting ? 'Submitting Request...' : 'Submit Programme Change Request'}
          </button>
        </form>
      )}

      {status.requests.length > 0 && (
        <div className="pt-4 border-t border-slate-100 space-y-2">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Request History
          </div>
          {status.requests.map((r) => (
            <div
              key={r.id}
              className="rounded-xl border border-slate-200 bg-[#f8fafc] px-3.5 py-2.5 text-xs space-y-1"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-[#0a192f]">
                  {TRACK_LABELS[r.fromTrack]} → {TRACK_LABELS[r.toTrack]}
                </span>
                <span
                  className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                    r.status === 'APPROVED'
                      ? 'bg-emerald-100 text-emerald-800'
                      : r.status === 'REJECTED'
                        ? 'bg-red-100 text-red-800'
                        : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {r.status}
                </span>
              </div>
              <p className="text-slate-600">{r.reason}</p>
              {r.adminNote && (
                <p className="text-[11px] text-slate-500">
                  <span className="font-semibold text-[#0a192f]">Admin note:</span> {r.adminNote}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
