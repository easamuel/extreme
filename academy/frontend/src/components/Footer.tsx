import React from 'react';
import { Link } from 'react-router-dom';

export const Footer: React.FC = () => {
  return (
    <footer className="no-print bg-[#0A0D12] text-[#CBD5E1] border-t border-[#1E293B]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-8 border-b border-[#1E293B]">
          <div>
            <div className="font-meta text-xs font-semibold text-white">
              EXTREMESOLUTIONS LIMITED — Systems, Software &amp; Technical Education
            </div>
            <p className="mt-2 text-xs text-[#94A3B8]">
              Admissions Desk: academy@extremesolutions.com.ng &nbsp;|&nbsp; WhatsApp: 09052585622
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[#94A3B8]">
            <a
              href="https://extremesolutions.com.ng"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-white transition-colors"
            >
              Parent Website (extremesolutions.com.ng)
            </a>
            <Link to="/verify" className="hover:text-white transition-colors">
              Verify Certificate
            </Link>
            <a href="/#admissions" className="hover:text-white transition-colors">
              Admissions Policy
            </a>
            <a href="/#admissions" className="hover:text-white transition-colors">
              Privacy &amp; NDPA Notice
            </a>
            <Link to="/login" className="hover:text-white transition-colors">
              Candidate Portal
            </Link>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] text-[#64748B]">
          <p>&copy; {new Date().getFullYear()} ExtremeSolutions Limited. All rights reserved.</p>
          <p className="font-meta text-[10px]">academy.extremesolutions.com.ng</p>
        </div>
      </div>
    </footer>
  );
};
