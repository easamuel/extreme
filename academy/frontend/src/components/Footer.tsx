import React from 'react';
import { Link } from 'react-router-dom';
import { BrandLogo } from './BrandLogo';

export const Footer: React.FC = () => {
  return (
    <footer className="no-print bg-[#0a192f] text-slate-300 border-t border-white/10">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid gap-10 pb-10 md:grid-cols-[1.4fr_1fr_1fr]">
          <div className="max-w-md">
            <BrandLogo theme="dark" />
            <p className="mt-4 text-xs sm:text-sm leading-relaxed text-white/70">
              ExtremeSolutions Academy delivers live, practical cohort training in software engineering, applied AI, no-code systems, and product management.
            </p>
            <div className="mt-5 flex flex-wrap gap-2.5 text-xs">
              <a
                href="mailto:academy@extremesolutions.com.ng"
                className="rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-white/85 hover:border-[#00ff88]/50 hover:text-[#00ff88] transition-colors"
              >
                academy@extremesolutions.com.ng
              </a>
              <a
                href="https://wa.me/2349052585622"
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-full border border-[#00ff88]/30 bg-[#00ff88]/10 px-3.5 py-1.5 text-[#00ff88] hover:bg-[#00ff88]/20 transition-colors"
              >
                WhatsApp: 09052585622
              </a>
            </div>
          </div>

          <div className="text-xs">
            <h4 className="font-bold uppercase tracking-wider text-[#00ff88]">Programmes</h4>
            <ul className="mt-4 space-y-2.5 text-white/70">
              <li>
                <Link to="/register?track=AI_SOFTWARE_DEVELOPMENT" className="hover:text-white transition-colors">
                  AI Software Development
                </Link>
              </li>
              <li>
                <Link to="/register?track=PRODUCT_MANAGEMENT" className="hover:text-white transition-colors">
                  Product Management
                </Link>
              </li>
              <li>
                <Link to="/register?track=NO_CODE_WEB_DEVELOPMENT" className="hover:text-white transition-colors">
                  No-Code Web Development
                </Link>
              </li>
              <li>
                <Link to="/register?track=FRONTEND_WEB_DEVELOPMENT" className="hover:text-white transition-colors">
                  Frontend Web Development
                </Link>
              </li>
              <li>
                <Link to="/register?track=BACKEND_WEB_DEVELOPMENT" className="hover:text-white transition-colors">
                  Backend Web Development
                </Link>
              </li>
            </ul>
          </div>

          <div className="text-xs">
            <h4 className="font-bold uppercase tracking-wider text-[#00ff88]">Academy Portal</h4>
            <ul className="mt-4 space-y-2.5 text-white/70">
              <li>
                <Link to="/register" className="hover:text-white transition-colors">
                  Enrol in Cohort
                </Link>
              </li>
              <li>
                <Link to="/login" className="hover:text-white transition-colors">
                  Student Login
                </Link>
              </li>
              <li>
                <Link to="/verify" className="hover:text-white transition-colors">
                  Verify Certificate
                </Link>
              </li>
              <li>
                <a href="/#faq" className="hover:text-white transition-colors">
                  Admissions FAQ
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-white/10 pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-white/55">
          <p>&copy; {new Date().getFullYear()} ExtremeSolutions Limited. All rights reserved.</p>
          <p>academy.extremesolutions.com.ng</p>
        </div>
      </div>
    </footer>
  );
};
