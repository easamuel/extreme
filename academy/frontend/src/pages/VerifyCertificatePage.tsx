import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { CheckCircle2, ExternalLink, Search, ShieldAlert } from 'lucide-react';
import { apiRequest } from '../lib/api';

interface VerifiedCert {
  serialNumber: string;
  recipientName: string;
  track: string;
  cohortName: string;
  cohortCode: string;
  cohortStartDate: string;
  cohortEndDate: string;
  capstoneTitle: string;
  capstoneLiveUrl: string | null;
  issuedAt: string;
  isRevoked: boolean;
  revokedAt: string | null;
  issuer: string;
}

export const VerifyCertificatePage: React.FC = () => {
  const { serialNumber } = useParams<{ serialNumber?: string }>();
  const navigate = useNavigate();

  const [inputSerial, setInputSerial] = useState(serialNumber || '');
  const [loading, setLoading] = useState(false);
  const [cert, setCert] = useState<VerifiedCert | null>(null);
  const [notFound, setNotFound] = useState(false);

  const lookup = async (code: string) => {
    const clean = code.trim().toUpperCase();
    if (!clean) return;
    setLoading(true);
    setNotFound(false);
    setCert(null);
    try {
      const res = await apiRequest<{ valid: boolean; certificate: VerifiedCert }>(
        `/verify/${encodeURIComponent(clean)}`
      );
      setCert(res.certificate);
    } catch {
      setNotFound(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (serialNumber) {
      setInputSerial(serialNumber);
      void lookup(serialNumber);
    }
  }, [serialNumber]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputSerial.trim()) return;
    navigate(`/verify/${encodeURIComponent(inputSerial.trim().toUpperCase())}`);
  };

  return (
    <div className="min-h-[80vh] bg-[#f8fafc] py-12 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm">
          <div className="bg-[#0a192f] px-6 sm:px-8 py-6 border-b border-white/10">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#00ff88]">
              Public Credential Registry
            </span>
            <h1 className="mt-1 text-xl sm:text-2xl font-bold text-white">
              Verify an ExtremeSolutions Academy Certificate
            </h1>
          </div>

          <div className="p-6 sm:p-8">
            <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={inputSerial}
                onChange={(e) => setInputSerial(e.target.value)}
                placeholder="Enter Serial ID (e.g. ES-WD-2026-001)"
                className="flex-1 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-mono uppercase text-slate-900 focus:border-[#1e3a5f] focus:outline-none"
              />
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0c1f3a] px-6 py-2.5 text-xs font-bold text-white hover:bg-[#1e3a5f] transition-colors cursor-pointer"
              >
                <Search className="w-4 h-4" />
                {loading ? 'Verifying...' : 'Verify'}
              </button>
            </form>

            {notFound && (
              <div className="mt-6 rounded-xl border border-red-200 bg-red-50 p-5 flex items-start gap-3">
                <ShieldAlert className="w-5 h-5 text-red-700 flex-shrink-0 mt-0.5" />
                <div>
                  <div className="text-sm font-bold text-red-900">Record Not Found</div>
                  <p className="text-xs text-red-700 mt-1">
                    No ExtremeSolutions Academy certificate matches the serial ID provided. Confirm the ID printed on the certificate and try again.
                  </p>
                </div>
              </div>
            )}

            {cert && (
              <div
                className={`mt-6 rounded-xl border p-6 ${
                  cert.isRevoked
                    ? 'border-red-300 bg-red-50'
                    : 'border-emerald-200 bg-emerald-50/50'
                }`}
              >
                <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-200">
                  <div className="flex items-center gap-2.5">
                    {cert.isRevoked ? (
                      <ShieldAlert className="w-5 h-5 text-red-700" />
                    ) : (
                      <CheckCircle2 className="w-5 h-5 text-emerald-700" />
                    )}
                    <span className="text-sm font-bold text-[#0a192f]">
                      {cert.isRevoked
                        ? 'Certificate Revoked'
                        : 'Authentic ExtremeSolutions Credential'}
                    </span>
                  </div>
                  <span className="font-mono text-xs font-bold text-[#1e3a5f] bg-white px-2.5 py-1 rounded border border-slate-200">
                    {cert.serialNumber}
                  </span>
                </div>

                <dl className="mt-4 grid sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <dt className="text-slate-500 uppercase tracking-wider">Graduate Name</dt>
                    <dd className="mt-1 text-sm font-bold text-[#0a192f]">{cert.recipientName}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 uppercase tracking-wider">Program Track</dt>
                    <dd className="mt-1 text-sm font-semibold text-slate-800">
                      {cert.track.replace('_', ' ')}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 uppercase tracking-wider">Cohort</dt>
                    <dd className="mt-1 text-sm font-semibold text-slate-800">
                      {cert.cohortName} ({cert.cohortCode})
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 uppercase tracking-wider">Issued Date</dt>
                    <dd className="mt-1 text-sm font-semibold text-slate-800">
                      {new Date(cert.issuedAt).toLocaleDateString()}
                    </dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-slate-500 uppercase tracking-wider">Verified Capstone Project</dt>
                    <dd className="mt-1 text-sm font-semibold text-[#0a192f] flex items-center gap-2">
                      <span>{cert.capstoneTitle}</span>
                      {cert.capstoneLiveUrl && (
                        <a
                          href={cert.capstoneLiveUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-bold text-[#00994d] hover:underline"
                        >
                          Live Deployment <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </dd>
                  </div>
                </dl>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
