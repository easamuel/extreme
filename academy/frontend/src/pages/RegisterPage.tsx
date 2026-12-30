import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Check, CheckCircle2, ChevronDown, Eye, EyeOff } from 'lucide-react';
import { TRACK_LABELS, Track, useAuth } from '../context/AuthContext';
import { ApiError } from '../lib/api';
import { trackEvent } from '../lib/analytics';
import { SeoHead } from '../components/SeoHead';

const VALID_TRACKS: Track[] = [
  'AI_SOFTWARE_DEVELOPMENT',
  'AI_AUTOMATION',
  'PRODUCT_MANAGEMENT',
  'NO_CODE_WEB_DEVELOPMENT',
  'FRONTEND_WEB_DEVELOPMENT',
  'BACKEND_WEB_DEVELOPMENT',
  'SOCIAL_MEDIA_MANAGEMENT',
];

const TRACK_OPTIONS: Array<{ value: Track; title: string }> = [
  { value: 'AI_SOFTWARE_DEVELOPMENT', title: 'AI Engineering' },
  { value: 'AI_AUTOMATION', title: 'AI Automation' },
  { value: 'PRODUCT_MANAGEMENT', title: 'Product Management' },
  { value: 'NO_CODE_WEB_DEVELOPMENT', title: 'No-Code Web Development' },
  { value: 'FRONTEND_WEB_DEVELOPMENT', title: 'Frontend Development' },
  { value: 'BACKEND_WEB_DEVELOPMENT', title: 'Backend Development' },
  { value: 'SOCIAL_MEDIA_MANAGEMENT', title: 'Social Media Management' },
];

export const RegisterPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const rawQueryTrack = searchParams.get('track');
  const queryTrack = (
    rawQueryTrack === 'AI_ENGINEERING' ? 'AI_SOFTWARE_DEVELOPMENT' : rawQueryTrack
  ) as Track | null;
  const hasPreselectedTrack = Boolean(queryTrack && VALID_TRACKS.includes(queryTrack));
  const initialTrack: Track = hasPreselectedTrack ? queryTrack! : 'AI_SOFTWARE_DEVELOPMENT';

  const { register } = useAuth();
  const navigate = useNavigate();

  const [track, setTrack] = useState<Track>(initialTrack);
  const [changingTrack, setChangingTrack] = useState(!hasPreselectedTrack);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setDropdownOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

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
      });
      trackEvent('sign_up', { method: 'email', track });
      navigate('/checkout');
    } catch (err) {
      if (err instanceof ApiError) {
        const details = err.data?.details as Record<string, string[] | undefined> | undefined;
        const firstDetail = details ? Object.values(details).flat().find(Boolean) : undefined;
        setError(firstDetail || err.message);
      } else {
        setError('Unable to complete registration. Please check your details.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[80vh] bg-[#f8fafc] py-12 px-4 sm:px-6 lg:px-8">
      <SeoHead
        title="Enrol | ExtremeSolutions Academy"
        description="Create your ExtremeSolutions Academy student account."
        path="/register"
        noindex
      />

      <div className="mx-auto max-w-2xl">
        <div className="rounded-2xl border border-slate-200 bg-white overflow-visible shadow-sm">
          <div className="rounded-t-2xl bg-[#0a192f] px-6 sm:px-8 py-6 border-b border-white/10">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#00ff88]">
              Step 1 of 2 · Enrolment
            </span>
            <h1 className="mt-1.5 text-xl sm:text-2xl font-bold text-white">
              Enrol in ExtremeSolutions Academy
            </h1>
            <p className="mt-1 text-xs text-white/70">
              Create your student account below to proceed directly to tuition checkout.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-5">
            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
                {error}
              </div>
            )}

            {/* Pre-selected locked state OR custom brand-matched dropdown */}
            {!changingTrack ? (
              <div className="rounded-xl border border-[#00994d]/30 bg-[#00994d]/5 px-4 py-3.5 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="w-5 h-5 text-[#00994d] flex-shrink-0" />
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#00994d]">
                      Selected Programme
                    </div>
                    <div className="text-sm font-bold text-[#0a192f]">{TRACK_LABELS[track]}</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setChangingTrack(true);
                    setDropdownOpen(true);
                  }}
                  className="text-xs font-semibold text-[#0a192f] hover:text-[#00994d] underline cursor-pointer"
                >
                  Change
                </button>
              </div>
            ) : (
              <div ref={dropdownRef} className="relative">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                  Select Programme
                </label>
                <button
                  type="button"
                  aria-haspopup="listbox"
                  aria-expanded={dropdownOpen}
                  onClick={() => setDropdownOpen((prev) => !prev)}
                  className={`w-full flex items-center justify-between rounded-xl border px-4 py-3 text-left text-sm font-semibold transition-all cursor-pointer ${
                    dropdownOpen
                      ? 'border-[#00994d] bg-white text-[#0a192f] ring-2 ring-[#00994d]/15'
                      : 'border-slate-300 bg-white text-[#0a192f] hover:border-[#0a192f]'
                  }`}
                >
                  <span>{TRACK_LABELS[track]}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#0a192f] transition-transform duration-200 ${
                      dropdownOpen ? 'rotate-180 text-[#00994d]' : ''
                    }`}
                  />
                </button>

                {dropdownOpen && (
                  <ul
                    role="listbox"
                    className="absolute left-0 right-0 z-30 mt-2 rounded-xl border border-slate-200 bg-white p-1.5 shadow-[0_16px_40px_rgba(10,25,47,0.12)] space-y-1"
                  >
                    {TRACK_OPTIONS.map((item) => {
                      const isSelected = track === item.value;
                      return (
                        <li key={item.value} role="option" aria-selected={isSelected}>
                          <button
                            type="button"
                            onClick={() => {
                              setTrack(item.value);
                              setDropdownOpen(false);
                              setChangingTrack(false);
                            }}
                            className={`w-full flex items-center justify-between rounded-lg px-3.5 py-2.5 text-left text-sm font-semibold transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-[#0a192f] text-white'
                                : 'bg-white text-[#0a192f] hover:bg-[#00994d]/10 hover:text-[#0a192f]'
                            }`}
                          >
                            <span>{item.title}</span>
                            {isSelected && <Check className="w-4 h-4 text-[#00ff88]" />}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Full Name (as it should appear on your Certificate)
              </label>
              <input
                type="text"
                required
                minLength={3}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Chinedu Okafor"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#00994d] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@domain.com"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#00994d] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Phone Number
                </label>
                <input
                  type="tel"
                  required
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder="0803 000 0000"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#00994d] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  WhatsApp Number
                </label>
                <input
                  type="tel"
                  value={whatsappNumber}
                  onChange={(e) => setWhatsappNumber(e.target.value)}
                  placeholder="Same as phone if blank"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#00994d] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 8 chars (uppercase, lowercase, number)"
                  className="w-full rounded-lg border border-slate-300 pl-3.5 pr-11 py-2.5 text-sm text-slate-900 focus:border-[#00994d] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500 hover:text-[#0a192f] cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px]">
                {[
                  { ok: password.length >= 8, label: '8+ characters' },
                  { ok: /[A-Z]/.test(password), label: '1 uppercase' },
                  { ok: /[a-z]/.test(password), label: '1 lowercase' },
                  { ok: /[0-9]/.test(password), label: '1 number' },
                ].map((rule) => (
                  <span
                    key={rule.label}
                    className={rule.ok ? 'text-[#00994d] font-semibold' : 'text-slate-400'}
                  >
                    {rule.ok ? '✓' : '·'} {rule.label}
                  </span>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#0a192f] px-5 py-3 text-sm font-bold text-white hover:bg-[#00994d] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {submitting ? 'Creating Account...' : 'Continue to Tuition Checkout'}
              <ArrowRight className="w-4 h-4" />
            </button>

            <div className="pt-2 text-center text-xs text-slate-500">
              Already registered?{' '}
              <Link to="/login" className="font-semibold text-[#0a192f] hover:text-[#00994d] hover:underline">
                Sign in
              </Link>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
