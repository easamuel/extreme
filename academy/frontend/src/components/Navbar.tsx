import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Menu, X, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const Navbar: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    setMobileOpen(false);
    navigate('/');
  };

  return (
    <header className="no-print sticky top-0 z-40 w-full bg-white border-b border-[#E2E8F0]">
      {/* Top Institutional Bar */}
      <div className="bg-[#0A0D12] text-[#CBD5E1] border-b border-[#1E293B]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-2">
          <p className="font-meta text-[10px] sm:text-[11px] leading-relaxed text-center sm:text-left truncate">
            EXTREMESOLUTIONS LIMITED (RC-REGISTERED) &nbsp;|&nbsp; ACADEMIC &amp; PROFESSIONAL TRAINING DIVISION &nbsp;|&nbsp; COHORT 01 ADMISSIONS OPEN
          </p>
        </div>
      </div>

      {/* Primary Editorial Navigation */}
      <nav className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8" aria-label="Primary Navigation">
        <div className="flex h-16 sm:h-[72px] items-center justify-between gap-4">
          {/* Left: EXTREMESOLUTIONS wordmark + / ACADEMY */}
          <Link to="/" className="flex items-center gap-2.5 sm:gap-3 hover:opacity-85 transition-opacity">
            <img
              src="/images/es-mark.png"
              alt="ExtremeSolutions Mark"
              className="h-7 w-auto object-contain flex-shrink-0"
            />
            <div className="flex items-baseline gap-2">
              <span className="text-sm sm:text-[15px] font-bold tracking-tight text-[#0A0D12]">
                EXTREME<span className="text-[#1E3A5F]">SOLUTIONS</span>
              </span>
              <span className="font-meta text-[11px] font-medium text-[#475569]">
                / ACADEMY
              </span>
            </div>
          </Link>

          {/* Center Links */}
          <div className="hidden lg:flex items-center gap-7">
            <a
              href="/#programmes"
              className="text-[13px] font-medium text-[#475569] hover:text-[#0A0D12] transition-colors"
            >
              Programmes
            </a>
            <a
              href="/#methodology"
              className="text-[13px] font-medium text-[#475569] hover:text-[#0A0D12] transition-colors"
            >
              Methodology
            </a>
            <a
              href="/#admissions"
              className="text-[13px] font-medium text-[#475569] hover:text-[#0A0D12] transition-colors"
            >
              Admissions &amp; Fees
            </a>
            <Link
              to="/verify"
              className="text-[13px] font-medium text-[#475569] hover:text-[#0A0D12] transition-colors"
            >
              Verify Credential
            </Link>
          </div>

          {/* Right CTAs */}
          <div className="hidden md:flex items-center gap-3">
            {!user ? (
              <>
                <Link
                  to="/login"
                  className="border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-semibold text-[#0A0D12] hover:border-[#0A0D12] transition-colors"
                >
                  Candidate Login
                </Link>
                <Link
                  to="/register"
                  className="bg-[#0A0D12] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E293B] transition-colors"
                >
                  Apply for Cohort 01
                </Link>
              </>
            ) : (
              <>
                <Link
                  to={
                    user.role === 'ADMIN'
                      ? '/admin'
                      : user.enrollmentStatus === 'PENDING_PAYMENT'
                        ? '/checkout'
                        : '/dashboard'
                  }
                  className="bg-[#0A0D12] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E293B] transition-colors"
                >
                  {user.role === 'ADMIN'
                    ? 'Admin Console'
                    : user.enrollmentStatus === 'PENDING_PAYMENT'
                      ? 'Complete Tuition'
                      : 'Candidate Portal'}
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 border border-[#CBD5E1] px-3.5 py-2 text-xs font-medium text-[#0A0D12] hover:border-[#0A0D12] transition-colors cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign Out
                </button>
              </>
            )}
          </div>

          {/* Mobile Toggle */}
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden inline-flex items-center justify-center border border-[#E2E8F0] p-2 text-[#0A0D12]"
            aria-label="Toggle Menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="md:hidden border-t border-[#E2E8F0] py-4 space-y-2">
            <a
              href="/#programmes"
              onClick={() => setMobileOpen(false)}
              className="block py-2 text-sm font-medium text-[#0F172A]"
            >
              Programmes
            </a>
            <a
              href="/#methodology"
              onClick={() => setMobileOpen(false)}
              className="block py-2 text-sm font-medium text-[#0F172A]"
            >
              Methodology
            </a>
            <a
              href="/#admissions"
              onClick={() => setMobileOpen(false)}
              className="block py-2 text-sm font-medium text-[#0F172A]"
            >
              Admissions &amp; Fees
            </a>
            <Link
              to="/verify"
              onClick={() => setMobileOpen(false)}
              className="block py-2 text-sm font-medium text-[#0F172A]"
            >
              Verify Credential
            </Link>

            <div className="pt-3 border-t border-[#E2E8F0] flex flex-col gap-2">
              {!user ? (
                <>
                  <Link
                    to="/login"
                    onClick={() => setMobileOpen(false)}
                    className="w-full text-center border border-[#CBD5E1] px-4 py-2.5 text-xs font-semibold text-[#0A0D12]"
                  >
                    Candidate Login
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setMobileOpen(false)}
                    className="w-full text-center bg-[#0A0D12] px-4 py-2.5 text-xs font-semibold text-white"
                  >
                    Apply for Cohort 01
                  </Link>
                </>
              ) : (
                <>
                  <Link
                    to={
                      user.role === 'ADMIN'
                        ? '/admin'
                        : user.enrollmentStatus === 'PENDING_PAYMENT'
                          ? '/checkout'
                          : '/dashboard'
                    }
                    onClick={() => setMobileOpen(false)}
                    className="w-full text-center bg-[#0A0D12] px-4 py-2.5 text-xs font-semibold text-white"
                  >
                    {user.role === 'ADMIN' ? 'Admin Console' : 'Candidate Portal'}
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full text-center border border-[#CBD5E1] px-4 py-2.5 text-xs font-medium text-[#0A0D12]"
                  >
                    Sign Out
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </nav>
    </header>
  );
};
