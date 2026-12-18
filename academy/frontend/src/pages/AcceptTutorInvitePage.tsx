import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ApiError, apiRequest } from '../lib/api';

interface VerifiedInvite {
  fullName: string;
  email: string;
  cohorts: Array<{ id: string; name: string; code: string }>;
}

export const AcceptTutorInvitePage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const navigate = useNavigate();
  const { refreshUser } = useAuth();

  const [invite, setInvite] = useState<VerifiedInvite | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!token) {
      setError('Invalid invitation link. Please use the exact link sent to your email.');
      setLoading(false);
      return;
    }
    apiRequest<{ valid: boolean; tutor?: VerifiedInvite; error?: string }>(
      `/auth/tutor-invite/verify?token=${encodeURIComponent(token)}`
    )
      .then((res) => {
        if (res.valid && res.tutor) {
          setInvite(res.tutor);
        } else {
          setError(res.error || 'Invitation link is invalid or expired.');
        }
      })
      .catch((err) => {
        setError(err instanceof ApiError ? err.message : 'Unable to verify invitation.');
      })
      .finally(() => setLoading(false));
  }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      await apiRequest('/auth/accept-tutor-invite', {
        method: 'POST',
        body: JSON.stringify({
          token,
          password,
          ...(phoneNumber.trim() ? { phoneNumber: phoneNumber.trim() } : {}),
        }),
      });
      await refreshUser();
      navigate('/tutor', { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to activate tutor account.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[80vh] bg-[#f8fafc] flex items-center justify-center py-12 px-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm">
        <div className="bg-[#0a192f] px-6 py-6 border-b border-white/10">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#00ff88]">
            <ShieldCheck className="w-3.5 h-3.5" />
            Tutor Onboarding
          </div>
          <h1 className="mt-1 text-xl font-bold text-white">Activate Your Tutor Account</h1>
          <p className="mt-1 text-xs text-white/70">
            Set your password to access your assigned cohorts and Instructor Dashboard.
          </p>
        </div>

        <div className="p-6">
          {loading ? (
            <div className="py-8 text-center text-xs text-slate-500">Verifying invitation...</div>
          ) : !invite ? (
            <div className="space-y-4 text-center py-4">
              <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
                {error}
              </div>
              <Link
                to="/login"
                className="inline-block rounded-lg bg-[#0a192f] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#00994d]"
              >
                Go to Login
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-950 space-y-1">
                <div className="flex items-center gap-1.5 font-bold">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                  Invited: {invite.fullName}
                </div>
                <div className="text-emerald-800">{invite.email}</div>
                {invite.cohorts.length > 0 && (
                  <div className="pt-1 text-[11px] text-emerald-900">
                    Assigned: {invite.cohorts.map((c) => c.name).join(', ')}
                  </div>
                )}
              </div>

              {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
                  {error}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Phone Number (Optional)
                </label>
                <input
                  type="tel"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder="+234 800 000 0000"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-[#0a192f] focus:border-[#00994d] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Create Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 pr-10 text-sm text-[#0a192f] focus:border-[#00994d] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#0a192f] cursor-pointer"
                    aria-label="Toggle password visibility"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Confirm Password
                </label>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your password"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-[#0a192f] focus:border-[#00994d] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl bg-[#0a192f] py-3 text-sm font-bold text-white hover:bg-[#00994d] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {submitting ? 'Activating Account...' : 'Activate & Open Tutor Dashboard'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
