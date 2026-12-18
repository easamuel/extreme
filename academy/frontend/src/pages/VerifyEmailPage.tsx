import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, ShieldAlert } from 'lucide-react';
import { ApiError, apiRequest } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { SeoHead } from '../components/SeoHead';

export const VerifyEmailPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const { refreshUser } = useAuth();

  const [status, setStatus] = useState<'LOADING' | 'SUCCESS' | 'ERROR'>('LOADING');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!token) {
      setStatus('ERROR');
      setMessage('Verification link is missing or incomplete.');
      return;
    }

    let active = true;
    apiRequest<{ verified: boolean; email: string }>(`/auth/verify-email?token=${encodeURIComponent(token)}`)
      .then(async (res) => {
        if (!active) return;
        setStatus('SUCCESS');
        setMessage(`Your email (${res.email}) has been verified. Your checkout tab will update automatically, or you can continue right here.`);
        await refreshUser();
      })
      .catch((err) => {
        if (!active) return;
        setStatus('ERROR');
        setMessage(
          err instanceof ApiError
            ? err.message
            : 'Unable to verify your email link. Please request a fresh verification email.'
        );
      });

    return () => {
      active = false;
    };
  }, [token, refreshUser]);

  return (
    <div className="min-h-[75vh] bg-[#f8fafc] flex items-center justify-center py-12 px-4 sm:px-6">
      <SeoHead
        title="Email Verification | ExtremeSolutions Academy"
        description="Verify your ExtremeSolutions Academy student email address."
        path="/verify-email"
        noindex
      />

      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm">
        <div className="bg-[#0a192f] px-6 py-6 border-b border-white/10">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#00ff88]">
            Account Verification
          </div>
          <h1 className="mt-1 text-xl font-bold text-white">
            {status === 'LOADING'
              ? 'Verifying Your Email...'
              : status === 'SUCCESS'
                ? 'Email Verified Successfully'
                : 'Verification Could Not Be Completed'}
          </h1>
        </div>

        <div className="p-6 space-y-5">
          {status === 'LOADING' && (
            <p className="text-sm text-slate-600">
              Confirming your verification token with ExtremeSolutions servers...
            </p>
          )}

          {status === 'SUCCESS' && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-700 flex-shrink-0 mt-0.5" />
              <p className="text-xs sm:text-sm text-emerald-900 leading-relaxed">{message}</p>
            </div>
          )}

          {status === 'ERROR' && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 flex items-start gap-3">
              <ShieldAlert className="w-5 h-5 text-red-700 flex-shrink-0 mt-0.5" />
              <p className="text-xs sm:text-sm text-red-800 leading-relaxed">{message}</p>
            </div>
          )}

          <div className="flex flex-col gap-2.5">
            <Link
              to="/checkout"
              className="w-full text-center rounded-full bg-[#0a192f] px-6 py-3 text-xs font-bold text-white hover:bg-[#00994d] transition-colors"
            >
              Continue to Tuition Checkout
            </Link>
            <Link
              to="/login"
              className="w-full text-center rounded-full border border-slate-200 px-6 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Sign In on This Device
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
