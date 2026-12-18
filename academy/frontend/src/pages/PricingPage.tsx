import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, Tag } from 'lucide-react';
import { RevealSection } from '../components/RevealSection';
import { SeoHead } from '../components/SeoHead';

export const PricingPage: React.FC = () => {
  return (
    <div className="bg-white text-[#0a192f]">
      <SeoHead
        title="Pricing & Tuition | ExtremeSolutions Academy"
        description="Transparent NGN 150,000 all-inclusive cohort tuition across all ExtremeSolutions Academy programmes, with instant scholarship and discount coupon support."
        path="/pricing"
      />
      <section className="relative overflow-hidden bg-white pt-14 pb-16 border-b border-slate-100">
        <div className="framer-grid-bg absolute inset-0 pointer-events-none" aria-hidden="true" />
        <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 text-center">
          <span className="inline-block rounded-full bg-[#00994d]/10 px-3.5 py-1 text-xs font-bold text-[#00994d]">
            Pricing &amp; Tuition
          </span>
          <h1 className="animate-fade-up mt-4 text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-[#0a192f]">
            Simple, Transparent Cohort Tuition
          </h1>
          <p className="animate-fade-up-1 mx-auto mt-5 max-w-2xl text-base sm:text-lg text-slate-600 leading-relaxed">
            One all-inclusive fee covers instruction, mentor reviews, assessments, and official certification across any programme.
          </p>
        </div>
      </section>

      <section className="py-20 bg-white">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 space-y-10">
          <RevealSection>
            <div className="rounded-3xl border border-slate-200 bg-white p-8 sm:p-12 shadow-[0_20px_60px_rgba(10,25,47,0.06)] grid lg:grid-cols-[1.15fr_0.85fr] gap-10 items-center">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-[#00994d]">
                  All-Inclusive Cohort Access
                </div>
                <h2 className="mt-2 text-2xl sm:text-3xl font-extrabold text-[#0a192f]">
                  Full Cohort Enrolment
                </h2>
                <p className="mt-3 text-sm sm:text-base text-slate-600 leading-relaxed">
                  Applies uniformly to every programme in ExtremeSolutions Academy with zero hidden fees.
                </p>

                <ul className="mt-6 space-y-3 text-sm text-slate-700">
                  {[
                    'Full cohort curriculum and structured weekly modules',
                    'Direct practitioner reviews on every weekly submission',
                    'Proctored timed assessments inside your student dashboard',
                    'Official ExtremeSolutions Certificate of Proficiency upon graduation',
                    'Card, Bank Transfer, USSD, and scholarship coupon support',
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <Check className="w-4 h-4 text-[#00994d] flex-shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-[#f8fafc] p-8 text-center">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Cohort Tuition
                </div>
                <div className="mt-2 text-5xl font-extrabold text-[#0a192f]">₦150,000</div>
                <div className="mt-2 text-xs text-slate-500">One-time settlement per programme</div>

                <Link
                  to="/register"
                  className="mt-7 w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#0a192f] px-6 py-3.5 text-sm font-bold text-white hover:bg-[#00994d] transition-colors"
                >
                  Enrol Now
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <p className="mt-3 text-[11px] text-slate-500">
                  Secured checkout via Monnify by Moniepoint
                </p>
              </div>
            </div>
          </RevealSection>

          <RevealSection delayMs={100}>
            <div className="rounded-3xl border border-slate-200 bg-[#f8fafc] p-7 sm:p-9 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
              <div className="flex items-start gap-4">
                <div className="w-11 h-11 rounded-2xl bg-[#00994d]/10 text-[#00994d] flex items-center justify-center flex-shrink-0">
                  <Tag className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-[#0a192f]">
                    Scholarships &amp; Discount Coupons
                  </h3>
                  <p className="mt-1 text-sm text-slate-600 max-w-xl">
                    If you have been issued an ExtremeSolutions scholarship or discount coupon, create your account and apply the code on the checkout screen for instant fee reduction or full activation.
                  </p>
                </div>
              </div>
              <Link
                to="/register"
                className="rounded-full bg-white border border-slate-300 px-6 py-3 text-xs font-bold text-[#0a192f] hover:border-[#0a192f] transition-colors whitespace-nowrap text-center"
              >
                Redeem Coupon
              </Link>
            </div>
          </RevealSection>
        </div>
      </section>
    </div>
  );
};
