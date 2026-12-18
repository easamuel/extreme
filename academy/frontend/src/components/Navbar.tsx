import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Menu, X, LogOut, LayoutDashboard, ShieldCheck } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { useAuth } from '../context/AuthContext';

const NAV_LINKS = [
  { to: '/programmes', label: 'Programmes' },
  { to: '/platform', label: 'Platform' },
  { to: '/how-it-works', label: 'How It Works' },
  { to: '/pricing', label: 'Pricing' },
];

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
    <header className="no-print fixed top-0 left-0 right-0 z-50 w-full px-4 sm:px-6 pt-3 pb-2 bg-gradient-to-b from-white via-white/90 to-transparent">
      <nav
        className="mx-auto max-w-6xl rounded-2xl sm:rounded-full bg-white/90 backdrop-blur-xl border border-slate-200/80 shadow-[0_8px_30px_rgba(10,25,47,0.06)] px-4 sm:px-6"
        aria-label="Primary Navigation"
      >
        <div className="flex h-14 sm:h-16 items-center justify-between gap-4">
          <Link to="/" className="flex items-center hover:opacity-90 transition-opacity">
            <BrandLogo theme="light" />
          </Link>

          <div className="hidden lg:flex items-center gap-7">
            {NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `text-[13px] font-medium transition-colors ${
                    isActive
                      ? 'text-[#00994d] font-semibold'
                      : 'text-slate-600 hover:text-[#0a192f]'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </div>

          <div className="hidden md:flex items-center gap-2.5">
            {!user ? (
              <>
                <Link
                  to="/login"
                  className="rounded-full px-4 py-2 text-xs font-semibold text-[#0a192f] hover:bg-slate-100 transition-colors"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  className="rounded-full bg-[#0a192f] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#00994d] transition-colors shadow-sm"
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
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#0a192f] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1e3a5f] transition-colors"
                >
                  {user.role === 'ADMIN' ? (
                    <ShieldCheck className="w-3.5 h-3.5 text-[#00ff88]" />
                  ) : (
                    <LayoutDashboard className="w-3.5 h-3.5 text-[#00ff88]" />
                  )}
                  {user.role === 'ADMIN'
                    ? 'Admin Dashboard'
                    : user.enrollmentStatus === 'PENDING_PAYMENT'
                      ? 'Complete Tuition'
                      : 'My Portal'}
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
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
            className="md:hidden inline-flex items-center justify-center rounded-xl border border-slate-200 p-2 text-[#0a192f]"
            aria-label="Toggle Menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {mobileOpen && (
          <div className="md:hidden border-t border-slate-100 py-4 space-y-2">
            {NAV_LINKS.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className="block py-2 text-sm font-medium text-slate-700 hover:text-[#00994d]"
              >
                {item.label}
              </Link>
            ))}

            <div className="pt-3 border-t border-slate-100 flex flex-col gap-2">
              {!user ? (
                <>
                  <Link
                    to="/login"
                    onClick={() => setMobileOpen(false)}
                    className="w-full text-center rounded-full border border-slate-200 px-4 py-2.5 text-xs font-semibold text-[#0a192f]"
                  >
                    Login
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setMobileOpen(false)}
                    className="w-full text-center rounded-full bg-[#0a192f] px-4 py-2.5 text-xs font-semibold text-white"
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
                    className="w-full text-center rounded-full bg-[#0a192f] px-4 py-2.5 text-xs font-semibold text-white"
                  >
                    {user.role === 'ADMIN' ? 'Admin Dashboard' : 'My Dashboard'}
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full text-center rounded-full border border-slate-200 px-4 py-2.5 text-xs font-medium text-slate-700"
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
