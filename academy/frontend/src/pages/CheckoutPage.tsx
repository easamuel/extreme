import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  FileText,
  Mail,
  RefreshCw,
  ShieldCheck,
  Tag,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ApiError, apiRequest, formatNgn } from '../lib/api';
import { trackEvent } from '../lib/analytics';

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
  activeGateway?: 'MONNIFY' | 'FLUTTERWAVE';
  emailVerified: boolean;
  enrollmentStatus: string;
  courseStartDate?: string | null;
  accessBlockedReason: string | null;
  isScholarshipSeat?: boolean;
  standardTuitionNgn?: number;
  baseTuitionNgn: number;
  totalDiscountNgn: number;
  netTuitionNgn: number;
  totalPaidNgn: number;
  remainingBalanceNgn: number;
  paidInstallmentsCount: number;
  paidRegularInstallmentsCount?: number;
  hasPaidSpecialRequest?: boolean;
  splitHalfAmountNgn?: number;
  canRequestSpecialPayment?: boolean;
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

type PaymentTab = 'installment' | 'coupon' | 'special';

export const CheckoutPage: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const rawCallbackRef = searchParams.get('paymentReference') || searchParams.get('tx_ref');
  const callbackRef = rawCallbackRef ? rawCallbackRef.split('?')[0].split('&')[0].trim() : null;
  const callbackTransactionId = searchParams.get('transaction_id')?.trim() || null;
  const callbackStatus = searchParams.get('status')?.trim().toLowerCase() || null;

  const [summary, setSummary] = useState<BillingSummary | null>(null);
  const [transactions, setTransactions] = useState<TransactionItem[]>([]);
  const [activeTab, setActiveTab] = useState<PaymentTab>('installment');
  const [customAmount, setCustomAmount] = useState<string>('50000');
  const [loadingInit, setLoadingInit] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [resendingEmail, setResendingEmail] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  // Coupon state
  const [couponInput, setCouponInput] = useState('');
  const [validatingCoupon, setValidatingCoupon] = useState(false);
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCoupon | null>(null);
  const [couponError, setCouponError] = useState('');

  // Special payment request state (< NGN 50,000)
  const [specialAmount, setSpecialAmount] = useState('25000');
  const [specialReason, setSpecialReason] = useState('');
  const [submittingSpecial, setSubmittingSpecial] = useState(false);

  const autoSyncedRef = useRef(false);
  const initialTabSetRef = useRef(false);

  const loadBilling = useCallback(async () => {
    try {
      const [sumRes, txRes] = await Promise.all([
        apiRequest<BillingSummary>('/payments/summary'),
        apiRequest<{ transactions: TransactionItem[] }>('/payments/my-transactions'),
      ]);
      setSummary(sumRes);
      setTransactions(txRes.transactions);

      const paidRegular = sumRes.paidRegularInstallmentsCount ?? sumRes.paidInstallmentsCount;
      const isPostSpecialFirst = Boolean(sumRes.hasPaidSpecialRequest) && paidRegular === 0;

      if (!initialTabSetRef.current) {
        initialTabSetRef.current = true;
        if (!sumRes.hasPaidSpecialRequest && sumRes.specialRequests.some((r) => r.status === 'APPROVED')) {
          setActiveTab('special');
        }
      }

      if (sumRes.isScholarshipSeat) {
        setCustomAmount(String(sumRes.remainingBalanceNgn));
      } else if (paidRegular >= 1) {
        setCustomAmount(String(sumRes.remainingBalanceNgn));
      } else if (isPostSpecialFirst) {
        const half = sumRes.splitHalfAmountNgn ?? Math.ceil(sumRes.remainingBalanceNgn / 2);
        setCustomAmount(String(half));
      } else if (sumRes.remainingBalanceNgn > 0) {
        setCustomAmount((prev) => {
          const num = Number(prev);
          if (!num || num > sumRes.remainingBalanceNgn) {
            return String(Math.min(50000, sumRes.remainingBalanceNgn));
          }
          return prev;
        });
      }
      return { sumRes, txRes };
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    void loadBilling();
  }, [loadBilling]);

  // Cross-tab & cross-device automatic polling while waiting for Email Verification
  useEffect(() => {
    if (!user || user.emailVerifiedAt || user.role === 'ADMIN') return;

    const pollVerification = async () => {
      const updated = await refreshUser();
      if (updated?.emailVerifiedAt) {
        setMessage('Email verified. You can now proceed with payment.');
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

  // Verify Flutterwave or Monnify redirect callback
  useEffect(() => {
    if (!callbackRef) return;
    if (callbackStatus === 'cancelled') {
      setMessage('Payment was cancelled. You can retry whenever you are ready.');
      setSearchParams({}, { replace: true });
      return;
    }
    let active = true;
    setVerifying(true);
    setError('');
    apiRequest<{ status: string; verified: boolean }>(
      `/payments/verify/${encodeURIComponent(callbackRef)}`,
      {
        method: 'POST',
        body: JSON.stringify(callbackTransactionId ? { transactionId: callbackTransactionId } : {}),
      }
    )
      .then(async (res) => {
        if (!active) return;
        if (res.verified) {
          trackEvent('purchase', {
            transaction_id: callbackRef,
            currency: 'NGN',
          });
          setMessage('Payment confirmed. Your student portal access is now active.');
          await refreshUser();
          await loadBilling();
          setSearchParams({}, { replace: true });
        } else {
          setMessage(`Payment status: ${res.status}. If you completed transfer, click Verify Payment below.`);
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
  }, [callbackRef, callbackTransactionId, callbackStatus, refreshUser, loadBilling, setSearchParams]);

  // Auto-sync any pending INITIALIZED transactions on load (if no callbackRef is running)
  useEffect(() => {
    if (callbackRef || autoSyncedRef.current) return;
    const hasPending = transactions.some((tx) => tx.status === 'INITIALIZED');
    if (!hasPending) return;
    autoSyncedRef.current = true;
    apiRequest<{ synced: boolean; verifiedCount: number }>('/payments/sync-pending', {
      method: 'POST',
    })
      .then(async (res) => {
        if (res.verifiedCount > 0) {
          setMessage('Payment confirmed. Your student portal access is now active.');
          await refreshUser();
          await loadBilling();
        }
      })
      .catch(() => {
        // silent background sync
      });
  }, [transactions, callbackRef, refreshUser, loadBilling]);

  const handleSyncPending = async () => {
    setSyncing(true);
    setError('');
    setMessage('');
    try {
      const res = await apiRequest<{ synced: boolean; verifiedCount: number }>(
        '/payments/sync-pending',
        { method: 'POST' }
      );
      if (res.verifiedCount > 0) {
        setMessage('Payment confirmed. Your student portal access is now active.');
        await refreshUser();
        await loadBilling();
      } else {
        setMessage('No newly settled payment found yet. If you just transferred, retry in a moment.');
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to check payment status.');
    } finally {
      setSyncing(false);
    }
  };

  const handleResendVerification = async () => {
    setResendingEmail(true);
    setError('');
    setMessage('');
    try {
      await apiRequest('/auth/resend-verification', { method: 'POST' });
      setMessage(`Verification link sent to ${user?.email}.`);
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
      setMessage('Special request submitted. Check your email for updates.');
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
      const parsedAmount = Number(customAmount);
      const hasValidAmount = customAmount.trim() !== '' && Number.isFinite(parsedAmount) && parsedAmount >= 0;
      const payload: Record<string, unknown> = specialRequestId
        ? { specialRequestId }
        : {
            ...(hasValidAmount && !(appliedCoupon && appliedCoupon.finalPayableNgn === 0)
              ? { customAmountNgn: Math.round(parsedAmount) }
              : {}),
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
        trackEvent('purchase', {
          transaction_id: res.paymentReference,
          currency: 'NGN',
          value: 0,
          coupon: appliedCoupon?.code || undefined,
        });
        setMessage('Scholarship verified. Your enrollment is now active.');
        await refreshUser();
        await loadBilling();
        setLoadingInit(false);
        return;
      }

      if (res.checkoutUrl) {
        trackEvent('begin_checkout', {
          transaction_id: res.paymentReference,
          currency: 'NGN',
          value: Number(customAmount) || summary?.remainingBalanceNgn || 150000,
          track: user?.track,
        });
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
  const paidRegularInstallments = summary?.paidRegularInstallmentsCount ?? paidInstallments;
  const hasPaidSpecialRequest = Boolean(summary?.hasPaidSpecialRequest);
  const splitHalfNgn = Math.ceil(remainingBalanceNgn / 2);
  const showSpecialTab = !hasPaidSpecialRequest && paidInstallments === 0;
  const isFullyPaid = Boolean(summary?.isFullyPaid);

  const approvedSpecial = summary?.specialRequests.find((r) => r.status === 'APPROVED') ?? null;
  const pendingSpecial = summary?.specialRequests.find((r) => r.status === 'PENDING') ?? null;
  const latestSpecial = summary?.specialRequests[0] ?? null;

  const specialStatusLabel = approvedSpecial
    ? 'Approved'
    : pendingSpecial
      ? 'Pending'
      : latestSpecial?.status === 'REJECTED'
        ? 'Rejected'
        : latestSpecial?.status === 'PAID'
          ? 'Paid'
          : 'None';

  const hasPendingTx = transactions.some((tx) => tx.status === 'INITIALIZED');
  const gatewayLabel = summary?.activeGateway === 'FLUTTERWAVE' ? 'Flutterwave' : 'Monnify';

  return (
    <div className="min-h-[80vh] bg-[#f8fafc] py-8 sm:py-12 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-2xl space-y-5">
        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm">
          {/* Compact Top Balance Header */}
          <div className="bg-[#0a192f] px-5 sm:px-7 py-5 flex items-center justify-between gap-4">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#00ff88]">
                {!isEmailVerified
                  ? 'Email Verification'
                  : isFullyPaid
                    ? 'Tuition Paid'
                    : 'Tuition Checkout'}
              </div>
              <h1 className="mt-0.5 text-lg sm:text-xl font-bold text-white">
                {user?.cohort?.name || 'Cohort Tuition'}
              </h1>
            </div>
            <div className="text-right">
              <div className="text-[10px] uppercase tracking-wider text-white/60">Balance</div>
              <div className="text-xl sm:text-2xl font-bold text-[#00ff88]">
                {formatNgn(remainingBalanceNgn)}
              </div>
            </div>
          </div>

          <div className="p-5 sm:p-7 space-y-5">
            {verifying && (
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-medium text-slate-700">
                Verifying payment with {gatewayLabel}...
              </div>
            )}
            {message && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-900">
                {message}
              </div>
            )}
            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700">
                {error}
              </div>
            )}

            {isBlocked && (
              <div className="rounded-xl border border-red-300 bg-red-50 p-4 flex items-start gap-3">
                <AlertTriangle className="w-4 h-4 text-red-700 flex-shrink-0 mt-0.5" />
                <div className="text-xs text-red-800">
                  <strong className="block text-red-900">Portal Access Restricted</strong>
                  {user?.accessBlockedReason || 'Settle your outstanding balance below to restore access.'}
                </div>
              </div>
            )}

            {!isEmailVerified ? (
              <div className="rounded-xl border border-slate-200 bg-[#f8fafc] p-6 text-center space-y-4">
                <div className="w-11 h-11 mx-auto rounded-xl bg-[#00994d]/10 text-[#00994d] flex items-center justify-center">
                  <Mail className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-[#0a192f]">Verify Your Email</h2>
                  <p className="mt-1 text-xs text-slate-600">
                    Open the verification link sent to <strong className="text-[#0a192f]">{user?.email}</strong>. This page unlocks automatically once verified.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleResendVerification}
                    disabled={resendingEmail}
                    className="rounded-lg bg-[#0a192f] px-4 py-2 text-xs font-bold text-white hover:bg-[#00994d] disabled:opacity-60 cursor-pointer"
                  >
                    {resendingEmail ? 'Sending...' : 'Resend Link'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void refreshUser()}
                    className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-[#0a192f] hover:border-[#0a192f] cursor-pointer"
                  >
                    Check Status
                  </button>
                </div>
              </div>
            ) : (
              <>
                {/* Compact 3-Column Balance Strip */}
                <div className="grid grid-cols-3 gap-2 rounded-xl border border-slate-200 bg-[#f8fafc] p-3 text-center">
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-slate-500">Tuition</div>
                    <div className="text-xs sm:text-sm font-bold text-[#0a192f] mt-0.5">
                      {formatNgn(summary?.netTuitionNgn ?? 150000)}
                    </div>
                  </div>
                  <div className="border-x border-slate-200">
                    <div className="text-[10px] uppercase tracking-wider text-slate-500">
                      {hasPaidSpecialRequest
                        ? `Installments (${paidRegularInstallments}/2)`
                        : `Paid (${paidInstallments}/2)`}
                    </div>
                    <div className="text-xs sm:text-sm font-bold text-[#00994d] mt-0.5">
                      {formatNgn(summary?.totalPaidNgn ?? 0)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-slate-500">Balance</div>
                    <div className="text-xs sm:text-sm font-bold text-[#0a192f] mt-0.5">
                      {formatNgn(remainingBalanceNgn)}
                    </div>
                  </div>
                </div>

                {/* Portal Active Link */}
                {user?.enrollmentStatus === 'ACTIVE' && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 flex items-center justify-between gap-3">
                    <div className="flex items-start gap-2 text-xs text-emerald-900">
                      <CheckCircle2 className="w-4 h-4 text-emerald-700 flex-shrink-0 mt-0.5" />
                      <div>
                        <div className="font-semibold">Portal Active</div>
                        {summary?.courseStartDate && (
                          <div className="text-[11px] text-emerald-800 mt-0.5">
                            Course starts{' '}
                            <span className="font-bold">
                              {new Date(summary.courseStartDate).toLocaleString('en-NG', {
                                weekday: 'short',
                                month: 'short',
                                day: 'numeric',
                                year: 'numeric',
                                hour: 'numeric',
                                minute: '2-digit',
                              })}
                            </span>{' '}
                            · Confirmation sent to your email.
                          </div>
                        )}
                      </div>
                    </div>
                    <Link
                      to="/dashboard"
                      className="rounded-lg bg-[#0a192f] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#00994d] whitespace-nowrap"
                    >
                      Open Portal
                    </Link>
                  </div>
                )}

                {/* Pending Payment Reconciliation Bar */}
                {hasPendingTx && !isFullyPaid && (
                  <div className="rounded-xl border border-slate-200 bg-[#f8fafc] px-4 py-3 flex items-center justify-between gap-3">
                    <span className="text-xs text-slate-700">Already paid via {gatewayLabel}?</span>
                    <button
                      type="button"
                      onClick={handleSyncPending}
                      disabled={syncing}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#0a192f] bg-white px-3 py-1.5 text-xs font-bold text-[#0a192f] hover:bg-[#0a192f] hover:text-white transition-colors cursor-pointer"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
                      {syncing ? 'Checking...' : 'Verify Payment'}
                    </button>
                  </div>
                )}

                {/* Payment Option Selector: Scholarship = Direct One-Time Payment; Standard = Installment / Coupon / Special */}
                {!isFullyPaid && summary?.isScholarshipSeat && (
                  <div className="rounded-2xl border border-emerald-200 bg-white p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="inline-block rounded-full bg-[#00994d]/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#00994d]">
                          Partial Scholarship Seat · One-Time Payment
                        </span>
                        <h3 className="mt-1.5 text-base font-bold text-[#0a192f]">
                          Pay {formatNgn(remainingBalanceNgn)} Once to Confirm Your Seat
                        </h3>
                      </div>
                      <div className="text-right">
                        {summary.standardTuitionNgn && (
                          <div className="text-xs text-slate-400 line-through">
                            {formatNgn(summary.standardTuitionNgn)}
                          </div>
                        )}
                        <div className="text-xl font-extrabold text-[#00994d]">
                          {formatNgn(remainingBalanceNgn)}
                        </div>
                      </div>
                    </div>

                    <p className="text-xs text-slate-600 leading-relaxed">
                      One-time scholarship fee paid in full to confirm your seat and unlock your
                      student dashboard.
                    </p>

                    <button
                      type="button"
                      disabled={loadingInit}
                      onClick={() => handlePayNow()}
                      className="w-full rounded-xl bg-[#0a192f] py-3.5 text-sm font-bold text-white hover:bg-[#00994d] disabled:opacity-60 transition-colors cursor-pointer flex items-center justify-center gap-2"
                    >
                      <CreditCard className="w-4 h-4 text-[#00ff88]" />
                      {loadingInit
                        ? `Opening ${gatewayLabel} Checkout...`
                        : `Pay ${formatNgn(remainingBalanceNgn)} Once via ${gatewayLabel}`}
                    </button>

                    <p className="text-[11px] text-slate-500">
                      Pay only via {gatewayLabel} on this platform. Never transfer money into any
                      personal bank account.
                    </p>
                  </div>
                )}

                {!isFullyPaid && !summary?.isScholarshipSeat && (
                  <div className="space-y-4">
                    <div
                      className={`grid grid-cols-1 gap-2 ${
                        showSpecialTab ? 'sm:grid-cols-3' : 'sm:grid-cols-2'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setActiveTab('installment')}
                        className={`rounded-xl px-3.5 py-2.5 text-xs font-bold border transition-colors cursor-pointer text-left sm:text-center ${
                          activeTab === 'installment'
                            ? 'bg-[#0a192f] text-white border-[#0a192f]'
                            : 'bg-white text-[#0a192f] border-slate-200 hover:border-[#0a192f]'
                        }`}
                      >
                        Installment
                      </button>

                      <button
                        type="button"
                        onClick={() => setActiveTab('coupon')}
                        className={`rounded-xl px-3.5 py-2.5 text-xs font-bold border transition-colors cursor-pointer text-left sm:text-center ${
                          activeTab === 'coupon'
                            ? 'bg-[#0a192f] text-white border-[#0a192f]'
                            : 'bg-white text-[#0a192f] border-slate-200 hover:border-[#0a192f]'
                        }`}
                      >
                        Coupon{appliedCoupon ? ' (Applied)' : ''}
                      </button>

                      {showSpecialTab && (
                        <button
                          type="button"
                          onClick={() => setActiveTab('special')}
                          className={`rounded-xl px-3.5 py-2.5 text-xs font-bold border transition-colors cursor-pointer text-left sm:text-center ${
                            activeTab === 'special'
                              ? 'bg-[#0a192f] text-white border-[#0a192f]'
                              : 'bg-white text-[#0a192f] border-slate-200 hover:border-[#0a192f]'
                          }`}
                        >
                          Special Request ({specialStatusLabel})
                        </button>
                      )}
                    </div>

                    {/* SCREEN 1: INSTALLMENT */}
                    {activeTab === 'installment' && (
                      <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4">
                        <div className="flex items-center justify-between text-xs">
                          <label className="font-bold text-[#0a192f]">
                            {paidRegularInstallments >= 1
                              ? 'Final Installment (2 of 2)'
                              : hasPaidSpecialRequest
                                ? `Installment 1 of 2 (Min ${formatNgn(splitHalfNgn)})`
                                : 'Amount to Pay (Min ₦50,000)'}
                          </label>
                          <span className="text-slate-500">
                            {hasPaidSpecialRequest
                              ? 'Remaining split into 2'
                              : 'Max 2 payments'}
                          </span>
                        </div>

                        {hasPaidSpecialRequest && paidRegularInstallments === 0 && (
                          <div className="grid grid-cols-2 gap-2.5 text-xs">
                            <button
                              type="button"
                              onClick={() => setCustomAmount(String(splitHalfNgn))}
                              className={`rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                                Number(customAmount) === splitHalfNgn
                                  ? 'border-[#0a192f] bg-[#0a192f] text-white'
                                  : 'border-slate-200 bg-[#f8fafc] text-[#0a192f] hover:border-[#0a192f]'
                              }`}
                            >
                              <div className="text-[10px] uppercase opacity-75">1st Split (50%)</div>
                              <div className="text-sm font-bold mt-0.5">{formatNgn(splitHalfNgn)}</div>
                            </button>
                            <button
                              type="button"
                              onClick={() => setCustomAmount(String(remainingBalanceNgn))}
                              className={`rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                                Number(customAmount) === remainingBalanceNgn
                                  ? 'border-[#0a192f] bg-[#0a192f] text-white'
                                  : 'border-slate-200 bg-[#f8fafc] text-[#0a192f] hover:border-[#0a192f]'
                              }`}
                            >
                              <div className="text-[10px] uppercase opacity-75">Full Balance</div>
                              <div className="text-sm font-bold mt-0.5">
                                {formatNgn(remainingBalanceNgn)}
                              </div>
                            </button>
                          </div>
                        )}

                        <input
                          type="number"
                          min={
                            paidRegularInstallments >= 1
                              ? remainingBalanceNgn
                              : hasPaidSpecialRequest
                                ? splitHalfNgn
                                : Math.min(50000, remainingBalanceNgn)
                          }
                          max={remainingBalanceNgn}
                          step={500}
                          disabled={paidRegularInstallments >= 1}
                          value={customAmount}
                          onChange={(e) => setCustomAmount(e.target.value)}
                          className="w-full rounded-xl border border-slate-300 px-4 py-3 text-lg font-bold text-[#0a192f] focus:border-[#00994d] focus:outline-none disabled:bg-slate-100"
                        />

                        {!hasPaidSpecialRequest && paidRegularInstallments === 0 && (
                          <div className="flex flex-wrap gap-2">
                            {[50000, 75000, 100000, remainingBalanceNgn]
                              .filter((v, idx, arr) => v <= remainingBalanceNgn && arr.indexOf(v) === idx)
                              .map((preset) => (
                                <button
                                  key={preset}
                                  type="button"
                                  onClick={() => setCustomAmount(String(preset))}
                                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold border cursor-pointer ${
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

                        <button
                          type="button"
                          onClick={() => handlePayNow()}
                          disabled={loadingInit}
                          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0a192f] px-5 py-3.5 text-sm font-bold text-white hover:bg-[#00994d] disabled:opacity-60 transition-colors cursor-pointer"
                        >
                          <CreditCard className="w-4 h-4 text-[#00ff88]" />
                          {loadingInit
                            ? `Connecting to ${gatewayLabel}...`
                            : remainingBalanceNgn === 0
                              ? 'Activate Enrollment'
                              : `Pay ${formatNgn(Number(customAmount) || remainingBalanceNgn)}`}
                          {remainingBalanceNgn > 0 && <ExternalLink className="w-3.5 h-3.5" />}
                        </button>

                        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[11px] leading-relaxed text-amber-950">
                          <span className="font-bold">Official platform payments only:</span> Never
                          pay into anyone&apos;s personal or private bank account. Payments made
                          outside this platform are not recognised.{' '}
                          <Link to="/refunds" className="font-semibold underline">
                            Refund &amp; Deferral Policy
                          </Link>{' '}
                          ·{' '}
                          <Link to="/terms" className="font-semibold underline">
                            Terms
                          </Link>
                        </div>
                      </div>
                    )}

                    {/* SCREEN 2: COUPON */}
                    {activeTab === 'coupon' && (
                      <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4">
                        <div className="flex items-center gap-2 text-xs font-bold text-[#0a192f]">
                          <Tag className="w-3.5 h-3.5 text-[#00994d]" />
                          Apply Coupon or Scholarship Code
                        </div>

                        <form onSubmit={handleApplyCoupon} className="flex gap-2">
                          <input
                            type="text"
                            value={couponInput}
                            onChange={(e) => setCouponInput(e.target.value)}
                            placeholder="Enter code"
                            className="flex-1 font-mono text-xs uppercase rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-[#0a192f] focus:border-[#00994d] focus:outline-none"
                          />
                          <button
                            type="submit"
                            disabled={validatingCoupon}
                            className="rounded-lg bg-[#0a192f] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#00994d] transition-colors cursor-pointer"
                          >
                            {validatingCoupon ? 'Checking...' : 'Apply'}
                          </button>
                        </form>

                        {couponError && <p className="text-xs text-red-700">{couponError}</p>}

                        {appliedCoupon && (
                          <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 space-y-2 text-xs">
                            <div className="flex justify-between text-emerald-800 font-semibold">
                              <span>Code: {appliedCoupon.code}</span>
                              <span>- {formatNgn(appliedCoupon.discountNgn)}</span>
                            </div>
                            <div className="flex justify-between text-[#0a192f] font-bold">
                              <span>New Balance</span>
                              <span>{formatNgn(appliedCoupon.finalPayableNgn)}</span>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                appliedCoupon.finalPayableNgn === 0
                                  ? handlePayNow()
                                  : setActiveTab('installment')
                              }
                              disabled={loadingInit}
                              className="w-full mt-2 rounded-lg bg-[#00994d] py-2.5 text-xs font-bold text-white hover:bg-[#007d3f] cursor-pointer"
                            >
                              {appliedCoupon.finalPayableNgn === 0
                                ? loadingInit
                                  ? 'Activating...'
                                  : 'Activate 100% Scholarship'
                                : 'Proceed to Pay'}
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {/* SCREEN 3: SPECIAL REQUEST */}
                    {showSpecialTab && activeTab === 'special' && (
                      <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4">
                        {approvedSpecial ? (
                          <div className="space-y-3">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold uppercase tracking-wider text-[#00994d]">
                                Approved Amount
                              </span>
                              <span className="text-lg font-extrabold text-[#0a192f]">
                                {formatNgn(approvedSpecial.requestedAmountNgn)}
                              </span>
                            </div>
                            {approvedSpecial.adminNote && (
                              <div className="rounded-lg border border-slate-200 bg-[#f8fafc] p-3 text-xs text-slate-700">
                                <strong>Admin Note:</strong> {approvedSpecial.adminNote}
                              </div>
                            )}
                            <button
                              type="button"
                              onClick={() => handlePayNow(approvedSpecial.id)}
                              disabled={loadingInit}
                              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#00994d] px-5 py-3 text-sm font-bold text-white hover:bg-[#007d3f] transition-colors cursor-pointer"
                            >
                              <CreditCard className="w-4 h-4" />
                              {loadingInit
                                ? `Opening ${gatewayLabel}...`
                                : `Pay Approved ${formatNgn(approvedSpecial.requestedAmountNgn)}`}
                            </button>
                          </div>
                        ) : pendingSpecial ? (
                          <div className="space-y-2 text-xs text-slate-700">
                            <div className="font-bold text-amber-800">
                              Request Pending Review ({formatNgn(pendingSpecial.requestedAmountNgn)})
                            </div>
                            <p>
                              You will receive an email once Admin reviews your request. If approved, your payment button will appear here.
                            </p>
                          </div>
                        ) : paidInstallments > 0 ? (
                          <div className="text-xs text-slate-600">
                            Special initial payment requests apply only before your first installment. Use the Installment tab to settle your remaining balance.
                          </div>
                        ) : (
                          <form onSubmit={handleSubmitSpecialRequest} className="space-y-3">
                            {latestSpecial?.status === 'REJECTED' && (
                              <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                                <strong>Previous Request Declined:</strong>{' '}
                                {latestSpecial.adminNote || 'You may submit a revised amount below.'}
                              </div>
                            )}

                            <div className="text-xs font-bold text-[#0a192f]">
                              Request Custom First Payment (&lt; ₦50,000)
                            </div>

                            <div>
                              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                Proposed Amount (NGN)
                              </label>
                              <input
                                type="number"
                                min={1000}
                                max={49999}
                                required
                                value={specialAmount}
                                onChange={(e) => setSpecialAmount(e.target.value)}
                                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-bold text-[#0a192f] focus:border-[#00994d] focus:outline-none"
                              />
                            </div>

                            <div>
                              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                Payment Plan Note
                              </label>
                              <textarea
                                rows={2}
                                required
                                minLength={10}
                                value={specialReason}
                                onChange={(e) => setSpecialReason(e.target.value)}
                                placeholder="State what you can pay now and when you will pay the balance..."
                                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs text-slate-900 focus:border-[#00994d] focus:outline-none"
                              />
                            </div>

                            <button
                              type="submit"
                              disabled={submittingSpecial}
                              className="w-full rounded-lg bg-[#0a192f] py-2.5 text-xs font-bold text-white hover:bg-[#00994d] transition-colors cursor-pointer"
                            >
                              {submittingSpecial ? 'Submitting...' : 'Submit Request'}
                            </button>
                          </form>
                        )}
                      </div>
                    )}

                    <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
                      <span className="inline-flex items-center gap-1.5">
                        <ShieldCheck className="w-3.5 h-3.5 text-[#00994d]" />
                        Secured by {gatewayLabel}
                      </span>
                      <span>academy@extremesolutions.com.ng</span>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* Transaction & Receipt History */}
        {transactions.length > 0 && (
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#0a192f]">
              Payment History
            </h2>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 uppercase">
                    <th className="py-2 pr-3">Reference</th>
                    <th className="py-2 pr-3">Amount</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {transactions.map((tx) => (
                    <tr key={tx.id}>
                      <td className="py-2.5 pr-3 font-mono text-[11px] text-[#0a192f]">
                        {tx.paymentReference}
                      </td>
                      <td className="py-2.5 pr-3 font-semibold text-[#0a192f]">
                        {formatNgn(tx.amountPaid)}
                      </td>
                      <td className="py-2.5 pr-3">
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
                      <td className="py-2.5 text-right">
                        {tx.status === 'PAID' ? (
                          <a
                            href={`/api/payments/${tx.id}/receipt`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-semibold text-[#0a192f] hover:underline"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            Receipt
                          </a>
                        ) : tx.status === 'INITIALIZED' ? (
                          <button
                            type="button"
                            onClick={handleSyncPending}
                            disabled={syncing}
                            className="font-semibold text-[#00994d] hover:underline cursor-pointer"
                          >
                            Verify
                          </button>
                        ) : (
                          <span className="text-slate-400">Failed</span>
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
