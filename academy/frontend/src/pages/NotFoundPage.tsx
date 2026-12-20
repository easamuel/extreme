import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { PROGRAMMES_DATA } from '../data/programmes';
import { SeoHead } from '../components/SeoHead';

export const NotFoundPage: React.FC = () => {
  return (
    <div className="bg-white text-[#0a192f]">
      <SeoHead
        title="Page Not Found | ExtremeSolutions Academy"
        description="This page could not be found on ExtremeSolutions Academy. Explore our live, mentor-led programmes."
        path="/404"
        noindex
      />
      <section className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-20 sm:py-28">
        <span className="inline-block rounded-full bg-[#e4f6ed] px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-[#007a3d]">
          404 · Page Not Found
        </span>
        <h1 className="mt-5 text-3xl sm:text-5xl font-extrabold tracking-tight text-[#0a192f]">
          We could not find that page.
        </h1>
        <p className="mt-4 max-w-xl text-base text-slate-600 leading-relaxed">
          The link you followed may have moved or been mistyped. You can head back to the homepage
          or go straight to our active programmes below.
        </p>

        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            to="/programmes"
            className="inline-flex items-center gap-2 rounded-xl bg-[#00994d] px-6 py-3 text-sm font-bold text-white hover:bg-[#007a3d] transition-colors"
          >
            Explore Programmes
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-bold text-[#0a192f] hover:border-[#0a192f] transition-colors"
          >
            Back to Homepage
          </Link>
          <Link
            to="/pricing"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-bold text-[#0a192f] hover:border-[#0a192f] transition-colors"
          >
            View Tuition &amp; Pricing
          </Link>
        </div>

        <div className="mt-14 pt-10 border-t border-slate-200">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
            Active Programmes
          </h2>
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {PROGRAMMES_DATA.map((prog) => (
              <Link
                key={prog.id}
                to={`/programmes/${prog.slug}`}
                className="rounded-xl border border-slate-200 bg-[#f8fafc] px-4 py-3 text-sm font-semibold text-[#0a192f] hover:border-[#00994d] hover:text-[#00994d] transition-colors"
              >
                {prog.title}
              </Link>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
