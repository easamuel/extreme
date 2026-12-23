import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { TRACK_LABELS, type Track, useAuth } from '../context/AuthContext';
import { ApiError, apiRequest, formatNgn } from '../lib/api';
import { SeoHead } from '../components/SeoHead';
import { trackEvent } from '../lib/analytics';

interface ScholarshipCohortItem {
  id: string;
  name: string;
  code: string;
  track: Track;
  tuitionAmountNgn: number;
  scholarshipSeatLimit: number;
  scholarshipFeeNgn: number;
  scholarshipOpen: boolean;
  startDate: string;
  endDate: string;
  intakeWave: string;
  seatLimit: number;
  paidSeats: number;
  remainingSeats: number;
  isFull: boolean;
}

interface ScholarshipStatusResponse {
  feeNgn: number;
  commitmentFeeNgn: number;
  processingFeeNgn: number;
  standardTuitionNgn: number;
  seatLimit: number;
  paidSeats: number;
  remainingSeats: number;
  isCurrentIntakeFull: boolean;
  cohorts: ScholarshipCohortItem[];
}

const ALL_TRACKS: Track[] = [
  'FRONTEND_WEB_DEVELOPMENT',
  'BACKEND_WEB_DEVELOPMENT',
  'AI_SOFTWARE_DEVELOPMENT',
  'AI_AUTOMATION',
  'NO_CODE_WEB_DEVELOPMENT',
  'PRODUCT_MANAGEMENT',
];

export const ScholarshipPage: React.FC = () => {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [status, setStatus] = useState<ScholarshipStatusResponse | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);

  const [track, setTrack] = useState<Track>('FRONTEND_WEB_DEVELOPMENT');
  const [cohortId, setCohortId] = useState<string>('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest<ScholarshipStatusResponse>('/auth/scholarship/status', { skipAuthRefresh: true })
      .then((res) => setStatus(res))
      .catch(() => {})
      .finally(() => setLoadingStatus(false));
  }, []);

  const cohortsForTrack = useMemo(() => {
    if (!status) return [];
    return status.cohorts.filter((c) => c.track === track);
  }, [status, track]);

  useEffect(() => {
    if (cohortsForTrack.length === 0) {
      setCohortId('');
      return;
    }
    const openOne = cohortsForTrack.find((c) => !c.isFull) || cohortsForTrack[0];
    setCohortId(openOne.id);
  }, [cohortsForTrack]);

  const selectedCohort = useMemo(
    () => cohortsForTrack.find((c) => c.id === cohortId) || cohortsForTrack[0] || null,
    [cohortsForTrack, cohortId]
  );

  const feeNgn = selectedCohort?.scholarshipFeeNgn ?? status?.feeNgn ?? 26000;
  const standardNgn = selectedCohort?.tuitionAmountNgn ?? status?.standardTuitionNgn ?? 150000;
  const scholarshipCoverNgn = Math.max(0, standardNgn - 25000);
  const seatLimit = selectedCohort?.seatLimit ?? status?.seatLimit ?? 50;
  const paidSeats = selectedCohort?.paidSeats ?? status?.paidSeats ?? 0;
  const remainingSeats = selectedCohort?.remainingSeats ?? status?.remainingSeats ?? seatLimit;
  const seatPct = Math.min(100, Math.round((paidSeats / Math.max(1, seatLimit)) * 100));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await register({
        fullName,
        email,
        phoneNumber,
        whatsappNumber: whatsappNumber || phoneNumber,
        password,
        track,
        cohortId: selectedCohort?.id,
        scholarship: true,
      });
      trackEvent('sign_up', { method: 'scholarship', track });
      navigate('/checkout');
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Unable to complete scholarship registration. Please check your details.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-white min-h-screen">
      <SeoHead
        title="Partial Tuition Scholarship (₦26,000) | ExtremeSolutions Academy"
        description="Apply for one of 50 subsidised scholarship seats at ExtremeSolutions Academy. Live classes 3 days a week, 1-on-1 mentorship, and real-world projects for ₦26,000 one-time."
        path="/scholarship"
      />
      {/* Compact Navy Header */}
      <section className="bg-[#0a192f] text-white py-12 sm:py-16 px-4 sm:px-6">
        <div className="max-w-5xl mx-auto">
          <div className="inline-flex items-center gap-2 rounded-full bg-[#00ff88]/15 border border-[#00ff88]/40 px-3.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[#00ff88]">
            Partial Tuition Scholarship · Limited to {seatLimit} Paid Seats
          </div>
          <h1 className="mt-4 text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-tight max-w-3xl">
            Learn and Become a Solution — For ₦26,000 One-Time.
          </h1>
          <p className="mt-4 text-sm sm:text-base text-slate-300 max-w-2xl leading-relaxed">
            Standard cohort tuition is {formatNgn(standardNgn)}. For this intake, ExtremeSolutions
            Academy is covering {formatNgn(scholarshipCoverNgn)} for the first {seatLimit} students
            who complete payment. Once all {seatLimit} seats are filled, new applicants move
            automatically to the next cohort.
          </p>

          {/* Live Real Seat Counter */}
          <div className="mt-6 max-w-xl rounded-2xl border border-white/15 bg-white/5 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
              <span className="text-[#00ff88]">
                {loadingStatus
                  ? 'Checking live seat availability...'
                  : remainingSeats > 0
                    ? `${paidSeats} of ${seatLimit} Scholarship Seats Claimed`
                    : `Current Intake Full (${seatLimit}/${seatLimit}) — Next Cohort Open`}
              </span>
              <span className="text-white">
                {!loadingStatus && remainingSeats > 0 ? `${remainingSeats} seats left` : ''}
              </span>
            </div>
            <div className="mt-2.5 h-2 w-full rounded-full bg-white/15 overflow-hidden">
              <div
                className="h-full bg-[#00ff88] transition-all duration-300"
                style={{ width: `${seatPct}%` }}
              />
            </div>
            <p className="mt-2 text-[11px] text-slate-300">
              A seat is confirmed only after your ₦26,000 one-time payment is verified on this
              platform.
            </p>
          </div>
        </div>
      </section>

      {/* Main Content: Details + Registration Form */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-14 grid lg:grid-cols-[1fr_1.05fr] gap-8 lg:gap-10 items-start">
        {/* Left: Honest Breakdown & Schedule */}
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-[#f8fafc] p-5 sm:p-6 space-y-4">
            <h2 className="text-base font-bold text-[#0a192f]">Fee Breakdown (One-Time Only)</h2>
            <div className="space-y-2.5 text-xs sm:text-sm">
              <div className="flex items-center justify-between text-slate-600">
                <span>Standard Cohort Tuition</span>
                <span className="line-through font-medium">{formatNgn(standardNgn)}</span>
              </div>
              <div className="flex items-center justify-between text-[#00994d] font-semibold">
                <span>ExtremeSolutions Scholarship Award</span>
                <span>− {formatNgn(scholarshipCoverNgn)}</span>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <span>Commitment &amp; Platform Fee</span>
                <span className="font-semibold text-[#0a192f]">₦25,000</span>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <span>Payment Processing (Monnify)</span>
                <span className="font-semibold text-[#0a192f]">₦1,000</span>
              </div>
              <div className="pt-3 border-t border-slate-200 flex items-center justify-between text-base font-extrabold text-[#0a192f]">
                <span>Total Payable Once</span>
                <span className="text-[#00994d]">{formatNgn(feeNgn)}</span>
              </div>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              Scholarship seats are paid once in full ({formatNgn(feeNgn)}). Instalments and
              discount coupons do not apply to scholarship seats.
            </p>
          </div>

          <div className="space-y-3.5">
            <h2 className="text-base font-bold text-[#0a192f]">How Your 12 Weeks Work</h2>
            <div className="flex items-start gap-3 rounded-xl border border-slate-200 p-4">
              <Calendar className="w-4 h-4 text-[#00994d] mt-0.5 flex-shrink-0" />
              <div className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                <strong className="text-[#0a192f] block">Live Classes — 3 Days a Week</strong>
                Classes hold 3 days a week (e.g. Monday, Wednesday &amp; Friday) in small assigned
                group streams so every student gets attention. Practice days sit in between so you
                build properly without burning out.
              </div>
            </div>
            <div className="flex items-start gap-3 rounded-xl border border-slate-200 p-4">
              <Users className="w-4 h-4 text-[#00994d] mt-0.5 flex-shrink-0" />
              <div className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                <strong className="text-[#0a192f] block">Assigned Tutor &amp; 1-on-1 Support</strong>
                Every student is placed in a small class group with a Tutor who tracks your section
                progress, reviews your weekly projects, and answers questions when you get stuck.
              </div>
            </div>
            <div className="flex items-start gap-3 rounded-xl border border-slate-200 p-4">
              <Clock className="w-4 h-4 text-[#00994d] mt-0.5 flex-shrink-0" />
              <div className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                <strong className="text-[#0a192f] block">Built for Real Schedules &amp; Mobile Data</strong>
                Downloadable PDF slides for offline reading, 48-hour class replays if power goes
                out, and a mobile-friendly dashboard.
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 flex items-start gap-3 text-xs text-amber-950 leading-relaxed">
            <ShieldCheck className="w-4 h-4 text-amber-700 mt-0.5 flex-shrink-0" />
            <div>
              <strong>Payment Safety Notice:</strong> Pay ONLY on{' '}
              <strong>academy.extremesolutions.com.ng</strong> via Monnify after creating your
              account. Never transfer money into any personal or private bank account.
            </div>
          </div>
        </div>

        {/* Right: Clean Scholarship Registration Form */}
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-7 shadow-sm space-y-4"
        >
          <div>
            <h2 className="text-lg font-bold text-[#0a192f]">Claim Your Scholarship Seat</h2>
            <p className="mt-1 text-xs text-slate-500">
              Step 1: Create your account &rarr; Step 2: Verify email &rarr; Step 3: Pay{' '}
              {formatNgn(feeNgn)} once via Monnify.
            </p>
          </div>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">
              Programme
            </label>
            <select
              value={track}
              onChange={(e) => setTrack(e.target.value as Track)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-semibold text-[#0a192f] focus:border-[#00994d] focus:outline-none"
            >
              {ALL_TRACKS.map((t) => (
                <option key={t} value={t}>
                  {TRACK_LABELS[t]}
                </option>
              ))}
            </select>
          </div>

          {cohortsForTrack.length > 0 && (
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Preferred Cohort
              </label>
              <select
                value={cohortId}
                onChange={(e) => setCohortId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-[#0a192f] focus:border-[#00994d] focus:outline-none"
              >
                {cohortsForTrack.map((c) => (
                  <option key={c.id} value={c.id} disabled={c.isFull && cohortsForTrack.some((x) => !x.isFull)}>
                    {c.name} — {c.isFull ? `Full (${c.seatLimit}/${c.seatLimit})` : `${c.remainingSeats} of ${c.seatLimit} seats left`}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">
              Full Name
            </label>
            <input
              type="text"
              required
              minLength={3}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Chinedu Okafor"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#0a192f] focus:border-[#00994d] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">
              Email Address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#0a192f] focus:border-[#00994d] focus:outline-none"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Phone Number
              </label>
              <input
                type="tel"
                required
                minLength={10}
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="0803 000 0000"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#0a192f] focus:border-[#00994d] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                WhatsApp Number
              </label>
              <input
                type="tel"
                value={whatsappNumber}
                onChange={(e) => setWhatsappNumber(e.target.value)}
                placeholder="Same as phone if blank"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#0a192f] focus:border-[#00994d] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">
              Create Password
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Min 8 chars (uppercase, lowercase, number)"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#0a192f] focus:border-[#00994d] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-[#0a192f] py-3.5 text-sm font-bold text-white hover:bg-[#00994d] disabled:opacity-60 transition-colors cursor-pointer flex items-center justify-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4 text-[#00ff88]" />
            {submitting
              ? 'Creating Scholarship Account...'
              : `Continue to ${formatNgn(feeNgn)} One-Time Payment`}
          </button>

          <p className="text-[11px] text-center text-slate-500">
            Already have an account?{' '}
            <Link to="/login" className="font-bold text-[#00994d] hover:underline">
              Sign in here
            </Link>
          </p>
        </form>
      </section>
    </div>
  );
};
