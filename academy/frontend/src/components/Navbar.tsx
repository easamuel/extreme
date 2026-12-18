import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Menu, X, LogOut, LayoutDashboard, ShieldCheck } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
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
    <header className="no-print sticky top-0 z-40 w-full bg-white/95 backdrop-blur-md border-b border-slate-100 shadow-[0_2px_12px_rgba(10,25,47,0.03)]">
      <nav className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8" aria-label="Primary Navigation">
        <div className="flex h-16 sm:h-[76px] items-center justify-between gap-4">
          <Link to="/" className="flex items-center hover:opacity-90 transition-opacity">
            <BrandLogo theme="light" />
          </Link>

          <div className="hidden lg:flex items-center gap-8">
            <a
              href="/#categories"
              className="text-[13.5px] font-medium text-slate-600 hover:text-[#00994d] transition-colors"
            >
              Categories
            </a>
            <a
              href="/#courses"
              className="text-[13.5px] font-medium text-slate-600 hover:text-[#00994d] transition-colors"
            >
              Courses
            </a>
            <a
              href="/#how-it-works"
              className="text-[13.5px] font-medium text-slate-600 hover:text-[#00994d] transition-colors"
            >
              How It Works
            </a>
            <a
              href="/#faq"
              className="text-[13.5px] font-medium text-slate-600 hover:text-[#00994d] transition-colors"
            >
              FAQ
            </a>
            <Link
              to="/verify"
              className="text-[13.5px] font-medium text-slate-600 hover:text-[#00994d] transition-colors"
            >
              Verify Certificate
            </Link>
          </div>

          <div className="hidden md:flex items-center gap-3">
            {!user ? (
              <>
                <Link
                  to="/login"
                  className="rounded-xl px-4 py-2.5 text-xs sm:text-[13px] font-semibold text-[#0a192f] hover:bg-slate-100 transition-colors"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  className="rounded-xl bg-[#00994d] px-5 py-2.5 text-xs sm:text-[13px] font-semibold text-white shadow-md shadow-[#00994d]/20 hover:bg-[#007d3f] hover:-translate-y-0.5 transition-all"
                >
                  Start Learning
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
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#0a192f] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#1e3a5f] transition-colors"
                >
                  {user.role === 'ADMIN' ? (
                    <ShieldCheck className="w-3.5 h-3.5 text-[#00ff88]" />
                  ) : (
                    <LayoutDashboard className="w-3.5 h-3.5 text-[#00ff88]" />
                  )}
                  {user.role === 'ADMIN'
                    ? 'Admin Console'
                    : user.enrollmentStatus === 'PENDING_PAYMENT'
                      ? 'Complete Tuition'
                      : 'My Portal'}
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign Out
                </button>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden inline-flex items-center justify-center rounded-xl border border-slate-200 p-2 text-[#0a192f] hover:bg-slate-50"
            aria-label="Toggle Menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {mobileOpen && (
          <div className="md:hidden border-t border-slate-100 py-4 space-y-2">
            <a
              href="/#categories"
              onClick={() => setMobileOpen(false)}
              className="block py-2 text-sm font-medium text-slate-700"
            >
              Categories
            </a>
            <a
              href="/#courses"
              onClick={() => setMobileOpen(false)}
              className="block py-2 text-sm font-medium text-slate-700"
            >
              Courses
            </a>
            <a
              href="/#how-it-works"
              onClick={() => setMobileOpen(false)}
              className="block py-2 text-sm font-medium text-slate-700"
            >
              How It Works
            </a>
            <a
              href="/#faq"
              onClick={() => setMobileOpen(false)}
              className="block py-2 text-sm font-medium text-slate-700"
            >
              FAQ
            </a>
            <Link
              to="/verify"
              onClick={() => setMobileOpen(false)}
              className="block py-2 text-sm font-medium text-slate-700"
            >
              Verify Certificate
            </Link>

            <div className="pt-3 border-t border-slate-100 flex flex-col gap-2">
              {!user ? (
                <>
                  <Link
                    to="/login"
                    onClick={() => setMobileOpen(false)}
                    className="w-full text-center rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-[#0a192f]"
                  >
                    Login
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setMobileOpen(false)}
                    className="w-full text-center rounded-xl bg-[#00994d] px-4 py-2.5 text-xs font-semibold text-white"
                  >
                    Start Learning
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
                    className="w-full text-center rounded-xl bg-[#0a192f] px-4 py-2.5 text-xs font-semibold text-white"
                  >
                    {user.role === 'ADMIN' ? 'Admin Console' : 'My Portal'}
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full text-center rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-medium text-slate-700"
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
