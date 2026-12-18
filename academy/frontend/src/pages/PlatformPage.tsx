import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  ClipboardCheck,
  LayoutDashboard,
  Lock,
  MessageSquare,
  Users,
} from 'lucide-react';
import { RevealSection } from '../components/RevealSection';
import { SeoHead } from '../components/SeoHead';

const CAPABILITIES = [
  {
    icon: LayoutDashboard,
    title: 'Unified Student Workspace',
    desc: 'Track curriculum progress, upcoming schedules, official cohort notices, and mentor feedback from a single fast interface.',
  },
  {
    icon: ClipboardCheck,
    title: 'Structured Weekly Submissions',
    desc: 'Submit GitHub repositories, live builds, or technical documents with inline review statuses and revision workflows.',
  },
  {
    icon: Lock,
    title: 'Proctored Timed Assessments',
    desc: 'Server-timed examinations with automatic response saving so network drops never interrupt evaluation.',
  },
  {
    icon: Users,
    title: 'Practitioner-Led Reviews',
    desc: 'Work is inspected directly by engineers and product operators building live commercial software.',
  },
  {
    icon: MessageSquare,
    title: 'Direct Admissions & Mentor Support',
    desc: 'Timely email and WhatsApp check-ins ensure no committed student is left behind during the cohort.',
  },
  {
    icon: Award,
    title: 'Official Certification',
    desc: 'Graduates who complete required work and assessments earn an official ExtremeSolutions Certificate of Proficiency.',
  },
];

export const PlatformPage: React.FC = () => {
  const handleCardMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--card-x', `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty('--card-y', `${e.clientY - rect.top}px`);
  };

  return (
    <div className="bg-white text-[#0a192f]">
      <SeoHead
        title="The Platform | ExtremeSolutions Academy"
        description="Built around how real technical teams work: structured weekly deliverables, daily tutor check-ins, direct written reviews, and focused assessments in one fast workspace."
        path="/platform"
      />
      <section className="relative overflow-hidden bg-white pt-14 pb-16 border-b border-slate-100">
        <div className="framer-grid-bg absolute inset-0 pointer-events-none" aria-hidden="true" />
        <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 text-center">
          <span className="inline-block rounded-full bg-[#00994d]/10 px-3.5 py-1 text-xs font-bold text-[#00994d]">
            The Platform
          </span>
          <h1 className="animate-fade-up mt-4 text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-[#0a192f]">
            Purpose-Built for Serious Learners
          </h1>
          <p className="animate-fade-up-1 mx-auto mt-5 max-w-2xl text-base sm:text-lg text-slate-600 leading-relaxed">
            Built around how real technical teams work: structured weekly deliverables, daily tutor check-ins, direct written reviews, and focused assessments in one fast workspace.
          </p>
        </div>
      </section>

      <section className="py-20 bg-white">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {CAPABILITIES.map((cap, idx) => {
              const Icon = cap.icon;
              return (
                <RevealSection key={cap.title} delayMs={idx * 70}>
                  <div
                    onMouseMove={handleCardMouseMove}
                    className="spotlight-card rounded-3xl border border-slate-200/80 bg-[#f8fafc] p-7 h-full transition-all duration-300 hover:bg-white hover:shadow-lg hover:-translate-y-1.5"
                  >
                    <div className="w-11 h-11 rounded-2xl bg-[#00994d]/10 text-[#00994d] flex items-center justify-center mb-5">
                      <Icon className="w-5 h-5" />
                    </div>
                    <h2 className="text-lg font-bold text-[#0a192f]">{cap.title}</h2>
                    <p className="mt-2.5 text-sm text-slate-600 leading-relaxed">{cap.desc}</p>
                  </div>
                </RevealSection>
              );
            })}
          </div>

          <RevealSection delayMs={140} className="mt-16 text-center">
            <Link
              to="/register"
              className="inline-flex items-center gap-2 rounded-full bg-[#0a192f] px-8 py-3.5 text-sm font-semibold text-white hover:bg-[#00994d] transition-colors"
            >
              Create Your Student Account
              <ArrowRight className="w-4 h-4" />
            </Link>
          </RevealSection>
        </div>
      </section>
    </div>
  );
};
