import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  FileText,
  Mail,
  ShieldCheck,
  Tag,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ApiError, apiRequest, formatNgn } from '../lib/api';

interface TransactionItem {
  id: string;
  paymentReference: string;
  amountPaid: number;
  discountAmountNgn?: number;
  paymentMethod: string | null;
  status: 'INITIALIZED' | 'PAID' | 'FAILED';
  verifiedAt: string | null;
  createdAt: string;
  cohort: { name: string; code: string; tuitionAmountNgn: number };
  coupon?: { code: string } | null;
}

interface SpecialRequestItem {
  id: string;
  requestedAmountNgn: number;
  reason: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'PAID';
  adminNote: string | null;
  createdAt: string;
  generatedTransaction?: {
    id: string;
    paymentReference: string;
    expectedAmountNgn: number;
    status: string;
  } | null;
}

interface BillingSummary {
  emailVerified: boolean;
  enrollmentStatus: string;
  accessBlockedReason: string | null;
  baseTuitionNgn: number;
  totalDiscountNgn: number;
  netTuitionNgn: number;
  totalPaidNgn: number;
  remainingBalanceNgn: number;
  paidInstallmentsCount: number;
  maxInstallments: number;
  minFirstPaymentNgn: number;
  isFullyPaid: boolean;
  specialRequests: SpecialRequestItem[];
}

interface AppliedCoupon {
  code: string;
  description: string | null;
  baseTuitionNgn: number;
  discountNgn: number;
  finalPayableNgn: number;
}

export const CheckoutPage: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const [searchParams] = useSearchParams();
  const callbackRef = searchParams.get('paymentReference');

  const [summary, setSummary] = useState<BillingSummary | null>(null);
  const [transactions, setTransactions] = useState<TransactionItem[]>([]);
  const [customAmount, setCustomAmount] = useState<string>('50000');
  const [loadingInit, setLoadingInit] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [resendingEmail, setResendingEmail] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  // Coupon state
  const [couponInput, setCouponInput] = useState('');
  const [validatingCoupon, setValidatingCoupon] = useState(false);
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCoupon | null>(null);
  const [couponError, setCouponError] = useState('');

  // Special payment request state (< NGN 50,000)
  const [showSpecialForm, setShowSpecialForm] = useState(false);
  const [specialAmount, setSpecialAmount] = useState('25000');
  const [specialReason, setSpecialReason] = useState('');
  const [submittingSpecial, setSubmittingSpecial] = useState(false);

  const loadBilling = useCallback(async () => {
    try {
      const [sumRes, txRes] = await Promise.all([
        apiRequest<BillingSummary>('/payments/summary'),
        apiRequest<{ transactions: TransactionItem[] }>('/payments/my-transactions'),
      ]);
      setSummary(sumRes);
      setTransactions(txRes.transactions);
      if (sumRes.paidInstallmentsCount === 1) {
        setCustomAmount(String(sumRes.remainingBalanceNgn));
      } else if (sumRes.remainingBalanceNgn > 0 && Number(customAmount) > sumRes.remainingBalanceNgn) {
        setCustomAmount(String(sumRes.remainingBalanceNgn));
      }
    } catch {
      // ignore unauthenticated
    }
  }, [customAmount]);

  useEffect(() => {
    void loadBilling();
  }, [loadBilling]);

  // Cross-tab & cross-device automatic polling while waiting for Email Verification
  useEffect(() => {
    if (!user || user.emailVerifiedAt || user.role === 'ADMIN') return;

    const pollVerification = async () => {
      const updated = await refreshUser();
      if (updated?.emailVerifiedAt) {
        setMessage('Email verified! You can now proceed with your tuition payment.');
        await loadBilling();
      }
    };

    const interval = window.setInterval(() => {
      void pollVerification();
    }, 3000);

    const onVisibility = () => {
      if (!document.hidden) {
        void pollVerification();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [user, refreshUser, loadBilling]);

  // Verify Monnify redirect callback
  useEffect(() => {
    if (!callbackRef) return;
    let active = true;
    setVerifying(true);
    setError('');
    apiRequest<{ status: string; verified: boolean }>(
      `/payments/verify/${encodeURIComponent(callbackRef)}`,
      { method: 'POST' }
    )
      .then(async (res) => {
        if (!active) return;
        if (res.verified) {
          setMessage('Payment verified! Your student portal access is now ACTIVE.');
          await refreshUser();
          await loadBilling();
        } else {
          setMessage(
            `Current payment status: ${res.status}. If you completed transfer, confirmation arrives within seconds.`
          );
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof ApiError ? err.message : 'Unable to verify payment status.');
      })
      .finally(() => {
        if (active) setVerifying(false);
      });
    return () => {
      active = false;
    };
  }, [callbackRef, refreshUser, loadBilling]);

  const handleResendVerification = async () => {
    setResendingEmail(true);
    setError('');
    setMessage('');
    try {
      await apiRequest('/auth/resend-verification', { method: 'POST' });
      setMessage(`A fresh verification link has been sent to ${user?.email}.`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to resend verification email.');
    } finally {
      setResendingEmail(false);
    }
  };

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponInput.trim()) return;
    setCouponError('');
    setValidatingCoupon(true);
    try {
      const res = await apiRequest<AppliedCoupon>('/payments/validate-coupon', {
        method: 'POST',
        body: JSON.stringify({ couponCode: couponInput.trim() }),
      });
      setAppliedCoupon(res);
      setCustomAmount(String(res.finalPayableNgn));
    } catch (err) {
      setAppliedCoupon(null);
      setCouponError(err instanceof ApiError ? err.message : 'Invalid coupon code.');
    } finally {
      setValidatingCoupon(false);
    }
  };

  const handleSubmitSpecialRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setSubmittingSpecial(true);
    try {
      await apiRequest('/payments/special-request', {
        method: 'POST',
        body: JSON.stringify({
          requestedAmountNgn: Number(specialAmount),
          reason: specialReason,
        }),
      });
      setMessage(
        'Special payment request submitted. Both you and our admissions team have been notified by email.'
      );
      setShowSpecialForm(false);
      setSpecialReason('');
      await loadBilling();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to submit special request.');
    } finally {
      setSubmittingSpecial(false);
    }
  };

  const handlePayNow = async (specialRequestId?: string) => {
    setError('');
    setMessage('');
    setLoadingInit(true);
    try {
      const payload: Record<string, unknown> = specialRequestId
        ? { specialRequestId }
        : {
            customAmountNgn: Number(customAmount),
            ...(appliedCoupon ? { couponCode: appliedCoupon.code } : {}),
          };

      const res = await apiRequest<{
        checkoutUrl?: string;
        instantActivated?: boolean;
        paymentReference: string;
      }>('/payments/initialize', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      if (res.instantActivated) {
        setMessage('100% scholarship coupon verified. Your cohort enrollment is now ACTIVE.');
        await refreshUser();
        await loadBilling();
        setLoadingInit(false);
        return;
      }

      if (res.checkoutUrl) {
        window.location.href = res.checkoutUrl;
      }
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Unable to initialize checkout right now. Please try again.'
      );
      setLoadingInit(false);
    }
  };

  const isEmailVerified = Boolean(user?.emailVerifiedAt || user?.role === 'ADMIN');
  const isBlocked = user?.enrollmentStatus === 'SUSPENDED';
  const remainingBalanceNgn = appliedCoupon
    ? appliedCoupon.finalPayableNgn
    : (summary?.remainingBalanceNgn ?? user?.cohort?.tuitionAmountNgn ?? 150000);
  const paidInstallments = summary?.paidInstallmentsCount ?? 0;
  const isFullyPaid = Boolean(summary?.isFullyPaid);
  const approvedSpecialRequest = summary?.specialRequests.find((r) => r.status === 'APPROVED');
  const pendingSpecialRequest = summary?.specialRequests.find((r) => r.status === 'PENDING');

  return (
    <div className="min-h-[80vh] bg-[#f8fafc] py-12 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm">
          <div className="bg-[#0a192f] px-6 sm:px-8 py-6 border-b border-white/10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#00ff88]">
                {!isEmailVerified
                  ? 'Step 2 · Email Verification'
                  : isFullyPaid
                    ? 'Tuition Settled in Full'
                    : `Installment ${paidInstallments + 1} of 2 · Tuition Checkout`}
              </span>
              <h1 className="mt-1 text-xl sm:text-2xl font-bold text-white">
                {!isEmailVerified
                  ? 'Verify Your Email Before Payment'
                  : isFullyPaid
                    ? 'Enrollment Verified & Active'
                    : 'Complete Cohort Tuition'}
              </h1>
            </div>
            <div className="text-left sm:text-right">
              <div className="text-[11px] uppercase tracking-wider text-white/60">
                Remaining Balance
              </div>
              <div className="text-2xl font-bold text-[#00ff88]">
                {formatNgn(remainingBalanceNgn)}
              </div>
            </div>
          </div>

          <div className="p-6 sm:p-8 space-y-6">
            {verifying && (
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs font-medium text-slate-700">
                Verifying transaction directly with Monnify servers...
              </div>
            )}
            {message && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900">
                {message}
              </div>
            )}
            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
                {error}
              </div>
            )}

            {/* Admin Fee-Overdue / Restricted Access Alert */}
            {isBlocked && (
              <div className="rounded-xl border border-red-300 bg-red-50 p-5 flex items-start gap-3.5">
                <AlertTriangle className="w-5 h-5 text-red-700 flex-shrink-0 mt-0.5" />
                <div>
                  <div className="text-sm font-bold text-red-900">
                    Portal Access Temporarily Restricted
                  </div>
                  <p className="mt-1 text-xs text-red-800 leading-relaxed">
                    {user?.accessBlockedReason ||
                      'Your portal access has been restricted by administration due to an outstanding tuition balance. Settle your balance below to restore access.'}
                  </p>
                </div>
              </div>
            )}

            {/* EMAIL VERIFICATION GATE (Auto-syncs across tabs & devices!) */}
            {!isEmailVerified ? (
              <div className="rounded-2xl border border-slate-200 bg-[#f8fafc] p-6 sm:p-8 text-center space-y-4">
                <div className="w-12 h-12 mx-auto rounded-2xl bg-[#00994d]/10 text-[#00994d] flex items-center justify-center">
                  <Mail className="w-6 h-6" />
                </div>
                <h2 className="text-lg font-bold text-[#0a192f]">
                  Check Your Inbox to Verify Your Email
                </h2>
                <p className="text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
                  We sent a verification link to <strong className="text-[#0a192f]">{user?.email}</strong>. Click the link on any tab or device—this screen will automatically unlock and take you straight to payment.
                </p>
                <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={handleResendVerification}
                    disabled={resendingEmail}
                    className="rounded-full bg-[#0a192f] px-6 py-2.5 text-xs font-bold text-white hover:bg-[#00994d] disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    {resendingEmail ? 'Sending...' : 'Resend Verification Link'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void refreshUser()}
                    className="rounded-full border border-slate-300 bg-white px-5 py-2.5 text-xs font-semibold text-[#0a192f] hover:border-[#0a192f] cursor-pointer"
                  >
                    I Have Verified My Email
                  </button>
                </div>
              </div>
            ) : (
              <>
                {/* Billing Breakdown Strip */}
                <div className="grid sm:grid-cols-3 gap-3 rounded-xl border border-slate-200 bg-[#f8fafc] p-4 text-xs">
                  <div>
                    <div className="text-slate-500">Total Tuition</div>
                    <div className="font-bold text-[#0a192f] text-sm mt-0.5">
                      {formatNgn(summary?.netTuitionNgn ?? 150000)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Amount Paid ({paidInstallments}/2)</div>
                    <div className="font-bold text-[#00994d] text-sm mt-0.5">
                      {formatNgn(summary?.totalPaidNgn ?? 0)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Remaining Balance</div>
                    <div className="font-bold text-[#0a192f] text-sm mt-0.5">
                      {formatNgn(remainingBalanceNgn)}
                    </div>
                  </div>
                </div>

                {/* Portal Access Ready Banner (if ACTIVE even with partial installment paid) */}
                {user?.enrollmentStatus === 'ACTIVE' && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-5 h-5 text-emerald-700 flex-shrink-0 mt-0.5" />
                      <div className="text-xs text-emerald-900">
                        <strong className="block text-sm">Your Student Portal Is Active</strong>
                        {!isFullyPaid
                          ? `You can enter your portal now and settle your remaining ${formatNgn(remainingBalanceNgn)} on your 2nd payment.`
                          : 'Your tuition is settled in full.'}
                      </div>
                    </div>
                    <Link
                      to="/dashboard"
                      className="rounded-full bg-[#0a192f] px-5 py-2 text-xs font-bold text-white hover:bg-[#00994d] text-center whitespace-nowrap"
                    >
                      Open Student Portal
                    </Link>
                  </div>
                )}

                {!isFullyPaid && (
                  <div className="space-y-5">
                    {/* Approved Special Payment Card (Auto-generated by Admin) */}
                    {approvedSpecialRequest && (
                      <div className="rounded-xl border-2 border-[#00994d] bg-[#00994d]/5 p-5 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold uppercase tracking-wider text-[#00994d]">
                            Approved Special First Payment
                          </span>
                          <span className="text-lg font-extrabold text-[#0a192f]">
                            {formatNgn(approvedSpecialRequest.requestedAmountNgn)}
                          </span>
                        </div>
                        {approvedSpecialRequest.adminNote && (
                          <p className="text-xs text-slate-700 bg-white rounded-lg border border-slate-200 p-3">
                            <strong>Admin Note:</strong> {approvedSpecialRequest.adminNote}
                          </p>
                        )}
                        <button
                          type="button"
                          onClick={() => handlePayNow(approvedSpecialRequest.id)}
                          disabled={loadingInit}
                          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#00994d] px-6 py-3 text-sm font-bold text-white hover:bg-[#007d3f] transition-colors cursor-pointer"
                        >
                          <CreditCard className="w-4 h-4" />
                          {loadingInit
                            ? 'Opening Payment...'
                            : `Pay Approved ${formatNgn(approvedSpecialRequest.requestedAmountNgn)} Now`}
                        </button>
                      </div>
                    )}

                    {/* Pending Special Request Notice */}
                    {pendingSpecialRequest && (
                      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
                        <strong>Pending Special Payment Request:</strong> You requested{' '}
                        <strong>{formatNgn(pendingSpecialRequest.requestedAmountNgn)}</strong>. Once
                        reviewed by Admin, you will receive an email and your payment button will
                        appear here automatically.
                      </div>
                    )}

                    {/* Coupon / Scholarship Code Box */}
                    <div className="rounded-xl border border-slate-200 bg-[#f8fafc] p-4 space-y-3">
                      <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#0a192f]">
                        <Tag className="w-3.5 h-3.5 text-[#00994d]" />
                        Coupon or Scholarship Code (Optional)
                      </div>
                      <form onSubmit={handleApplyCoupon} className="flex flex-col sm:flex-row gap-2.5">
                        <input
                          type="text"
                          value={couponInput}
                          onChange={(e) => setCouponInput(e.target.value)}
                          placeholder="Enter code (e.g. ES-SCHOLAR-50)"
                          className="flex-1 font-mono text-xs uppercase rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-[#0a192f] focus:border-[#00994d] focus:outline-none"
                        />
                        <button
                          type="submit"
                          disabled={validatingCoupon}
                          className="rounded-lg border border-[#0a192f] bg-white px-4 py-2.5 text-xs font-semibold text-[#0a192f] hover:bg-[#0a192f] hover:text-white transition-colors cursor-pointer"
                        >
                          {validatingCoupon ? 'Checking...' : 'Apply Code'}
                        </button>
                      </form>
                      {couponError && <p className="text-xs text-red-700">{couponError}</p>}
                      {appliedCoupon && (
                        <div className="border-t border-slate-200 pt-3 space-y-1 text-xs">
                          <div className="flex justify-between text-emerald-700 font-semibold">
                            <span>Coupon Applied ({appliedCoupon.code})</span>
                            <span>- {formatNgn(appliedCoupon.discountNgn)}</span>
                          </div>
                          <div className="flex justify-between text-[#0a192f] font-bold">
                            <span>Adjusted Balance</span>
                            <span>{formatNgn(appliedCoupon.finalPayableNgn)}</span>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Editable Payment Amount Input (2-Installment Policy, min ₦50,000 first payment) */}
                    {remainingBalanceNgn > 0 && (
                      <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                            {paidInstallments === 0
                              ? 'Amount to Pay Now (Minimum ₦50,000)'
                              : 'Final 2nd Installment Balance'}
                          </label>
                          <span className="text-[11px] font-semibold text-[#00994d]">
                            Max 2 Payments Allowed
                          </span>
                        </div>

                        <input
                          type="number"
                          min={paidInstallments === 0 ? Math.min(50000, remainingBalanceNgn) : remainingBalanceNgn}
                          max={remainingBalanceNgn}
                          step={1000}
                          disabled={paidInstallments >= 1}
                          value={customAmount}
                          onChange={(e) => setCustomAmount(e.target.value)}
                          className="w-full rounded-xl border border-slate-300 px-4 py-3 text-lg font-bold text-[#0a192f] focus:border-[#00994d] focus:outline-none disabled:bg-slate-100"
                        />

                        {paidInstallments === 0 && (
                          <div className="flex flex-wrap gap-2">
                            {[50000, 75000, 100000, remainingBalanceNgn]
                              .filter((v, idx, arr) => v <= remainingBalanceNgn && arr.indexOf(v) === idx)
                              .map((preset) => (
                                <button
                                  key={preset}
                                  type="button"
                                  onClick={() => setCustomAmount(String(preset))}
                                  className={`rounded-full px-3 py-1 text-xs font-semibold border cursor-pointer ${
                                    Number(customAmount) === preset
                                      ? 'bg-[#0a192f] text-white border-[#0a192f]'
                                      : 'bg-[#f8fafc] text-slate-700 border-slate-200 hover:border-[#0a192f]'
                                  }`}
                                >
                                  {preset === remainingBalanceNgn
                                    ? `Full (${formatNgn(preset)})`
                                    : formatNgn(preset)}
                                </button>
                              ))}
                          </div>
                        )}
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => handlePayNow()}
                      disabled={loadingInit}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0a192f] px-6 py-3.5 text-sm font-bold text-white hover:bg-[#00994d] disabled:opacity-60 transition-colors cursor-pointer"
                    >
                      <CreditCard className="w-4 h-4 text-[#00ff88]" />
                      {loadingInit
                        ? 'Connecting to Monnify...'
                        : remainingBalanceNgn === 0
                          ? 'Activate 100% Scholarship Enrollment'
                          : `Pay ${formatNgn(Number(customAmount) || remainingBalanceNgn)} via Monnify Checkout`}
                      {remainingBalanceNgn > 0 && <ExternalLink className="w-3.5 h-3.5" />}
                    </button>

                    {/* Special Payment Request Link for Students With < ₦50,000 */}
                    {paidInstallments === 0 && !pendingSpecialRequest && !approvedSpecialRequest && (
                      <div className="pt-2 border-t border-slate-100 text-center">
                        <button
                          type="button"
                          onClick={() => setShowSpecialForm((prev) => !prev)}
                          className="text-xs font-semibold text-[#0a192f] hover:text-[#00994d] underline cursor-pointer"
                        >
                          Do not have up to ₦50,000 for your first payment? Request Special Approval from Admin
                        </button>

                        {showSpecialForm && (
                          <form
                            onSubmit={handleSubmitSpecialRequest}
                            className="mt-4 text-left rounded-xl border border-slate-200 bg-[#f8fafc] p-5 space-y-3"
                          >
                            <div className="text-xs font-bold text-[#0a192f]">
                              Request Custom Initial Payment (&lt; ₦50,000)
                            </div>
                            <p className="text-xs text-slate-600">
                              If approved by Admin, a payment invoice for your requested amount will be generated automatically and deducted from your total tuition.
                            </p>
                            <div>
                              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                Proposed Initial Amount (NGN)
                              </label>
                              <input
                                type="number"
                                min={1000}
                                max={49999}
                                required
                                value={specialAmount}
                                onChange={(e) => setSpecialAmount(e.target.value)}
                                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-bold text-[#0a192f]"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                Brief Reason / Payment Plan Note
                              </label>
                              <textarea
                                rows={2}
                                required
                                minLength={10}
                                value={specialReason}
                                onChange={(e) => setSpecialReason(e.target.value)}
                                placeholder="Explain what amount you can start with and when you expect to settle the balance..."
                                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs text-slate-900"
                              />
                            </div>
                            <button
                              type="submit"
                              disabled={submittingSpecial}
                              className="w-full rounded-lg bg-[#0a192f] py-2.5 text-xs font-bold text-white hover:bg-[#00994d] cursor-pointer"
                            >
                              {submittingSpecial ? 'Submitting Request...' : 'Submit Request to Admin'}
                            </button>
                          </form>
                        )}
                      </div>
                    )}

                    <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
                      <span className="inline-flex items-center gap-1.5">
                        <ShieldCheck className="w-3.5 h-3.5 text-[#00994d]" />
                        Secured by Monnify by Moniepoint
                      </span>
                      <span>Support WhatsApp: 09052585622</span>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* Transaction & Receipt History */}
        {transactions.length > 0 && (
          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#0a192f]">
              Payment &amp; Receipt History
            </h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 uppercase">
                    <th className="py-2.5 pr-4">Reference</th>
                    <th className="py-2.5 pr-4">Amount</th>
                    <th className="py-2.5 pr-4">Status</th>
                    <th className="py-2.5 text-right">Receipt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {transactions.map((tx) => (
                    <tr key={tx.id}>
                      <td className="py-3 pr-4 font-mono text-[11px] text-[#0a192f]">
                        {tx.paymentReference}
                      </td>
                      <td className="py-3 pr-4 font-semibold text-[#0a192f]">
                        {formatNgn(tx.amountPaid)}
                      </td>
                      <td className="py-3 pr-4">
                        <span
                          className={`inline-block rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                            tx.status === 'PAID'
                              ? 'bg-emerald-100 text-emerald-800'
                              : tx.status === 'FAILED'
                                ? 'bg-red-100 text-red-700'
                                : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {tx.status}
                        </span>
                      </td>
                      <td className="py-3 text-right">
                        {tx.status === 'PAID' ? (
                          <a
                            href={`/api/payments/${tx.id}/receipt`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-semibold text-[#0a192f] hover:underline"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            View Receipt
                          </a>
                        ) : (
                          <span className="text-slate-400">Pending</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
