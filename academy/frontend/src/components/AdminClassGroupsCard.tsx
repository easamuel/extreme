import React, { useState } from 'react';
import { Calendar, Plus, Trash2, Users, Video } from 'lucide-react';
import { ApiError, apiRequest, formatNgn } from '../lib/api';

export interface ClassGroupItem {
  id: string;
  cohortId: string;
  name: string;
  scheduleDays: string;
  scheduleTime: string;
  zoomJoinUrl: string | null;
  maxStudents: number;
  tutorId: string | null;
  tutor: { id: string; fullName: string; email: string } | null;
  _count?: { students: number };
}

interface AdvisorOpt {
  id: string;
  fullName: string;
  email: string;
  role: string;
}

interface AdminClassGroupsCardProps {
  cohort: {
    id: string;
    code: string;
    name: string;
    scholarshipSeatLimit?: number;
    scholarshipFeeNgn?: number;
    scholarshipOpen?: boolean;
    paidScholarshipSeats?: number;
    classGroups?: ClassGroupItem[];
  };
  advisors: AdvisorOpt[];
  onRefresh: () => Promise<void>;
  onNotice: (msg: string) => void;
  onError: (msg: string) => void;
}

export const AdminClassGroupsCard: React.FC<AdminClassGroupsCardProps> = ({
  cohort,
  advisors,
  onRefresh,
  onNotice,
  onError,
}) => {
  const [name, setName] = useState('');
  const [scheduleDays, setScheduleDays] = useState('Monday, Wednesday, Friday');
  const [scheduleTime, setScheduleTime] = useState('7:00 PM WAT');
  const [zoomJoinUrl, setZoomJoinUrl] = useState('');
  const [maxStudents, setMaxStudents] = useState('15');
  const [tutorId, setTutorId] = useState('');
  const [creating, setCreating] = useState(false);

  const [seatLimit, setSeatLimit] = useState(String(cohort.scholarshipSeatLimit ?? 50));
  const [feeNgn, setFeeNgn] = useState(String(cohort.scholarshipFeeNgn ?? 26000));
  const [schOpen, setSchOpen] = useState(cohort.scholarshipOpen ?? true);
  const [savingSch, setSavingSch] = useState(false);

  const groups = cohort.classGroups || [];

  const handleSaveScholarship = async () => {
    setSavingSch(true);
    onError('');
    try {
      await apiRequest(`/admin/cohorts/${cohort.id}/scholarship`, {
        method: 'PATCH',
        body: JSON.stringify({
          scholarshipSeatLimit: Math.max(1, Number(seatLimit) || 50),
          scholarshipFeeNgn: Math.max(1000, Number(feeNgn) || 26000),
          scholarshipOpen: schOpen,
        }),
      });
      onNotice(`Updated scholarship settings for ${cohort.code}.`);
      await onRefresh();
    } catch (err) {
      onError(err instanceof ApiError ? err.message : 'Unable to save scholarship settings.');
    } finally {
      setSavingSch(false);
    }
  };

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setCreating(true);
    onError('');
    try {
      await apiRequest(`/admin/cohorts/${cohort.id}/groups`, {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          scheduleDays: scheduleDays.trim(),
          scheduleTime: scheduleTime.trim(),
          zoomJoinUrl: zoomJoinUrl.trim(),
          maxStudents: Math.max(1, Number(maxStudents) || 15),
          tutorId: tutorId || null,
        }),
      });
      setName('');
      setZoomJoinUrl('');
      onNotice(`Created class stream "${name.trim()}" under ${cohort.code}.`);
      await onRefresh();
    } catch (err) {
      onError(err instanceof ApiError ? err.message : 'Unable to create class stream.');
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteGroup = async (groupId: string, groupName: string) => {
    if (!window.confirm(`Delete class stream "${groupName}"? Students in it will become unassigned.`)) {
      return;
    }
    onError('');
    try {
      await apiRequest(`/admin/groups/${groupId}`, { method: 'DELETE' });
      onNotice(`Deleted class stream "${groupName}".`);
      await onRefresh();
    } catch (err) {
      onError(err instanceof ApiError ? err.message : 'Unable to delete class stream.');
    }
  };

  return (
    <div className="space-y-4">
      {/* Scholarship Seat Settings Bar */}
      <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-bold text-[#0a192f]">
              Scholarship Intake Settings ({cohort.code})
            </div>
            <div className="text-[11px] text-slate-600">
              Paid scholarship seats in this cohort:{' '}
              <strong className="text-[#00994d]">{cohort.paidScholarshipSeats ?? 0}</strong> · Live
              page at <code>/scholarship</code>
            </div>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-bold text-[#0a192f] cursor-pointer">
            <input
              type="checkbox"
              checked={schOpen}
              onChange={(e) => setSchOpen(e.target.checked)}
            />
            Scholarship Open
          </label>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
              Seat Cap (Intake)
            </label>
            <input
              type="number"
              min={1}
              max={5000}
              value={seatLimit}
              onChange={(e) => setSeatLimit(e.target.value)}
              className="w-24 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-[#0a192f]"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
              One-Time Fee (₦)
            </label>
            <input
              type="number"
              min={1000}
              max={500000}
              value={feeNgn}
              onChange={(e) => setFeeNgn(e.target.value)}
              className="w-28 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-[#0a192f]"
            />
          </div>
          <button
            type="button"
            disabled={savingSch}
            onClick={handleSaveScholarship}
            className="rounded-lg bg-[#0a192f] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#00994d] disabled:opacity-50 cursor-pointer"
          >
            {savingSch ? 'Saving...' : `Save (${formatNgn(Number(feeNgn) || 26000)})`}
          </button>
        </div>
      </div>

      {/* Class Groups / Tutor Streams */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-xs font-bold text-[#0a192f] flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-[#00994d]" />
              Class Streams &amp; Tutor Schedules ({groups.length})
            </div>
            <p className="text-[11px] text-slate-500">
              Split students into smaller streams with separate days, times, Zoom links, and Tutors.
              Assign students to a stream in Students &amp; Follow-Up.
            </p>
          </div>
        </div>

        {groups.length > 0 && (
          <div className="space-y-2">
            {groups.map((g) => (
              <div
                key={g.id}
                className="rounded-lg border border-slate-200 bg-[#f8fafc] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div className="space-y-0.5">
                  <div className="font-bold text-[#0a192f] flex flex-wrap items-center gap-2">
                    <span>{g.name}</span>
                    <span className="rounded bg-[#0a192f]/10 px-1.5 py-0.5 text-[10px] font-bold text-[#0a192f]">
                      {g._count?.students ?? 0} / {g.maxStudents} students
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-600 flex flex-wrap items-center gap-3">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3 h-3 text-[#00994d]" />
                      {g.scheduleDays} · {g.scheduleTime}
                    </span>
                    <span>
                      Tutor:{' '}
                      <strong className="text-[#0a192f]">
                        {g.tutor ? g.tutor.fullName : 'Unassigned'}
                      </strong>
                    </span>
                    {g.zoomJoinUrl && (
                      <a
                        href={g.zoomJoinUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-[#00994d] hover:underline"
                      >
                        <Video className="w-3 h-3" /> Zoom Link
                      </a>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleDeleteGroup(g.id, g.name)}
                  className="inline-flex items-center gap-1 rounded border border-red-200 bg-white px-2 py-1 text-[10px] font-bold text-red-700 hover:bg-red-50 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" /> Remove
                </button>
              </div>
            ))}
          </div>
        )}

        <form
          onSubmit={handleCreateGroup}
          className="pt-2 border-t border-slate-100 grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5"
        >
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Stream name (e.g. Stream A — Evening)"
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs text-[#0a192f]"
          />
          <input
            type="text"
            required
            value={scheduleDays}
            onChange={(e) => setScheduleDays(e.target.value)}
            placeholder="Days (e.g. Mon, Wed, Fri)"
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs text-[#0a192f]"
          />
          <input
            type="text"
            required
            value={scheduleTime}
            onChange={(e) => setScheduleTime(e.target.value)}
            placeholder="Time (e.g. 7:00 PM WAT)"
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs text-[#0a192f]"
          />
          <select
            value={tutorId}
            onChange={(e) => setTutorId(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs text-[#0a192f]"
          >
            <option value="">-- Assign Tutor (Optional) --</option>
            {advisors.map((a) => (
              <option key={a.id} value={a.id}>
                {a.fullName} ({a.role})
              </option>
            ))}
          </select>
          <input
            type="url"
            value={zoomJoinUrl}
            onChange={(e) => setZoomJoinUrl(e.target.value)}
            placeholder="Stream Zoom URL (Optional)"
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs text-[#0a192f]"
          />
          <div className="flex gap-2">
            <input
              type="number"
              min={1}
              max={200}
              value={maxStudents}
              onChange={(e) => setMaxStudents(e.target.value)}
              title="Max students in this stream"
              className="w-20 rounded-lg border border-slate-300 px-2.5 py-2 text-xs text-[#0a192f]"
            />
            <button
              type="submit"
              disabled={creating}
              className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-[#00994d] px-3 py-2 text-xs font-bold text-white hover:bg-[#007a3d] disabled:opacity-50 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              {creating ? 'Adding...' : 'Add Stream'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
