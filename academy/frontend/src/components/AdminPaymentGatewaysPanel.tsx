import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { ApiError, apiRequest } from '../lib/api';

type GatewayName = 'MONNIFY' | 'FLUTTERWAVE';

interface PaymentGatewayView {
  activeGateway: GatewayName;
  updatedAt: string | null;
  flutterwave: {
    configured: boolean;
    hasPublicKey: boolean;
    hasSecretKey: boolean;
    hasWebhookHash: boolean;
    publicKeyMasked: string;
    secretKeyMasked: string;
    webhookHashMasked: string;
    webhookUrl: string;
  };
  monnify: {
    configured: boolean;
    hasApiKey: boolean;
    hasSecretKey: boolean;
    contractCode: string;
    baseUrl: string;
    apiKeyMasked: string;
    secretKeyMasked: string;
    webhookUrl: string;
  };
}

export const AdminPaymentGatewaysPanel: React.FC = () => {
  const [data, setData] = useState<PaymentGatewayView | null>(null);
  const [loading, setLoading] = useState(true);
  const [switching, setSwitching] = useState(false);
  const [savingFlw, setSavingFlw] = useState(false);
  const [savingMon, setSavingMon] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);

  // Flutterwave form inputs (blank means keep saved key)
  const [flwPublicKey, setFlwPublicKey] = useState('');
  const [flwSecretKey, setFlwSecretKey] = useState('');
  const [flwWebhookHash, setFlwWebhookHash] = useState('');
  const [showFlwSecret, setShowFlwSecret] = useState(false);

  // Monnify form inputs
  const [monApiKey, setMonApiKey] = useState('');
  const [monSecretKey, setMonSecretKey] = useState('');
  const [monContractCode, setMonContractCode] = useState('');
  const [monBaseUrl, setMonBaseUrl] = useState('');
  const [showMonSecret, setShowMonSecret] = useState(false);

  const loadConfig = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<{ gateway: PaymentGatewayView }>('/admin/payment-gateways');
      setData(res.gateway);
      setMonContractCode(res.gateway.monnify.contractCode || '');
      setMonBaseUrl(res.gateway.monnify.baseUrl || '');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load payment gateway settings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadConfig();
  }, [loadConfig]);

  const copyToClipboard = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedUrl(label);
      window.setTimeout(() => setCopiedUrl(null), 2000);
    } catch {
      // ignore clipboard errors on non-https local previews
    }
  };

  const handleToggleActiveGateway = async (nextGateway: GatewayName) => {
    if (!data || data.activeGateway === nextGateway) return;
    setSwitching(true);
    setError('');
    setSuccess('');
    try {
      const res = await apiRequest<{ message: string; gateway: PaymentGatewayView }>(
        '/admin/payment-gateways',
        {
          method: 'PUT',
          body: JSON.stringify({ activeGateway: nextGateway }),
        }
      );
      setData(res.gateway);
      setSuccess(
        `Live checkout gateway switched to ${nextGateway === 'FLUTTERWAVE' ? 'Flutterwave' : 'Monnify'}. New student checkouts will use it immediately.`
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to switch live gateway.');
    } finally {
      setSwitching(false);
    }
  };

  const handleSaveFlutterwave = async (e: React.FormEvent, activateNow = false) => {
    e.preventDefault();
    setSavingFlw(true);
    setError('');
    setSuccess('');
    try {
      const payload: Record<string, string> = {};
      if (flwPublicKey.trim()) payload.flutterwavePublicKey = flwPublicKey.trim();
      if (flwSecretKey.trim()) payload.flutterwaveSecretKey = flwSecretKey.trim();
      if (flwWebhookHash.trim()) payload.flutterwaveWebhookHash = flwWebhookHash.trim();
      if (activateNow) payload.activeGateway = 'FLUTTERWAVE';

      const res = await apiRequest<{ message: string; gateway: PaymentGatewayView }>(
        '/admin/payment-gateways',
        {
          method: 'PUT',
          body: JSON.stringify(payload),
        }
      );
      setData(res.gateway);
      setFlwPublicKey('');
      setFlwSecretKey('');
      setFlwWebhookHash('');
      setSuccess(
        activateNow
          ? 'Flutterwave live keys saved and Flutterwave is now the active live gateway.'
          : 'Flutterwave keys saved and encrypted securely.'
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to save Flutterwave settings.');
    } finally {
      setSavingFlw(false);
    }
  };

  const handleSaveMonnify = async (e: React.FormEvent, activateNow = false) => {
    e.preventDefault();
    setSavingMon(true);
    setError('');
    setSuccess('');
    try {
      const payload: Record<string, string> = {};
      if (monApiKey.trim()) payload.monnifyApiKey = monApiKey.trim();
      if (monSecretKey.trim()) payload.monnifySecretKey = monSecretKey.trim();
      if (monContractCode.trim()) payload.monnifyContractCode = monContractCode.trim();
      if (monBaseUrl.trim()) payload.monnifyBaseUrl = monBaseUrl.trim();
      if (activateNow) payload.activeGateway = 'MONNIFY';

      const res = await apiRequest<{ message: string; gateway: PaymentGatewayView }>(
        '/admin/payment-gateways',
        {
          method: 'PUT',
          body: JSON.stringify(payload),
        }
      );
      setData(res.gateway);
      setMonApiKey('');
      setMonSecretKey('');
      setSuccess(
        activateNow
          ? 'Monnify keys saved and Monnify is now the active live gateway.'
          : 'Monnify keys saved and encrypted securely.'
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to save Monnify settings.');
    } finally {
      setSavingMon(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
        Loading payment gateway settings...
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl">
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          {error}
        </div>
      )}
      {success && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 flex-shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {/* CARD 1: ONE-CLICK LIVE GATEWAY SWITCH */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-[#0a192f] uppercase tracking-wider flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#00994d]" />
              Active Live Payment Gateway
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Toggle which provider handles new student checkouts. Existing pending transactions
              continue to verify against their original provider automatically.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadConfig()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#0a192f] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Flutterwave Option */}
            <button
              type="button"
              disabled={switching}
              onClick={() => void handleToggleActiveGateway('FLUTTERWAVE')}
              className={`rounded-xl border-2 p-4 text-left transition-all cursor-pointer ${
                data?.activeGateway === 'FLUTTERWAVE'
                  ? 'border-[#00994d] bg-emerald-50/50'
                  : 'border-slate-200 bg-white hover:border-slate-400'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-base font-bold text-[#0a192f]">Flutterwave</span>
                {data?.activeGateway === 'FLUTTERWAVE' ? (
                  <span className="rounded-full bg-[#00994d] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                    Live Now
                  </span>
                ) : (
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-600">
                    Standby
                  </span>
                )}
              </div>
              <p className="mt-1.5 text-xs text-slate-600">
                Card, Bank Transfer, and USSD hosted checkout via Flutterwave v3.
              </p>
              <div className="mt-3 text-[11px] font-semibold">
                {data?.flutterwave.configured ? (
                  <span className="text-emerald-700">Keys linked and ready</span>
                ) : (
                  <span className="text-amber-700">Add your Flutterwave Secret Key below first</span>
                )}
              </div>
            </button>

            {/* Monnify Option */}
            <button
              type="button"
              disabled={switching}
              onClick={() => void handleToggleActiveGateway('MONNIFY')}
              className={`rounded-xl border-2 p-4 text-left transition-all cursor-pointer ${
                data?.activeGateway === 'MONNIFY'
                  ? 'border-[#00994d] bg-emerald-50/50'
                  : 'border-slate-200 bg-white hover:border-slate-400'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-base font-bold text-[#0a192f]">Monnify</span>
                {data?.activeGateway === 'MONNIFY' ? (
                  <span className="rounded-full bg-[#00994d] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                    Live Now
                  </span>
                ) : (
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-600">
                    Standby
                  </span>
                )}
              </div>
              <p className="mt-1.5 text-xs text-slate-600">
                Card and Account Transfer checkout via Monnify.
              </p>
              <div className="mt-3 text-[11px] font-semibold">
                {data?.monnify.configured ? (
                  <span className="text-emerald-700">Keys linked and ready</span>
                ) : (
                  <span className="text-amber-700">Add Monnify credentials below first</span>
                )}
              </div>
            </button>
          </div>

          {data?.updatedAt && (
            <div className="text-[11px] text-slate-500">
              Last updated: {new Date(data.updatedAt).toLocaleString('en-NG')}
            </div>
          )}
        </div>
      </div>

      {/* CARD 2: FLUTTERWAVE LIVE CREDENTIALS */}
      <form
        onSubmit={(e) => void handleSaveFlutterwave(e, false)}
        className="rounded-xl border border-slate-200 bg-white overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#0a192f] uppercase tracking-wider flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-[#00994d]" />
              Flutterwave Live Keys
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Encrypted with AES-256-GCM in the database. Leave any field blank to keep the
              existing saved key.
            </p>
          </div>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
              data?.flutterwave.configured
                ? 'bg-emerald-100 text-emerald-800'
                : 'bg-amber-100 text-amber-800'
            }`}
          >
            {data?.flutterwave.configured ? 'Configured' : 'Not Configured'}
          </span>
        </div>

        <div className="p-6 space-y-4">
          {/* Webhook URL Box */}
          <div className="rounded-lg border border-slate-200 bg-[#f8fafc] p-3.5 space-y-1.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
              Flutterwave Webhook URL
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <code className="text-xs font-mono text-[#0a192f] break-all">
                {data?.flutterwave.webhookUrl}
              </code>
              <button
                type="button"
                onClick={() =>
                  void copyToClipboard(data?.flutterwave.webhookUrl || '', 'flw-webhook')
                }
                className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0a192f] hover:border-[#0a192f] cursor-pointer"
              >
                {copiedUrl === 'flw-webhook' ? (
                  <>
                    <Check className="w-3 h-3 text-emerald-600" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" />
                    Copy URL
                  </>
                )}
              </button>
            </div>
            <p className="text-[11px] text-slate-500">
              Paste this URL into Flutterwave Dashboard &gt; Settings &gt; Webhooks, set a Secret
              Hash there, and paste the same Secret Hash below.
            </p>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#0a192f] mb-1">
              Public Key (FLWPUBK-...)
              {data?.flutterwave.hasPublicKey && (
                <span className="ml-2 font-mono font-normal text-slate-500">
                  Saved: {data.flutterwave.publicKeyMasked}
                </span>
              )}
            </label>
            <input
              type="text"
              value={flwPublicKey}
              onChange={(e) => setFlwPublicKey(e.target.value)}
              placeholder="FLWPUBK-xxxxxxxxxxxxxxxxxxxx-X"
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-xs font-mono text-[#0a192f] focus:border-[#00994d] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#0a192f] mb-1">
              Secret Key (FLWSECK-...)
              {data?.flutterwave.hasSecretKey && (
                <span className="ml-2 font-mono font-normal text-slate-500">
                  Saved: {data.flutterwave.secretKeyMasked}
                </span>
              )}
            </label>
            <div className="relative">
              <input
                type={showFlwSecret ? 'text' : 'password'}
                value={flwSecretKey}
                onChange={(e) => setFlwSecretKey(e.target.value)}
                placeholder="FLWSECK-xxxxxxxxxxxxxxxxxxxx-X"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 pr-10 text-xs font-mono text-[#0a192f] focus:border-[#00994d] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowFlwSecret((s) => !s)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-[#0a192f] cursor-pointer"
                aria-label="Toggle Flutterwave secret visibility"
              >
                {showFlwSecret ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#0a192f] mb-1">
              Webhook Secret Hash (verif-hash)
              {data?.flutterwave.hasWebhookHash && (
                <span className="ml-2 font-mono font-normal text-slate-500">
                  Saved: {data.flutterwave.webhookHashMasked}
                </span>
              )}
            </label>
            <input
              type={showFlwSecret ? 'text' : 'password'}
              value={flwWebhookHash}
              onChange={(e) => setFlwWebhookHash(e.target.value)}
              placeholder="Paste the exact Secret Hash from Flutterwave Webhooks"
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-xs font-mono text-[#0a192f] focus:border-[#00994d] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="submit"
              disabled={savingFlw}
              className="rounded-lg bg-[#0a192f] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#00994d] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {savingFlw ? 'Saving...' : 'Save Flutterwave Keys'}
            </button>
            <button
              type="button"
              disabled={savingFlw}
              onClick={(e) => void handleSaveFlutterwave(e, true)}
              className="rounded-lg bg-[#00994d] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#007d3f] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {savingFlw ? 'Saving...' : 'Save & Switch Live to Flutterwave'}
            </button>
          </div>
        </div>
      </form>

      {/* CARD 3: MONNIFY CREDENTIALS */}
      <form
        onSubmit={(e) => void handleSaveMonnify(e, false)}
        className="rounded-xl border border-slate-200 bg-white overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#0a192f] uppercase tracking-wider flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-slate-600" />
              Monnify Credentials (Fallback / Standby)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Update or rotate Monnify keys here at any time without editing server files.
            </p>
          </div>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
              data?.monnify.configured
                ? 'bg-emerald-100 text-emerald-800'
                : 'bg-amber-100 text-amber-800'
            }`}
          >
            {data?.monnify.configured ? 'Configured' : 'Not Configured'}
          </span>
        </div>

        <div className="p-6 space-y-4">
          <div className="rounded-lg border border-slate-200 bg-[#f8fafc] p-3.5 space-y-1.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
              Monnify Webhook URL
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <code className="text-xs font-mono text-[#0a192f] break-all">
                {data?.monnify.webhookUrl}
              </code>
              <button
                type="button"
                onClick={() => void copyToClipboard(data?.monnify.webhookUrl || '', 'mon-webhook')}
                className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0a192f] hover:border-[#0a192f] cursor-pointer"
              >
                {copiedUrl === 'mon-webhook' ? (
                  <>
                    <Check className="w-3 h-3 text-emerald-600" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" />
                    Copy URL
                  </>
                )}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#0a192f] mb-1">
              API Key
              {data?.monnify.hasApiKey && (
                <span className="ml-2 font-mono font-normal text-slate-500">
                  Saved: {data.monnify.apiKeyMasked}
                </span>
              )}
            </label>
            <input
              type="text"
              value={monApiKey}
              onChange={(e) => setMonApiKey(e.target.value)}
              placeholder="MK_PROD_..."
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-xs font-mono text-[#0a192f] focus:border-[#00994d] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#0a192f] mb-1">
              Secret Key
              {data?.monnify.hasSecretKey && (
                <span className="ml-2 font-mono font-normal text-slate-500">
                  Saved: {data.monnify.secretKeyMasked}
                </span>
              )}
            </label>
            <div className="relative">
              <input
                type={showMonSecret ? 'text' : 'password'}
                value={monSecretKey}
                onChange={(e) => setMonSecretKey(e.target.value)}
                placeholder="Enter new Monnify Secret Key"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 pr-10 text-xs font-mono text-[#0a192f] focus:border-[#00994d] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowMonSecret((s) => !s)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-[#0a192f] cursor-pointer"
                aria-label="Toggle Monnify secret visibility"
              >
                {showMonSecret ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#0a192f] mb-1">Contract Code</label>
              <input
                type="text"
                value={monContractCode}
                onChange={(e) => setMonContractCode(e.target.value)}
                placeholder="10-digit contract code"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-xs font-mono text-[#0a192f] focus:border-[#00994d] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#0a192f] mb-1">Base URL</label>
              <input
                type="url"
                value={monBaseUrl}
                onChange={(e) => setMonBaseUrl(e.target.value)}
                placeholder="https://api.monnify.com"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-xs font-mono text-[#0a192f] focus:border-[#00994d] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="submit"
              disabled={savingMon}
              className="rounded-lg bg-[#0a192f] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#00994d] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {savingMon ? 'Saving...' : 'Save Monnify Keys'}
            </button>
            <button
              type="button"
              disabled={savingMon}
              onClick={(e) => void handleSaveMonnify(e, true)}
              className="rounded-lg border border-[#0a192f] bg-white px-4 py-2.5 text-xs font-bold text-[#0a192f] hover:bg-[#0a192f] hover:text-white disabled:opacity-60 transition-colors cursor-pointer"
            >
              {savingMon ? 'Saving...' : 'Save & Switch Live to Monnify'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
