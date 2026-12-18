import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, CreditCard, ExternalLink, FileText, ShieldCheck, Tag } from 'lucide-react';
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

  const [transactions, setTransactions] = useState<TransactionItem[]>([]);
  const [loadingInit, setLoadingInit] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  // Coupon state
  const [couponInput, setCouponInput] = useState('');
  const [validatingCoupon, setValidatingCoupon] = useState(false);
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCoupon | null>(null);
  const [couponError, setCouponError] = useState('');

  const loadTransactions = async () => {
    try {
      const res = await apiRequest<{ transactions: TransactionItem[] }>('/payments/my-transactions');
      setTransactions(res.transactions);
    } catch {
      // Ignore if unauthenticated
    }
  };

  useEffect(() => {
    void loadTransactions();
  }, []);

  useEffect(() => {
    if (!callbackRef) return;
    let active = true;
    setVerifying(true);
    setError('');
    apiRequest<{ status: string; verified: boolean }>(`/payments/verify/${encodeURIComponent(callbackRef)}`, {
      method: 'POST',
    })
      .then(async (res) => {
        if (!active) return;
        if (res.verified) {
          setMessage('Payment verified. Your cohort enrollment is now ACTIVE.');
          await refreshUser();
          await loadTransactions();
        } else {
          setMessage(`Current payment status: ${res.status}. If you completed transfer, confirmation arrives within seconds.`);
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
  }, [callbackRef, refreshUser]);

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
    } catch (err) {
      setAppliedCoupon(null);
      setCouponError(err instanceof ApiError ? err.message : 'Invalid coupon code.');
    } finally {
      setValidatingCoupon(false);
    }
  };

  const handlePayWithMonnify = async () => {
    setError('');
    setMessage('');
    setLoadingInit(true);
    try {
      const res = await apiRequest<{
        checkoutUrl?: string;
        instantActivated?: boolean;
        paymentReference: string;
      }>('/payments/initialize', {
        method: 'POST',
        body: JSON.stringify({
          ...(appliedCoupon ? { couponCode: appliedCoupon.code } : {}),
        }),
      });

      if (res.instantActivated) {
        setMessage('100% scholarship coupon verified. Your cohort enrollment is now ACTIVE.');
        await refreshUser();
        await loadTransactions();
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

  const baseTuitionNgn = user?.cohort?.tuitionAmountNgn ?? 150000;
  const finalPayableNgn = appliedCoupon ? appliedCoupon.finalPayableNgn : baseTuitionNgn;
  const isPaid = user?.enrollmentStatus === 'ACTIVE' || user?.enrollmentStatus === 'GRADUATED';

  return (
    <div className="min-h-[80vh] bg-[#F8FAFC] py-12 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="border border-[#CBD5E1] bg-white overflow-hidden">
          <div className="bg-[#0A0D12] px-6 sm:px-8 py-6 border-b border-[#1E293B] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <span className="font-meta text-[11px] font-semibold text-[#00ff88]">
                STEP 2 OF 2 // TUITION SETTLEMENT
              </span>
              <h1 className="font-editorial mt-1.5 text-2xl sm:text-3xl font-medium text-white">
                {isPaid ? 'Enrollment Verified & Active' : 'Complete Cohort Tuition'}
              </h1>
            </div>
            <div className="text-left sm:text-right">
              <div className="font-meta text-[10px] text-[#94A3B8]">TOTAL PAYABLE</div>
              <div className="text-2xl font-bold text-[#00ff88]">{formatNgn(finalPayableNgn)}</div>
            </div>
          </div>

          <div className="p-6 sm:p-8 space-y-6">
            {verifying && (
              <div className="border border-[#CBD5E1] bg-[#F8FAFC] px-4 py-3 text-xs font-medium text-[#0F172A]">
                Verifying transaction directly with Monnify servers...
              </div>
            )}
            {message && (
              <div className="border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900">
                {message}
              </div>
            )}
            {error && (
              <div className="border border-red-300 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
                {error}
              </div>
            )}

            <div className="grid sm:grid-cols-2 gap-4 border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-xs">
              <div>
                <div className="font-meta text-[10px] text-[#475569]">CANDIDATE</div>
                <div className="font-bold text-[#0A0D12] mt-1">{user?.fullName}</div>
                <div className="text-[#475569]">{user?.email}</div>
              </div>
              <div>
                <div className="font-meta text-[10px] text-[#475569]">ASSIGNED COHORT</div>
                <div className="font-bold text-[#0A0D12] mt-1">
                  {user?.cohort?.name || 'Cohort 01'}
                </div>
                <div className="text-[#475569]">
                  Track: {user?.track.replace(/_/g, ' ')}
                </div>
              </div>
            </div>

            {isPaid ? (
              <div className="border border-emerald-300 bg-emerald-50 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-emerald-700 flex-shrink-0 mt-0.5" />
                  <div>
                    <div className="text-sm font-bold text-emerald-950">
                      Your Portal Access Is Unlocked
                    </div>
                    <p className="text-xs text-emerald-800 mt-0.5">
                      You have full access to live Zoom schedules, lecture replays, weekly deliverables, and proctored assessments.
                    </p>
                  </div>
                </div>
                <Link
                  to="/dashboard"
                  className="bg-[#0A0D12] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#1E293B] transition-colors text-center whitespace-nowrap"
                >
                  Enter Candidate Portal
                </Link>
              </div>
            ) : (
              <div className="space-y-6">
                {/* Coupon / Scholarship Code Box */}
                <div className="border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3">
                  <div className="flex items-center gap-2 font-meta text-[10px] font-semibold text-[#0F172A]">
                    <Tag className="w-3.5 h-3.5" />
                    COUPON OR SCHOLARSHIP CODE (OPTIONAL)
                  </div>
                  <form onSubmit={handleApplyCoupon} className="flex flex-col sm:flex-row gap-2.5">
                    <input
                      type="text"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value)}
                      placeholder="Enter code (e.g. ES-SCHOLAR-50)"
                      className="flex-1 font-mono text-xs uppercase border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-[#0A0D12] focus:border-[#0A0D12] focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={validatingCoupon}
                      className="border border-[#0A0D12] bg-white px-4 py-2.5 text-xs font-semibold text-[#0A0D12] hover:bg-[#0A0D12] hover:text-white transition-colors cursor-pointer"
                    >
                      {validatingCoupon ? 'Checking...' : 'Apply Code'}
                    </button>
                  </form>
                  {couponError && <p className="text-xs text-red-700">{couponError}</p>}
                  {appliedCoupon && (
                    <div className="border-t border-[#E2E8F0] pt-3 space-y-1 text-xs">
                      <div className="flex justify-between text-[#475569]">
                        <span>Base Tuition</span>
                        <span>{formatNgn(appliedCoupon.baseTuitionNgn)}</span>
                      </div>
                      <div className="flex justify-between text-emerald-700 font-semibold">
                        <span>Coupon Applied ({appliedCoupon.code})</span>
                        <span>- {formatNgn(appliedCoupon.discountNgn)}</span>
                      </div>
                      <div className="flex justify-between text-[#0A0D12] font-bold pt-1 border-t border-[#E2E8F0]">
                        <span>Final Payable</span>
                        <span>{formatNgn(appliedCoupon.finalPayableNgn)}</span>
                      </div>
                    </div>
                  )}
                </div>

                <p className="text-xs sm:text-sm text-[#475569] leading-relaxed">
                  {finalPayableNgn === 0
                    ? 'Your scholarship coupon covers 100% of tuition. Click below to activate your Candidate Portal immediately.'
                    : 'Proceed to secure Monnify checkout by Moniepoint. You can pay via Debit/Credit Card, Dynamic Virtual Account Bank Transfer, or USSD.'}
                </p>

                <button
                  type="button"
                  onClick={handlePayWithMonnify}
                  disabled={loadingInit}
                  className="w-full inline-flex items-center justify-center gap-2 bg-[#0A0D12] px-6 py-3.5 text-sm font-semibold text-white hover:bg-[#1E293B] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  <CreditCard className="w-4 h-4 text-[#00ff88]" />
                  {loadingInit
                    ? 'Processing...'
                    : finalPayableNgn === 0
                      ? 'Activate 100% Scholarship Enrollment'
                      : `Pay ${formatNgn(finalPayableNgn)} via Monnify Checkout`}
                  {finalPayableNgn > 0 && <ExternalLink className="w-3.5 h-3.5" />}
                </button>

                <div className="flex items-center justify-between text-[11px] text-[#475569] pt-1">
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#00994d]" />
                    Secured by Monnify by Moniepoint
                  </span>
                  <span>Support WhatsApp: 09052585622</span>
                </div>
              </div>
            )}
          </div>
        </div>

        {transactions.length > 0 && (
          <div className="border border-[#CBD5E1] bg-white p-6">
            <h2 className="font-meta text-xs font-semibold text-[#0A0D12]">
              PAYMENT &amp; RECEIPT HISTORY
            </h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E2E8F0] text-[#475569] uppercase">
                    <th className="py-2.5 pr-4">Reference</th>
                    <th className="py-2.5 pr-4">Amount</th>
                    <th className="py-2.5 pr-4">Status</th>
                    <th className="py-2.5 text-right">Receipt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {transactions.map((tx) => (
                    <tr key={tx.id}>
                      <td className="py-3 pr-4 font-mono text-[11px] text-[#0A0D12]">
                        {tx.paymentReference}
                      </td>
                      <td className="py-3 pr-4 font-semibold text-[#0A0D12]">
                        {formatNgn(tx.amountPaid)}
                        {tx.coupon?.code ? (
                          <span className="ml-2 font-mono text-[10px] text-emerald-700">
                            ({tx.coupon.code})
                          </span>
                        ) : null}
                      </td>
                      <td className="py-3 pr-4">
                        <span
                          className={`inline-block px-2 py-0.5 text-[10px] font-bold uppercase ${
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
                            className="inline-flex items-center gap-1 font-semibold text-[#0A0D12] hover:underline"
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
