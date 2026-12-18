import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { RevealSection } from '../components/RevealSection';
import { SeoHead } from '../components/SeoHead';

const STEPS = [
  {
    step: 'Step 01',
    title: 'Select Your Programme & Enrol',
    body: 'Choose your discipline and create your ExtremeSolutions Academy student profile in minutes.',
  },
  {
    step: 'Step 02',
    title: 'Complete Tuition or Apply a Scholarship Code',
    body: 'Settle tuition via Card, Bank Transfer, or USSD, or apply an official scholarship coupon code directly at checkout to unlock your workspace immediately.',
  },
  {
    step: 'Step 03',
    title: 'Build Weekly & Receive Direct Reviews',
    body: 'Work through structured modules, submit practical weekly deliverables, and iterate on written feedback from active practitioners.',
  },
  {
    step: 'Step 04',
    title: 'Pass Proctored Checkpoints & Graduate',
    body: 'Demonstrate genuine individual mastery in timed assessments to complete your cohort and earn your official ExtremeSolutions Certificate of Proficiency.',
  },
];

export const HowItWorksPage: React.FC = () => {
  return (
    <div className="bg-white text-[#0a192f]">
      <SeoHead
        title="How It Works | ExtremeSolutions Academy"
        description="Discover how ExtremeSolutions Academy cohorts run from enrolment and daily tutor check-ins to weekly graded builds and graduation."
        path="/how-it-works"
      />
      <section className="relative overflow-hidden bg-white pt-14 pb-16 border-b border-slate-100">
        <div className="framer-grid-bg absolute inset-0 pointer-events-none" aria-hidden="true" />
        <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 text-center">
          <span className="inline-block rounded-full bg-[#00994d]/10 px-3.5 py-1 text-xs font-bold text-[#00994d]">
            How It Works
          </span>
          <h1 className="animate-fade-up mt-4 text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-[#0a192f]">
            A Clear Path From Enrolment to Mastery
          </h1>
          <p className="animate-fade-up-1 mx-auto mt-5 max-w-2xl text-base sm:text-lg text-slate-600 leading-relaxed">
            Every cohort follows a disciplined rhythm designed for steady progress alongside work or university commitments.
          </p>
        </div>
      </section>

      <section className="py-20 bg-white">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 space-y-6">
          {STEPS.map((item, idx) => (
            <RevealSection key={item.step} delayMs={idx * 90}>
              <div className="rounded-3xl border border-slate-200/80 bg-[#f8fafc] p-7 sm:p-9 transition-all duration-300 hover:bg-white hover:shadow-lg">
                <span className="inline-block rounded-full bg-[#0a192f] px-3.5 py-1 text-[11px] font-bold text-[#00ff88]">
                  {item.step}
                </span>
                <h2 className="mt-4 text-xl sm:text-2xl font-bold text-[#0a192f]">{item.title}</h2>
                <p className="mt-2.5 text-sm sm:text-base text-slate-600 leading-relaxed">
                  {item.body}
                </p>
              </div>
            </RevealSection>
          ))}

          <RevealSection delayMs={150} className="pt-8 flex flex-wrap items-center justify-center gap-4">
            <Link
              to="/register"
              className="inline-flex items-center gap-2 rounded-full bg-[#0a192f] px-8 py-3.5 text-sm font-semibold text-white hover:bg-[#00994d] transition-colors"
            >
              Start Your Application
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/pricing"
              className="rounded-full border border-slate-300 px-7 py-3.5 text-sm font-semibold text-[#0a192f] hover:border-[#0a192f] transition-colors"
            >
              View Pricing
            </Link>
          </RevealSection>
        </div>
      </section>
    </div>
  );
};
