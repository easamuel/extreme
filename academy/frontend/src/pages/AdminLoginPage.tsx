import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../lib/api';
import { SeoHead } from '../components/SeoHead';

export const AdminLoginPage: React.FC = () => {
  const { login, logout } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await login(email, password);
      if (user.role !== 'ADMIN') {
        await logout();
        setError('Administrator credentials required.');
        return;
      }
      navigate('/admin');
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Invalid administrator credentials.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[82vh] bg-[#0A0D12] flex items-center justify-center py-12 px-4 sm:px-6">
      <SeoHead
        title="Administration | ExtremeSolutions Academy"
        description="Restricted administration login."
        path="/jj/web/admin"
        noindex
      />
      <div className="w-full max-w-md border border-[#1E293B] bg-[#0F172A] overflow-hidden">
        <div className="px-6 py-6 border-b border-[#1E293B] bg-[#0A0D12]">
          <div className="font-meta text-[10px] font-semibold text-[#00ff88]">
            EXTREMESOLUTIONS // RESTRICTED ACCESS
          </div>
          <h1 className="font-editorial mt-2 text-2xl font-medium text-white">
            Administration Dashboard
          </h1>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="border border-red-500/40 bg-red-950/60 px-4 py-3 text-xs font-medium text-red-200">
              {error}
            </div>
          )}

          <div>
            <label className="block font-meta text-[10px] font-semibold text-[#94A3B8] mb-1.5">
              ADMIN EMAIL
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@extremesolutions.com.ng"
              className="w-full border border-[#334155] bg-[#0A0D12] px-3.5 py-2.5 text-sm text-white focus:border-[#00ff88] focus:outline-none"
            />
          </div>

          <div>
            <label className="block font-meta text-[10px] font-semibold text-[#94A3B8] mb-1.5">
              PASSWORD
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter administrator password"
                className="w-full border border-[#334155] bg-[#0A0D12] pl-3.5 pr-11 py-2.5 text-sm text-white focus:border-[#00ff88] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute inset-y-0 right-0 flex items-center px-3 text-[#94A3B8] hover:text-white cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-[#00ff88] px-5 py-3 text-xs font-bold uppercase tracking-wider text-[#0A0D12] hover:bg-[#00cc6a] disabled:opacity-60 transition-colors cursor-pointer"
          >
            {submitting ? 'Authenticating...' : 'Sign In to Admin Dashboard'}
          </button>
        </form>
      </div>
    </div>
  );
};
