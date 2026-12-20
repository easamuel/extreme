import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  ChevronDown,
  ClipboardCheck,
  Lock,
  Tag,
  Users,
} from 'lucide-react';
import { PROGRAMMES_DATA } from '../data/programmes';
import { RevealSection } from '../components/RevealSection';
import { SeoHead } from '../components/SeoHead';

const MARQUEE_ITEMS = [
  'Practitioner-Led Mentorship',
  'Structured Weekly Deliverables',
  'Direct Code & Product Reviews',
  'Proctored Skill Assessments',
  'Scholarship Coupon Support',
  'Real Production Standards',
  'Dedicated Student Workspace',
];

const PLATFORM_PILLARS = [
  {
    icon: ClipboardCheck,
    title: 'Graded Deliverables',
    desc: 'Submit repositories, live builds, or product specifications every week for direct faculty review and written feedback.',
  },
  {
    icon: Lock,
    title: 'Proctored Assessments',
    desc: 'Timed examinations conducted in a focused, server-verified assessment room to confirm genuine individual competence.',
  },
  {
    icon: Users,
    title: 'Direct Practitioner Mentorship',
    desc: 'Learn directly from engineers and product leaders actively building and operating commercial software.',
  },
  {
    icon: Tag,
    title: 'Flexible Tuition & Scholarships',
    desc: 'Transparent cohort tuition with instant scholarship and discount coupon support built directly into checkout.',
  },
];

const FAQS = [
  {
    q: 'How are students supported throughout the cohort?',
    a: 'Students are checked daily by their tutors to track progress, clear blockers quickly, and maintain consistent momentum alongside weekly code and product reviews.',
  },
  {
    q: 'Do I need prior coding experience before enrolling?',
    a: 'Product Management and No-Code Web Development require no prior coding background. Our engineering and AI tracks begin with clear foundations supported by daily tutor check-ins.',
  },
  {
    q: 'Where can I view tuition and scholarship options?',
    a: 'Full tuition details and scholarship coupon instructions are available on our Pricing page. You can apply a valid coupon code directly at checkout.',
  },
  {
    q: 'How is student progress evaluated?',
    a: 'Every module combines daily tutor check-ins, practical weekly submissions reviewed by mentors, and timed technical assessments inside your student workspace.',
  },
];

type PreviewTab = 'workspace' | 'reviews' | 'assessment';

export const LandingPage: React.FC = () => {
  const [heroCursor, setHeroCursor] = useState({ x: 50, y: 35, rx: 0, ry: 0 });
  const [previewTab, setPreviewTab] = useState<PreviewTab>('workspace');
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const handleHeroMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * 100;
    const py = ((e.clientY - rect.top) / rect.height) * 100;
    const ry = ((px - 50) / 50) * 5;
    const rx = ((50 - py) / 50) * 4;
    setHeroCursor({ x: px, y: py, rx, ry });
  };

  const handleHeroMouseLeave = () => {
    setHeroCursor({ x: 50, y: 35, rx: 0, ry: 0 });
  };

  const handleCardMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--card-x', `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty('--card-y', `${e.clientY - rect.top}px`);
  };

  return (
    <div className="bg-white text-[#0a192f]">
      <SeoHead
        title="Learn Tech Skills in Nigeria | ExtremeSolutions Academy"
        ogTitle="ExtremeSolutions Academy | Your 1-on-1 Tech Mentorship"
        description="Learn to build real things, not just watch tutorials. Live classes and 1-on-1 mentorship in AI, Frontend, Backend, No-Code and Product. Enrol now."
        ogDescription="Stuck watching tutorials without understanding? Your 1-on-1 live tech mentorship is here. Learn and become a solution."
        path="/"
        jsonLd={[
          {
            '@context': 'https://schema.org',
            '@type': 'EducationalOrganization',
            name: 'ExtremeSolutions Academy',
            url: 'https://academy.extremesolutions.com.ng',
            logo: 'https://academy.extremesolutions.com.ng/images/es-mark.png',
            email: 'academy@extremesolutions.com.ng',
            telephone: '+2349052585622',
            sameAs: ['https://extremesolutions.com.ng', 'https://github.com/easamuel'],
          },
          {
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: FAQS.map((item) => ({
              '@type': 'Question',
              name: item.q,
              acceptedAnswer: {
                '@type': 'Answer',
                text: item.a,
              },
            })),
          },
        ]}
      />
      {/* 1. HERO WITH ON-SCREEN MOUSE MOVEMENT ANIMATION */}
      <section
        onMouseMove={handleHeroMouseMove}
        onMouseLeave={handleHeroMouseLeave}
        className="relative overflow-hidden bg-white pt-10 pb-20 md:pt-16 md:pb-28"
      >
        <div className="framer-grid-bg absolute inset-0 pointer-events-none" aria-hidden="true" />
        <div
          className="absolute inset-0 pointer-events-none transition-opacity duration-500"
          style={{
            background: `radial-gradient(640px circle at ${heroCursor.x}% ${heroCursor.y}%, rgba(0, 153, 77, 0.09), transparent 60%)`,
          }}
          aria-hidden="true"
        />

        <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 text-center">
          <h1 className="animate-fade-up mx-auto max-w-4xl text-4xl sm:text-6xl lg:text-[66px] font-extrabold tracking-[-0.035em] leading-[1.05] text-[#0a192f]">
            Build Real Technical Mastery With{' '}
            <span className="text-[#00994d]">ExtremeSolutions</span> Academy
          </h1>

          <p className="animate-fade-up-1 mx-auto mt-6 max-w-2xl text-base sm:text-lg leading-relaxed text-slate-600">
            A structured, practitioner-led academy designed to take ambitious learners from fundamentals to production competence across modern software and product disciplines.
          </p>

          {/* Mouse-Reactive Feature Pills */}
          <div
            className="animate-fade-up-2 mt-7 flex flex-wrap items-center justify-center gap-2.5 transition-transform duration-200 ease-out"
            style={{
              transform: `translate3d(${heroCursor.ry * 1.4}px, ${-heroCursor.rx * 1.2}px, 0)`,
            }}
          >
            {[
              'Practitioner-Led Instruction',
              'Weekly Mentor Reviews',
              'Proctored Checkpoints',
              'Structured Curriculum',
            ].map((pill) => (
              <span
                key={pill}
                className="inline-flex items-center gap-1.5 rounded-full bg-white border border-slate-200 px-3.5 py-1.5 text-xs font-semibold text-[#0a192f] shadow-xs"
              >
                <Check className="w-3.5 h-3.5 text-[#00994d]" />
                {pill}
              </span>
            ))}
          </div>

          <div className="animate-fade-up-2 mt-9 flex flex-wrap items-center justify-center gap-3.5">
            <Link
              to="/programmes"
              className="rounded-full border border-slate-300 bg-white px-7 py-3.5 text-sm font-semibold text-[#0a192f] hover:border-[#0a192f] hover:-translate-y-0.5 transition-all"
            >
              Explore Programmes
            </Link>
            <Link
              to="/register"
              className="inline-flex items-center gap-2 rounded-full bg-[#0a192f] px-8 py-3.5 text-sm font-semibold text-white shadow-lg shadow-[#0a192f]/15 hover:bg-[#00994d] hover:-translate-y-0.5 transition-all"
            >
              Enrol Now
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {/* Interactive 3D Mouse-Tilt Academy Workspace Showcase */}
          <div className="animate-fade-up-3 mt-14 mx-auto max-w-5xl" style={{ perspective: '1200px' }}>
            <div
              className="rounded-3xl border border-slate-200/90 bg-white shadow-[0_30px_80px_rgba(10,25,47,0.10)] overflow-hidden transition-transform duration-200 ease-out"
              style={{
                transform: `rotateX(${heroCursor.rx * 0.55}deg) rotateY(${heroCursor.ry * 0.55}deg)`,
              }}
            >
              <div className="px-5 py-3.5 bg-[#f8fafc] border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-slate-300" />
                  <span className="w-2.5 h-2.5 rounded-full bg-slate-300" />
                  <span className="w-2.5 h-2.5 rounded-full bg-slate-300" />
                  <span className="ml-2 font-mono text-[11px] text-slate-500">
                    academy.extremesolutions.com.ng
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { key: 'workspace', label: 'Student Workspace' },
                      { key: 'reviews', label: 'Mentor Reviews' },
                      { key: 'assessment', label: 'Proctored Assessments' },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => setPreviewTab(t.key)}
                      className={`rounded-full px-3.5 py-1.5 text-[11px] font-semibold transition-all cursor-pointer ${
                        previewTab === t.key
                          ? 'bg-[#0a192f] text-white'
                          : 'bg-white text-slate-600 border border-slate-200 hover:border-slate-400'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-6 sm:p-8 text-left bg-white">
                {previewTab === 'workspace' && (
                  <div className="grid md:grid-cols-3 gap-5">
                    <div className="rounded-2xl border border-slate-100 bg-[#f8fafc] p-5">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        Curriculum Progress
                      </div>
                      <div className="mt-2 text-3xl font-extrabold text-[#0a192f]">86%</div>
                      <div className="mt-3 h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                        <div className="h-full w-[86%] rounded-full bg-[#00994d]" />
                      </div>
                      <div className="mt-3 text-xs text-slate-500">
                        Structured weekly milestones tracked in real time
                      </div>
                    </div>

                    <div className="rounded-2xl border border-slate-100 bg-[#f8fafc] p-5">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        Deliverable Feedback
                      </div>
                      <div className="mt-2 text-3xl font-extrabold text-[#0a192f]">94 / 100</div>
                      <div className="mt-3 text-xs font-semibold text-[#007a3d]">
                        Reviewed directly by active practitioners
                      </div>
                      <div className="mt-1 text-xs text-slate-500">
                        Clear revision cycles until production ready
                      </div>
                    </div>

                    <div className="rounded-2xl bg-[#0a192f] text-white p-5 flex flex-col justify-between">
                      <div>
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-[#00ff88]">
                          Cohort Hub
                        </div>
                        <div className="mt-2 text-base font-bold">
                          Notice Board, Schedules &amp; Resources
                        </div>
                      </div>
                      <div className="mt-4 text-xs text-white/75">
                        Every assignment, announcement, and study guide in one place.
                      </div>
                    </div>
                  </div>
                )}

                {previewTab === 'reviews' && (
                  <div className="grid md:grid-cols-2 gap-6 items-center">
                    <div className="rounded-2xl border border-slate-200 bg-[#f8fafc] p-6">
                      <div className="text-xs font-bold uppercase tracking-wider text-[#00994d]">
                        Line-by-Line Evaluation
                      </div>
                      <h3 className="mt-2 text-lg font-bold text-[#0a192f]">
                        Real Engineering &amp; Product Critiques
                      </h3>
                      <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                        Every submission is inspected by faculty who evaluate architecture, clarity, edge cases, and execution quality rather than checking a box.
                      </p>
                    </div>
                    <div className="space-y-3">
                      {[
                        { label: 'Week 01 Deliverable', status: 'Approved' },
                        { label: 'Week 02 Architecture Spec', status: 'Approved' },
                        { label: 'Week 03 Systems Build', status: 'In Review' },
                      ].map((row) => (
                        <div
                          key={row.label}
                          className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs font-semibold text-[#0a192f] flex items-center justify-between"
                        >
                          <span>{row.label}</span>
                          <span className="text-[#00994d]">{row.status}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {previewTab === 'assessment' && (
                  <div className="rounded-2xl border border-slate-200 bg-[#f8fafc] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                    <div>
                      <div className="text-xs font-bold uppercase tracking-wider text-[#00994d]">
                        Browser-Locked Assessment Room
                      </div>
                      <h3 className="mt-1.5 text-lg font-bold text-[#0a192f]">
                        Server-Authoritative Timer &amp; Automatic Saving
                      </h3>
                      <p className="mt-2 text-sm text-slate-600 max-w-xl">
                        Responses save asynchronously on every selection so unstable networks never interrupt your test, while fullscreen integrity protects every grade.
                      </p>
                    </div>
                    <div className="rounded-xl bg-[#0a192f] text-[#00ff88] font-mono text-2xl font-bold px-6 py-4 text-center whitespace-nowrap">
                      29:45
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. INFINITE HORIZONTAL MARQUEE */}
      <section className="bg-white py-5 border-y border-slate-100 overflow-hidden">
        <div className="animate-marquee-x gap-4">
          {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((item, idx) => (
            <div
              key={idx}
              className="mx-2 rounded-full border border-slate-200 bg-[#f8fafc] px-5 py-2 text-xs font-semibold text-[#0a192f] whitespace-nowrap"
            >
              {item}
            </div>
          ))}
        </div>
      </section>

      {/* 3. STARTING PROGRAMMES SECTION (CLEAN CARDS: NO DESCRIPTIONS, NO PRICING, NO CAPSTONE FLUFF) */}
      <section id="programmes" className="bg-white py-20 md:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <RevealSection className="text-center max-w-2xl mx-auto mb-14">
            <span className="inline-block rounded-full bg-[#00994d]/10 px-3.5 py-1 text-xs font-bold text-[#00994d]">
              Academic Programmes
            </span>
            <h2 className="mt-3 text-3xl sm:text-5xl font-extrabold tracking-tight text-[#0a192f]">
              Choose Your Path to Mastery
            </h2>
            <p className="mt-3 text-sm sm:text-base text-slate-600">
              Start with our inaugural disciplines designed for modern engineering and product teams, with more specializations expanding every cohort.
            </p>
          </RevealSection>

          <div className="sm:hidden mb-3 flex items-center justify-between text-[11px] font-semibold text-slate-500">
            <span>Swipe to explore programmes</span>
            <ArrowRight className="w-3.5 h-3.5 text-[#00994d]" />
          </div>

          <div className="no-scrollbar flex overflow-x-auto snap-x snap-mandatory gap-4 pb-4 -mx-4 px-4 sm:mx-0 sm:px-0 sm:pb-0 sm:overflow-visible sm:grid sm:grid-cols-2 lg:grid-cols-3 sm:gap-5">
            {PROGRAMMES_DATA.map((prog, idx) => {
              const Icon = prog.icon;
              return (
                <RevealSection
                  key={prog.id}
                  delayMs={idx * 70}
                  className="min-w-[82vw] max-w-[82vw] snap-center flex-shrink-0 sm:min-w-0 sm:max-w-none"
                >
                  <article
                    onMouseMove={handleCardMouseMove}
                    className="spotlight-card group rounded-3xl border border-slate-200/80 bg-[#f8fafc] p-7 flex flex-col justify-between h-full transition-all duration-300 hover:bg-white hover:border-[#00994d]/50 hover:shadow-[0_20px_50px_rgba(10,25,47,0.08)] hover:-translate-y-1.5"
                  >
                    <Link to={`/programmes/${prog.slug}`} className="block">
                      <div className="w-12 h-12 rounded-2xl bg-[#0a192f] text-[#00ff88] flex items-center justify-center transition-transform duration-300 group-hover:scale-110">
                        <Icon className="w-6 h-6" />
                      </div>

                      <h3 className="mt-7 text-xl font-bold text-[#0a192f] group-hover:text-[#00994d] transition-colors">
                        {prog.title}
                      </h3>
                    </Link>

                    <div className="mt-8 flex items-center justify-between gap-3 pt-5 border-t border-slate-200/70">
                      <Link
                        to={`/programmes/${prog.slug}`}
                        aria-label={`View ${prog.title} details and reviews`}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0a192f] group-hover:text-[#007a3d] transition-colors"
                      >
                        Course Details &amp; Reviews
                        <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
                      </Link>
                      <Link
                        to={`/register?track=${prog.id}`}
                        aria-label={`Apply for ${prog.title}`}
                        className="text-xs font-semibold text-slate-600 hover:text-[#0a192f]"
                      >
                        Apply
                      </Link>
                    </div>
                  </article>
                </RevealSection>
              );
            })}
          </div>

          <RevealSection delayMs={150} className="mt-10 text-center">
            <Link
              to="/programmes"
              className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-6 py-3 text-xs font-semibold text-[#0a192f] hover:border-[#0a192f] transition-colors"
            >
              View Full Programmes Directory
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </RevealSection>
        </div>
      </section>

      {/* 4. PLATFORM ARCHITECTURE HIGHLIGHTS */}
      <section className="bg-[#f8fafc] py-20 md:py-24 border-y border-slate-100">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <RevealSection className="text-center max-w-2xl mx-auto mb-14">
            <span className="inline-block rounded-full bg-[#0a192f]/5 px-3.5 py-1 text-xs font-bold text-[#0a192f]">
              The Platform
            </span>
            <h2 className="mt-3 text-3xl sm:text-4xl font-extrabold tracking-tight text-[#0a192f]">
              Engineered for Focused Execution
            </h2>
          </RevealSection>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {PLATFORM_PILLARS.map((feat, idx) => {
              const Icon = feat.icon;
              return (
                <RevealSection key={feat.title} delayMs={idx * 75}>
                  <div
                    onMouseMove={handleCardMouseMove}
                    className="spotlight-card rounded-2xl border border-slate-200/80 bg-white p-6 h-full transition-all duration-300 hover:shadow-lg hover:-translate-y-1"
                  >
                    <div className="w-10 h-10 rounded-xl bg-[#00994d]/10 text-[#00994d] flex items-center justify-center mb-4">
                      <Icon className="w-5 h-5" />
                    </div>
                    <h3 className="text-base font-bold text-[#0a192f]">{feat.title}</h3>
                    <p className="mt-2 text-sm text-slate-600 leading-relaxed">{feat.desc}</p>
                  </div>
                </RevealSection>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5. FAQ + CLEAN CLOSING CTA */}
      <section className="bg-white py-20 md:py-24">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <RevealSection className="text-center max-w-2xl mx-auto mb-12">
            <span className="inline-block rounded-full bg-[#00994d]/10 px-3.5 py-1 text-xs font-bold text-[#00994d]">
              Questions
            </span>
            <h2 className="mt-3 text-3xl sm:text-4xl font-extrabold text-[#0a192f]">
              Frequently Asked Questions
            </h2>
          </RevealSection>

          <RevealSection className="space-y-3">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={idx}
                  className="rounded-2xl border border-slate-200/80 bg-[#f8fafc] overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full px-6 py-4 text-left flex items-center justify-between gap-4 cursor-pointer"
                  >
                    <span className="text-sm sm:text-base font-bold text-[#0a192f]">
                      {item.q}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-400 flex-shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-[#00994d]' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-6 pb-5 text-sm text-slate-600 leading-relaxed border-t border-slate-200/60 pt-3">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </RevealSection>

          <RevealSection delayMs={120} className="mt-16 rounded-3xl bg-[#0a192f] p-8 sm:p-12 text-center text-white">
            <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight">
              Ready to Start Building With Us?
            </h2>
            <p className="mt-3 max-w-xl mx-auto text-sm sm:text-base text-white/75">
              Review transparent cohort tuition or create your student account to reserve your seat.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
              <Link
                to="/register"
                className="inline-flex items-center gap-2 rounded-full bg-[#00ff88] px-7 py-3.5 text-sm font-bold text-[#0a192f] hover:bg-[#00cc6a] transition-colors"
              >
                Enrol Now
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/pricing"
                className="rounded-full border border-white/25 px-7 py-3.5 text-sm font-semibold text-white hover:bg-white/10 transition-colors"
              >
                View Pricing
              </Link>
            </div>
          </RevealSection>
        </div>
      </section>
    </div>
  );
};
