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
    <header className="no-print sticky top-0 z-40 w-full bg-[#0a192f]/95 backdrop-blur-md border-b border-white/10">
      <nav className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8" aria-label="Primary Navigation">
        <div className="flex h-16 sm:h-[74px] items-center justify-between gap-4">
          <Link to="/" className="flex items-center hover:opacity-90 transition-opacity">
            <BrandLogo theme="dark" />
          </Link>

          <div className="hidden lg:flex items-center gap-7">
            <a
              href="/#courses"
              className="text-[13px] font-medium text-white/80 hover:text-[#00ff88] transition-colors"
            >
              Courses
            </a>
            <a
              href="/#why-us"
              className="text-[13px] font-medium text-white/80 hover:text-[#00ff88] transition-colors"
            >
              Why Choose Us
            </a>
            <a
              href="/#how-it-works"
              className="text-[13px] font-medium text-white/80 hover:text-[#00ff88] transition-colors"
            >
              How It Works
            </a>
            <a
              href="/#faq"
              className="text-[13px] font-medium text-white/80 hover:text-[#00ff88] transition-colors"
            >
              FAQ
            </a>
            <Link
              to="/verify"
              className="text-[13px] font-medium text-white/80 hover:text-[#00ff88] transition-colors"
            >
              Verify Certificate
            </Link>
          </div>

          <div className="hidden md:flex items-center gap-3">
            {!user ? (
              <>
                <Link
                  to="/login"
                  className="rounded-full border border-white/20 px-4 py-2 text-xs font-semibold text-white hover:bg-white/10 transition-colors"
                >
                  Student Login
                </Link>
                <Link
                  to="/register"
                  className="rounded-full bg-[#00ff88] px-5 py-2.5 text-xs font-bold text-[#0a192f] hover:bg-[#00cc6a] transition-colors"
                >
                  Enrol Now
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
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#00ff88] px-4 py-2 text-xs font-bold text-[#0a192f] hover:bg-[#00cc6a] transition-colors"
                >
                  {user.role === 'ADMIN' ? (
                    <ShieldCheck className="w-3.5 h-3.5" />
                  ) : (
                    <LayoutDashboard className="w-3.5 h-3.5" />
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
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/20 px-3.5 py-2 text-xs font-medium text-white/85 hover:bg-white/10 transition-colors cursor-pointer"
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
            className="md:hidden inline-flex items-center justify-center rounded-lg border border-white/15 p-2 text-white hover:bg-white/10"
            aria-label="Toggle Menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {mobileOpen && (
          <div className="md:hidden border-t border-white/10 py-4 space-y-2">
            <a
              href="/#courses"
              onClick={() => setMobileOpen(false)}
              className="block py-2 text-sm text-white/85 hover:text-[#00ff88]"
            >
              Courses
            </a>
            <a
              href="/#why-us"
              onClick={() => setMobileOpen(false)}
              className="block py-2 text-sm text-white/85 hover:text-[#00ff88]"
            >
              Why Choose Us
            </a>
            <a
              href="/#how-it-works"
              onClick={() => setMobileOpen(false)}
              className="block py-2 text-sm text-white/85 hover:text-[#00ff88]"
            >
              How It Works
            </a>
            <a
              href="/#faq"
              onClick={() => setMobileOpen(false)}
              className="block py-2 text-sm text-white/85 hover:text-[#00ff88]"
            >
              FAQ
            </a>
            <Link
              to="/verify"
              onClick={() => setMobileOpen(false)}
              className="block py-2 text-sm text-white/85 hover:text-[#00ff88]"
            >
              Verify Certificate
            </Link>

            <div className="pt-3 border-t border-white/10 flex flex-col gap-2">
              {!user ? (
                <>
                  <Link
                    to="/login"
                    onClick={() => setMobileOpen(false)}
                    className="w-full text-center rounded-full border border-white/20 px-4 py-2.5 text-xs font-semibold text-white"
                  >
                    Student Login
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setMobileOpen(false)}
                    className="w-full text-center rounded-full bg-[#00ff88] px-4 py-2.5 text-xs font-bold text-[#0a192f]"
                  >
                    Enrol Now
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
                    className="w-full text-center rounded-full bg-[#00ff88] px-4 py-2.5 text-xs font-bold text-[#0a192f]"
                  >
                    {user.role === 'ADMIN' ? 'Admin Console' : 'My Portal'}
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full text-center rounded-full border border-white/20 px-4 py-2.5 text-xs font-medium text-white"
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
