import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../lib/api';
import { SeoHead } from '../components/SeoHead';

export const LoginPage: React.FC = () => {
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
      if (user.role === 'ADMIN') {
        await logout();
        setError('Please sign in through the restricted administration portal.');
        return;
      } else if (user.role === 'TUTOR') {
        navigate('/tutor');
      } else if (user.enrollmentStatus === 'PENDING_PAYMENT') {
        navigate('/checkout');
      } else {
        navigate('/dashboard');
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Unable to sign in. Please verify your credentials.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[78vh] bg-[#f8fafc] flex items-center justify-center py-12 px-4 sm:px-6">
      <SeoHead
        title="Student Login | ExtremeSolutions Academy"
        description="Sign in to your ExtremeSolutions Academy student dashboard."
        path="/login"
        noindex
      />
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm">
        <div className="bg-[#0a192f] px-6 py-6 border-b border-white/10">
          <h1 className="text-xl font-bold text-white">
            Sign In to ExtremeSolutions Academy
          </h1>
          <p className="mt-1 text-xs text-white/70">
            Access your cohort curriculum, live sessions, assignments, and assessments.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Email Address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="student@domain.com"
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#1e3a5f] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Password
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full rounded-lg border border-slate-300 pl-3.5 pr-11 py-2.5 text-sm text-slate-900 focus:border-[#1e3a5f] focus:outline-none"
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
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-[#0c1f3a] px-5 py-3 text-sm font-bold text-white hover:bg-[#1e3a5f] disabled:opacity-60 transition-colors cursor-pointer"
          >
            {submitting ? 'Signing In...' : 'Sign In'}
          </button>

          <p className="text-center text-xs text-slate-500 pt-2">
            Not enrolled yet?{' '}
            <Link to="/register" className="font-semibold text-[#1e3a5f] hover:underline">
              Create your student account
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
};
