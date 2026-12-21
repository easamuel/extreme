import React, { useCallback, useEffect, useState } from 'react';
import { ApiError, apiRequest } from '../lib/api';
import { TRACK_LABELS, Track } from '../context/AuthContext';

interface AdminTrackChangeItem {
  id: string;
  userId: string;
  fromTrack: Track;
  toTrack: Track;
  reason: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  adminNote: string | null;
  createdAt: string;
  studentHasStarted: boolean;
  user: {
    id: string;
    fullName: string;
    email: string;
    track: Track;
    enrollmentStatus: string;
    cohort: { id: string; name: string; code: string } | null;
  };
}

export const AdminTrackChangePanel: React.FC<{ onReviewed: () => void }> = ({ onReviewed }) => {
  const [requests, setRequests] = useState<AdminTrackChangeItem[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await apiRequest<{ requests: AdminTrackChangeItem[] }>(
        '/admin/track-change-requests'
      );
      setRequests(res.requests);
    } catch {
      // handled silently
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleReview = async (id: string, decision: 'APPROVED' | 'REJECTED') => {
    setBusyId(id);
    setError('');
    setFeedback('');
    try {
      await apiRequest(`/admin/track-change-requests/${id}/review`, {
        method: 'POST',
        body: JSON.stringify({
          decision,
          adminNote: notes[id]?.trim() || undefined,
        }),
      });
      setFeedback(
        decision === 'APPROVED'
          ? 'Programme switch approved and student notified by email.'
          : 'Programme change request rejected and student notified by email.'
      );
      await load();
      onReviewed();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to review programme change.');
    } finally {
      setBusyId(null);
    }
  };

  const pendingCount = requests.filter((r) => r.status === 'PENDING').length;

  if (requests.length === 0) return null;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-bold uppercase tracking-wider text-[#0a192f]">
          Programme Change Requests ({pendingCount} Pending)
        </h3>
      </div>

      {error && <p className="text-xs font-semibold text-red-700">{error}</p>}
      {feedback && <p className="text-xs font-semibold text-[#00994d]">{feedback}</p>}

      <div className="space-y-3">
        {requests.map((r) => (
          <div
            key={r.id}
            className="rounded-xl border border-slate-200 bg-[#f8fafc] p-3.5 text-xs space-y-2"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-bold text-[#0a192f]">{r.user.fullName}</span>{' '}
                <span className="text-slate-500">({r.user.email})</span>
              </div>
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

            <div className="font-semibold text-[#0a192f]">
              {TRACK_LABELS[r.fromTrack]} → {TRACK_LABELS[r.toTrack]}
            </div>
            <p className="text-slate-600">{r.reason}</p>

            {r.status === 'PENDING' && r.studentHasStarted && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[11px] font-semibold text-red-800">
                Blocked: This student has already started coursework in their current programme.
              </div>
            )}

            {r.status === 'PENDING' && (
              <div className="space-y-2 pt-1">
                <input
                  type="text"
                  value={notes[r.id] || ''}
                  onChange={(e) => setNotes((prev) => ({ ...prev, [r.id]: e.target.value }))}
                  placeholder="Optional admin note (included in student email)..."
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-[#0a192f]"
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busyId === r.id || r.studentHasStarted}
                    onClick={() => handleReview(r.id, 'APPROVED')}
                    className="rounded-lg bg-[#00994d] px-3.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#007a3d] disabled:opacity-40 cursor-pointer"
                  >
                    {busyId === r.id ? 'Processing...' : 'Approve & Switch'}
                  </button>
                  <button
                    type="button"
                    disabled={busyId === r.id}
                    onClick={() => handleReview(r.id, 'REJECTED')}
                    className="rounded-lg bg-red-100 px-3.5 py-1.5 text-[11px] font-bold text-red-800 hover:bg-red-200 disabled:opacity-40 cursor-pointer"
                  >
                    Reject
                  </button>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
