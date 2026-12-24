import React from 'react';
import { Link } from 'react-router-dom';
import { BrandLogo } from './BrandLogo';

export const Footer: React.FC = () => {
  return (
    <footer className="no-print bg-[#0a192f] text-slate-300 border-t border-white/10">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid gap-10 pb-10 md:grid-cols-[1.4fr_1fr_1fr]">
          <div className="max-w-md">
            <BrandLogo theme="dark" />
            <p className="mt-4 text-xs sm:text-sm leading-relaxed text-white/70">
              ExtremeSolutions Academy delivers structured, practitioner-led training in software engineering, applied AI, no-code systems, and product management.
            </p>
            <div className="mt-5 flex flex-wrap gap-2.5 text-xs">
              <a
                href="mailto:academy@extremesolutions.com.ng"
                className="rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-white/85 hover:border-[#00ff88]/50 hover:text-[#00ff88] transition-colors break-all sm:break-normal"
              >
                academy@extremesolutions.com.ng
              </a>
              <a
                href="https://wa.me/2349052585622"
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-full border border-[#00ff88]/30 bg-[#00ff88]/10 px-3.5 py-1.5 text-[#00ff88] hover:bg-[#00ff88]/20 transition-colors whitespace-nowrap"
              >
                WhatsApp: 09052585622
              </a>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2.5 text-xs">
              <a
                href="https://x.com/extreme_ng"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="ExtremeSolutions on X"
                className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-white/80 hover:border-[#00ff88]/50 hover:text-[#00ff88] transition-colors whitespace-nowrap"
              >
                <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                </svg>
                <span>@extreme_ng</span>
              </a>
              <a
                href="https://web.facebook.com/extremesolutionsng/"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="ExtremeSolutions on Facebook"
                className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-white/80 hover:border-[#00ff88]/50 hover:text-[#00ff88] transition-colors whitespace-nowrap"
              >
                <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M22 12.06C22 6.5 17.52 2 12 2S2 6.5 2 12.06c0 5.02 3.66 9.18 8.44 9.94v-7.03H7.9v-2.91h2.54V9.85c0-2.52 1.49-3.91 3.78-3.91 1.09 0 2.24.2 2.24.2v2.47h-1.26c-1.24 0-1.63.78-1.63 1.57v1.88h2.77l-.44 2.91h-2.33V22c4.78-.76 8.43-4.92 8.43-9.94z" />
                </svg>
                <span>Facebook</span>
              </a>
              <a
                href="https://www.linkedin.com/company/extremesolutions-ng"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="ExtremeSolutions on LinkedIn"
                className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-white/80 hover:border-[#00ff88]/50 hover:text-[#00ff88] transition-colors whitespace-nowrap"
              >
                <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
                </svg>
                <span>LinkedIn</span>
              </a>
            </div>
          </div>

          <div className="text-xs">
            <p className="font-bold uppercase tracking-wider text-[#00ff88]">Navigation</p>
            <ul className="mt-4 space-y-2.5 text-white/70">
              <li>
                <Link to="/programmes" className="hover:text-white transition-colors">
                  Programmes
                </Link>
              </li>
              <li>
                <Link to="/platform" className="hover:text-white transition-colors">
                  Platform
                </Link>
              </li>
              <li>
                <Link to="/how-it-works" className="hover:text-white transition-colors">
                  How It Works
                </Link>
              </li>
              <li>
                <Link to="/pricing" className="hover:text-white transition-colors">
                  Pricing
                </Link>
              </li>
              <li>
                <Link to="/scholarship" className="hover:text-white transition-colors">
                  Scholarship
                </Link>
              </li>
              <li>
                <Link to="/about" className="hover:text-white transition-colors">
                  About Us
                </Link>
              </li>
              <li>
                <Link to="/guides" className="hover:text-white transition-colors">
                  Guides
                </Link>
              </li>
              <li>
                <Link to="/partners" className="hover:text-white transition-colors">
                  Partners
                </Link>
              </li>
            </ul>
          </div>

          <div className="text-xs">
            <p className="font-bold uppercase tracking-wider text-[#00ff88]">Student Portal</p>
            <ul className="mt-4 space-y-2.5 text-white/70">
              <li>
                <Link to="/register" className="hover:text-white transition-colors">
                  Enrol Now
                </Link>
              </li>
              <li>
                <Link to="/login" className="hover:text-white transition-colors">
                  Student Login
                </Link>
              </li>
              <li>
                <Link to="/refunds" className="hover:text-white transition-colors">
                  Refund &amp; Payment Policy
                </Link>
              </li>
              <li>
                <Link to="/terms" className="hover:text-white transition-colors">
                  Terms of Use
                </Link>
              </li>
              <li>
                <Link to="/privacy" className="hover:text-white transition-colors">
                  Privacy Policy
                </Link>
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
