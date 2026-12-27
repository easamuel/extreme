import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  Eye,
  EyeOff,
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
  'SOCIAL_MEDIA_MANAGEMENT',
];

interface BrandSelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

const BrandSelect: React.FC<{
  value: string;
  options: BrandSelectOption[];
  onChange: (value: string) => void;
  ariaLabel: string;
}> = ({ value, options, onChange, ariaLabel }) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const selected = options.find((o) => o.value === value) || options[0];

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => setOpen((prev) => !prev)}
        className={`w-full flex items-center justify-between gap-2 rounded-xl border bg-white px-3.5 py-2.5 text-left text-sm font-semibold text-[#0a192f] transition-colors cursor-pointer ${
          open ? 'border-[#00994d] ring-2 ring-[#00994d]/15' : 'border-slate-300 hover:border-[#0a192f]/50'
        }`}
      >
        <span className="truncate">{selected?.label || 'Select an option'}</span>
        <ChevronDown
          className={`w-4 h-4 text-slate-500 shrink-0 transition-transform ${open ? 'rotate-180 text-[#00994d]' : ''}`}
        />
      </button>

      {open && (
        <ul
          role="listbox"
          className="absolute left-0 right-0 z-30 mt-1.5 max-h-64 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-[0_14px_34px_rgba(10,25,47,0.14)]"
        >
          {options.map((opt) => {
            const isSelected = opt.value === value;
            return (
              <li key={opt.value} role="option" aria-selected={isSelected}>
                <button
                  type="button"
                  disabled={opt.disabled}
                  onClick={() => {
                    if (opt.disabled) return;
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-left text-sm transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                    isSelected
                      ? 'bg-[#0a192f] text-white font-semibold'
                      : 'text-[#0a192f] font-medium hover:bg-[#e4f6ed] hover:text-[#007a3d]'
                  }`}
                >
                  <span className="truncate">{opt.label}</span>
                  {isSelected && <Check className="w-4 h-4 text-[#00ff88] shrink-0" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

export const ScholarshipPage: React.FC = () => {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [status, setStatus] = useState<ScholarshipStatusResponse | null>(null);

  const [track, setTrack] = useState<Track>('FRONTEND_WEB_DEVELOPMENT');
  const [cohortId, setCohortId] = useState<string>('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [password, setPassword] = useState('');
  const [motivation, setMotivation] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [nextCohortSubmitted, setNextCohortSubmitted] = useState(false);

  useEffect(() => {
    apiRequest<ScholarshipStatusResponse>('/auth/scholarship/status', { skipAuthRefresh: true })
      .then((res) => setStatus(res))
      .catch(() => {});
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

  const feeNgn = selectedCohort?.scholarshipFeeNgn ?? status?.feeNgn ?? 30000;
  const standardNgn = selectedCohort?.tuitionAmountNgn ?? status?.standardTuitionNgn ?? 150000;
  const scholarshipCoverNgn = Math.max(0, standardNgn - feeNgn);
  const seatLimit = selectedCohort?.seatLimit ?? status?.seatLimit ?? 50;
  const isIntakeFull = Boolean(status?.isCurrentIntakeFull);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (isIntakeFull) {
        await apiRequest('/auth/scholarship/apply-next-cohort', {
          method: 'POST',
          skipAuthRefresh: true,
          body: JSON.stringify({
            fullName,
            email,
            phoneNumber,
            whatsappNumber: whatsappNumber || phoneNumber,
            password,
            track,
            motivation: motivation.trim() || undefined,
          }),
        });
        trackEvent('sign_up', { method: 'scholarship_next_cohort', track });
        setNextCohortSubmitted(true);
      } else {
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
      }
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
        title="Partial Tuition Scholarship (₦30,000) | ExtremeSolutions Academy"
        description="Apply for a subsidised scholarship seat at ExtremeSolutions Academy. Live classes 3 days a week, 1-on-1 mentorship, and real-world projects for ₦30,000 one-time."
        path="/scholarship"
      />
      {/* Compact Navy Header */}
      <section className="bg-[#0a192f] text-white py-12 sm:py-16 px-4 sm:px-6">
        <div className="max-w-5xl mx-auto">
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-tight max-w-3xl">
            Learn and Become a Solution — For ₦{feeNgn.toLocaleString('en-NG')} One-Time.
          </h1>
          <p className="mt-4 text-sm sm:text-base text-slate-300 max-w-2xl leading-relaxed">
            Standard cohort tuition is {formatNgn(standardNgn)}. For this intake, ExtremeSolutions
            Academy is covering {formatNgn(scholarshipCoverNgn)} for the first {seatLimit} students
            who complete payment. Once all {seatLimit} seats are filled, new applicants move
            automatically to the next cohort.
          </p>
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
              <div className="pt-3 border-t border-slate-200 flex items-center justify-between text-base font-extrabold text-[#0a192f]">
                <span>Total Payable Once</span>
                <span className="text-[#00994d]">{formatNgn(feeNgn)}</span>
              </div>
            </div>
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
          </div>
        </div>

        {/* Right: Clean Scholarship Registration OR Next-Cohort Application Form */}
        {nextCohortSubmitted ? (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-6 sm:p-7 shadow-sm space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full bg-[#00994d]/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#007a3d]">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Application Submitted
            </div>
            <h2 className="text-xl font-bold text-[#0a192f]">
              Next Cohort Scholarship Application Received
            </h2>
            <p className="text-sm text-slate-700 leading-relaxed">
              Thank you, <strong>{fullName}</strong>. All {seatLimit} scholarship seats for the
              current cohort are filled, so your application for{' '}
              <strong>{TRACK_LABELS[track]}</strong> is now in our Next Cohort Scholarship review
              queue.
            </p>
            <p className="text-xs text-slate-600 leading-relaxed">
              We have sent a confirmation email to <strong>{email}</strong>. Once an administrator
              approves your admission for the next cohort, you will receive an approval email with
              your login and payment link.
            </p>
            <div className="pt-2 flex flex-wrap gap-3">
              <Link
                to="/programmes"
                className="rounded-xl bg-[#0a192f] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#00994d] transition-colors"
              >
                Explore Programmes
              </Link>
              <Link
                to="/"
                className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-xs font-bold text-[#0a192f] hover:border-[#0a192f] transition-colors"
              >
                Back to Homepage
              </Link>
            </div>
          </div>
        ) : (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-7 shadow-sm space-y-4"
        >
          <div>
            {isIntakeFull ? (
              <>
                <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-[11px] font-bold text-amber-900">
                  All {seatLimit} Current Cohort Seats Filled
                </div>
                <h2 className="text-lg font-bold text-[#0a192f]">
                  Apply for Scholarship for the Next Cohort
                </h2>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                  The {seatLimit} scholarship seats for this intake are full. Submit your details
                  below to apply for the next cohort scholarship. An administrator will review your
                  application and email you once approved before portal access is granted.
                </p>
              </>
            ) : (
              <>
                <h2 className="text-lg font-bold text-[#0a192f]">Claim Your Scholarship Seat</h2>
                <p className="mt-1 text-xs text-slate-500">
                  Step 1: Create your account &rarr; Step 2: Verify email &rarr; Step 3: Pay{' '}
                  {formatNgn(feeNgn)} once via Monnify.
                </p>
              </>
            )}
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
            <BrandSelect
              ariaLabel="Select Programme"
              value={track}
              onChange={(val) => setTrack(val as Track)}
              options={ALL_TRACKS.map((t) => ({ value: t, label: TRACK_LABELS[t] }))}
            />
          </div>

          {!isIntakeFull && cohortsForTrack.length > 0 && (
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Preferred Cohort
              </label>
              <BrandSelect
                ariaLabel="Select Preferred Cohort"
                value={cohortId}
                onChange={(val) => setCohortId(val)}
                options={cohortsForTrack.map((c) => ({
                  value: c.id,
                  label: c.name,
                  disabled: c.isFull && cohortsForTrack.some((x) => !x.isFull),
                }))}
              />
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
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min 8 chars (uppercase, lowercase, number)"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 pr-10 text-sm text-[#0a192f] focus:border-[#00994d] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {isIntakeFull && (
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Why do you want to join? (Optional)
              </label>
              <textarea
                rows={3}
                maxLength={1200}
                value={motivation}
                onChange={(e) => setMotivation(e.target.value)}
                placeholder="Briefly share what you want to build or achieve..."
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#0a192f] focus:border-[#00994d] focus:outline-none"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-[#0a192f] py-3.5 text-sm font-bold text-white hover:bg-[#00994d] disabled:opacity-60 transition-colors cursor-pointer flex items-center justify-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4 text-[#00ff88]" />
            {submitting
              ? isIntakeFull
                ? 'Submitting Application...'
                : 'Creating Scholarship Account...'
              : isIntakeFull
                ? 'Apply for Scholarship for the Next Cohort'
                : `Continue to ${formatNgn(feeNgn)} One-Time Payment`}
          </button>

          <p className="text-[11px] text-center text-slate-500">
            Already have an account?{' '}
            <Link to="/login" className="font-bold text-[#00994d] hover:underline">
              Sign in here
            </Link>
          </p>
        </form>
        )}
      </section>
    </div>
  );
};
