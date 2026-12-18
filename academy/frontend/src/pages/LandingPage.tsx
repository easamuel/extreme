import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  Blocks,
  BookOpen,
  Check,
  ChevronDown,
  ClipboardCheck,
  Code2,
  Cpu,
  Database,
  Layers,
  Lock,
  Play,
  ShieldCheck,
  Tag,
  Users,
  Video,
} from 'lucide-react';
import { Track } from '../context/AuthContext';

interface ProgrammeTile {
  id: Track;
  tag: string;
  title: string;
  desc: string;
  deliverable: string;
  icon: React.ComponentType<{ className?: string }>;
}

const PROGRAMMES: ProgrammeTile[] = [
  {
    id: 'AI_SOFTWARE_DEVELOPMENT',
    tag: 'Applied AI',
    title: 'AI Software Development',
    desc: 'Build production AI systems with LLM APIs, structured JSON outputs, document RAG pipelines, tool calling, and eval suites.',
    deliverable: 'Deployed AI Product + Eval Harness',
    icon: Cpu,
  },
  {
    id: 'PRODUCT_MANAGEMENT',
    tag: 'Product Strategy',
    title: 'Product Management',
    desc: 'Own customer discovery, precision PRDs, wireframing, engineering collaboration, telemetry KPIs, and commercial launches.',
    deliverable: 'Validated PRD + Launch Dossier',
    icon: Layers,
  },
  {
    id: 'NO_CODE_WEB_DEVELOPMENT',
    tag: 'Visual Systems',
    title: 'No-Code Web Development',
    desc: 'Ship responsive websites, relational databases, authenticated portals, and automated payment workflows at commercial speed.',
    deliverable: 'Live Database-Backed Web Platform',
    icon: Blocks,
  },
  {
    id: 'FRONTEND_WEB_DEVELOPMENT',
    tag: 'Client Engineering',
    title: 'Frontend Web Development',
    desc: 'Engineer fast, accessible, type-safe web interfaces using modern React, TypeScript, Tailwind CSS, and REST APIs.',
    deliverable: 'Production React + TypeScript App',
    icon: Code2,
  },
  {
    id: 'BACKEND_WEB_DEVELOPMENT',
    tag: 'Server & Data',
    title: 'Backend Web Development',
    desc: 'Design hardened Node.js APIs, normalized PostgreSQL schemas, Argon2id auth, payment webhooks, and Linux cloud operations.',
    deliverable: 'Hardened API + PostgreSQL on Linux',
    icon: Database,
  },
];

const MARQUEE_ITEMS = [
  'Live Zoom Classes',
  'HD Replay Vault',
  'Weekly Code & PRD Reviews',
  'Proctored Timed Exams',
  'QR-Verified Certificates',
  'Monnify Checkout',
  'Scholarship Coupons',
  'Practitioner Mentors',
];

const PLATFORM_FEATURES = [
  { icon: Video, title: 'Live Classes', desc: 'Interactive Zoom clinics with HD replays archived within 12 hours.' },
  { icon: ClipboardCheck, title: 'Graded Assignments', desc: 'Submit GitHub repos, live URLs, or PRDs for direct written feedback.' },
  { icon: Lock, title: 'Proctored Assessments', desc: 'Fullscreen, server-timed exams that protect credential integrity.' },
  { icon: Award, title: 'Verified Certification', desc: 'Serialized Certificate of Proficiency with public QR employer lookup.' },
  { icon: Tag, title: 'Scholarship Coupons', desc: 'Apply partial or 100% scholarship codes instantaneously at checkout.' },
  { icon: Users, title: 'Direct Mentorship', desc: 'Small cohorts reviewed by engineers and PMs shipping real software.' },
];

const FAQS = [
  {
    q: 'Do I need prior coding experience before applying?',
    a: 'Product Management and No-Code Web Development require no prior coding background. Frontend, Backend, and AI Software Development begin with structured foundations and weekly mentor guidance.',
  },
  {
    q: 'What does the ₦150,000 tuition cover?',
    a: 'Everything for the 10-week cohort: live online sessions, permanent Replay Vault access, weekly individual assignment reviews, proctored assessments, and your QR-verified Certificate of Proficiency.',
  },
  {
    q: 'How do scholarship and discount coupons work?',
    a: 'After creating your student account, enter your ExtremeSolutions coupon code on the checkout screen. Partial discounts update your payable balance immediately; 100% scholarship codes unlock your portal right away.',
  },
  {
    q: 'How do employers verify my ExtremeSolutions certificate?',
    a: 'Every issued certificate carries a unique serial number and QR code linked to our public verification portal so any recruiter can confirm your identity, track, and capstone project in seconds.',
  },
];

type PreviewTab = 'portal' | 'replays' | 'exam' | 'certificate';

export const LandingPage: React.FC = () => {
  const navigate = useNavigate();
  const [heroCursor, setHeroCursor] = useState({ x: 50, y: 35, rx: 0, ry: 0 });
  const [previewTab, setPreviewTab] = useState<PreviewTab>('portal');
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [verifySerial, setVerifySerial] = useState('');

  // Smooth real-time mouse-movement spotlight & 3D perspective parallax
  const handleHeroMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * 100;
    const py = ((e.clientY - rect.top) / rect.height) * 100;
    const ry = ((px - 50) / 50) * 5; // subtle -5deg to +5deg Y tilt
    const rx = ((50 - py) / 50) * 4; // subtle -4deg to +4deg X tilt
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

  const handleVerify = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = verifySerial.trim().toUpperCase();
    if (!clean) {
      navigate('/verify');
      return;
    }
    navigate(`/verify/${encodeURIComponent(clean)}`);
  };

  return (
    <div className="bg-white text-[#0a192f]">
      {/* 1. FRAMER-STYLE BRIGHT WHITE HERO WITH ON-SCREEN MOUSE MOVEMENT ANIMATION */}
      <section
        onMouseMove={handleHeroMouseMove}
        onMouseLeave={handleHeroMouseLeave}
        className="relative overflow-hidden bg-white pt-10 pb-20 md:pt-16 md:pb-28"
      >
        {/* Subtle Architectural Grid + Live Mouse-Following Soft Glow */}
        <div className="framer-grid-bg absolute inset-0 pointer-events-none" aria-hidden="true" />
        <div
          className="absolute inset-0 pointer-events-none transition-opacity duration-500"
          style={{
            background: `radial-gradient(620px circle at ${heroCursor.x}% ${heroCursor.y}%, rgba(0, 153, 77, 0.085), transparent 60%)`,
          }}
          aria-hidden="true"
        />

        <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 text-center">
          <h1 className="animate-fade-up mx-auto max-w-4xl text-4xl sm:text-6xl lg:text-[66px] font-extrabold tracking-[-0.035em] leading-[1.05] text-[#0a192f]">
            Start Your Tech Career With a{' '}
            <span className="text-[#00994d]">Complete</span> Practical Academy
          </h1>

          <p className="animate-fade-up-1 mx-auto mt-6 max-w-2xl text-base sm:text-lg leading-relaxed text-slate-600">
            ExtremeSolutions Academy gives you everything required to learn, build, and graduate with verified proof—across AI Software Development, Product Management, No-Code, Frontend, and Backend.
          </p>

          {/* 4 Mouse-Reactive Feature Pills (Framer Hero Signature) */}
          <div
            className="animate-fade-up-2 mt-7 flex flex-wrap items-center justify-center gap-2.5 transition-transform duration-200 ease-out"
            style={{
              transform: `translate3d(${heroCursor.ry * 1.4}px, ${-heroCursor.rx * 1.2}px, 0)`,
            }}
          >
            {['Practitioner-Led', 'Weekly Reviews', 'Proctored Exams', 'QR-Verified'].map((pill) => (
              <span
                key={pill}
                className="inline-flex items-center gap-1.5 rounded-full bg-white border border-slate-200 px-3.5 py-1.5 text-xs font-semibold text-[#0a192f] shadow-xs"
              >
                <Check className="w-3.5 h-3.5 text-[#00994d]" />
                {pill}
              </span>
            ))}
          </div>

          {/* Dual Pill CTAs */}
          <div className="animate-fade-up-2 mt-9 flex flex-wrap items-center justify-center gap-3.5">
            <a
              href="#programmes"
              className="rounded-full border border-slate-300 bg-white px-7 py-3.5 text-sm font-semibold text-[#0a192f] hover:border-[#0a192f] hover:-translate-y-0.5 transition-all"
            >
              Explore Programmes
            </a>
            <Link
              to="/register"
              className="inline-flex items-center gap-2 rounded-full bg-[#0a192f] px-8 py-3.5 text-sm font-semibold text-white shadow-lg shadow-[#0a192f]/15 hover:bg-[#00994d] hover:-translate-y-0.5 transition-all"
            >
              Enrol Now
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {/* Interactive 3D Mouse-Tilt Platform Showcase Window */}
          <div className="animate-fade-up-3 mt-14 mx-auto max-w-5xl" style={{ perspective: '1200px' }}>
            <div
              className="rounded-3xl border border-slate-200/90 bg-white shadow-[0_30px_80px_rgba(10,25,47,0.10)] overflow-hidden transition-transform duration-200 ease-out"
              style={{
                transform: `rotateX(${heroCursor.rx * 0.55}deg) rotateY(${heroCursor.ry * 0.55}deg)`,
              }}
            >
              {/* Window Top Chrome + Interactive Tab Switcher */}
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
                      { key: 'portal', label: 'Student Console' },
                      { key: 'replays', label: 'Live & Replays' },
                      { key: 'exam', label: 'Proctored Exam' },
                      { key: 'certificate', label: 'QR Certificate' },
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

              {/* Interactive Preview Stage */}
              <div className="p-6 sm:p-8 text-left bg-white">
                {previewTab === 'portal' && (
                  <div className="grid md:grid-cols-3 gap-5">
                    <div className="rounded-2xl border border-slate-100 bg-[#f8fafc] p-5">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        Cohort Progress
                      </div>
                      <div className="mt-2 text-3xl font-extrabold text-[#0a192f]">86%</div>
                      <div className="mt-3 h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                        <div className="h-full w-[86%] rounded-full bg-[#00994d]" />
                      </div>
                      <div className="mt-3 text-xs text-slate-500">8 of 10 modules completed</div>
                    </div>

                    <div className="rounded-2xl border border-slate-100 bg-[#f8fafc] p-5">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        Mentor Reviews
                      </div>
                      <div className="mt-2 text-3xl font-extrabold text-[#0a192f]">94 / 100</div>
                      <div className="mt-3 text-xs font-semibold text-[#00994d]">
                        All required deliverables approved
                      </div>
                      <div className="mt-1 text-xs text-slate-500">Line-by-line written feedback</div>
                    </div>

                    <div className="rounded-2xl bg-[#0a192f] text-white p-5 flex flex-col justify-between">
                      <div>
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-[#00ff88]">
                          Next Live Clinic
                        </div>
                        <div className="mt-2 text-base font-bold">
                          Production Deployment &amp; Security
                        </div>
                      </div>
                      <div className="mt-4 inline-flex items-center gap-2 text-xs font-semibold text-[#00ff88]">
                        <Play className="w-3.5 h-3.5 fill-current" />
                        Direct Zoom Join Link Inside Portal
                      </div>
                    </div>
                  </div>
                )}

                {previewTab === 'replays' && (
                  <div className="grid md:grid-cols-[1.3fr_1fr] gap-6 items-center">
                    <div className="rounded-2xl bg-[#0a192f] text-white p-7 flex flex-col items-center justify-center min-h-[200px]">
                      <div className="w-14 h-14 rounded-full bg-[#00ff88] text-[#0a192f] flex items-center justify-center shadow-lg">
                        <Play className="w-6 h-6 fill-current ml-0.5" />
                      </div>
                      <div className="mt-4 text-sm font-bold">HD Lecture Replay Vault</div>
                      <div className="mt-1 text-xs text-white/65">
                        Uploaded within 12 hours of every live session + slides
                      </div>
                    </div>
                    <div className="space-y-2.5">
                      {[
                        'Week 01 — Architecture & Foundations',
                        'Week 02 — Core Systems & Deliverables',
                        'Week 03 — API Integration & Testing',
                        'Week 04 — Live Deployment Clinic',
                      ].map((row) => (
                        <div
                          key={row}
                          className="rounded-xl border border-slate-200 bg-[#f8fafc] px-4 py-3 text-xs font-semibold text-[#0a192f] flex items-center justify-between"
                        >
                          <span>{row}</span>
                          <span className="text-[#00994d]">Replay Ready</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {previewTab === 'exam' && (
                  <div className="rounded-2xl border border-slate-200 bg-[#f8fafc] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                    <div>
                      <div className="text-xs font-bold uppercase tracking-wider text-[#00994d]">
                        Browser-Locked Assessment Engine
                      </div>
                      <h3 className="mt-1.5 text-lg font-bold text-[#0a192f]">
                        Server-Authoritative Timer &amp; Fullscreen Proctoring
                      </h3>
                      <p className="mt-2 text-sm text-slate-600 max-w-xl">
                        Answers auto-save asynchronously on every click so network drops never lose progress, while fullscreen enforcement guarantees genuine individual mastery.
                      </p>
                    </div>
                    <div className="rounded-xl bg-[#0a192f] text-[#00ff88] font-mono text-2xl font-bold px-6 py-4 text-center whitespace-nowrap">
                      29:45
                    </div>
                  </div>
                )}

                {previewTab === 'certificate' && (
                  <div className="rounded-2xl border border-slate-200 bg-[#f8fafc] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                    <div>
                      <div className="text-xs font-bold uppercase tracking-wider text-[#00994d]">
                        Public Employer Verification
                      </div>
                      <h3 className="mt-1.5 text-lg font-bold text-[#0a192f]">
                        ExtremeSolutions Certificate of Proficiency
                      </h3>
                      <p className="mt-2 text-sm text-slate-600 max-w-xl">
                        Print-ready high-resolution credential featuring Founder signature, unique Serial ID, capstone project link, and scannable verification QR code.
                      </p>
                    </div>
                    <Link
                      to="/verify"
                      className="rounded-full bg-[#0a192f] px-5 py-3 text-xs font-semibold text-white hover:bg-[#00994d] transition-colors whitespace-nowrap text-center"
                    >
                      Open Verification Registry
                    </Link>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. INFINITE SMOOTH HORIZONTAL MARQUEE (FRAMER SIGNATURE) */}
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

      {/* 3. BENTO PROGRAMME SHOWCASE WITH CURSOR SPOTLIGHT GLOW */}
      <section id="programmes" className="bg-white py-20 md:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <span className="inline-block rounded-full bg-[#00994d]/10 px-3.5 py-1 text-xs font-bold text-[#00994d]">
              Programmes
            </span>
            <h2 className="mt-3 text-3xl sm:text-5xl font-extrabold tracking-tight text-[#0a192f]">
              Five Focused Tracks. Built to Ship.
            </h2>
            <p className="mt-3 text-sm sm:text-base text-slate-600">
              Move your cursor over any track to explore what you will build and graduate with.
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
            {PROGRAMMES.map((prog) => {
              const Icon = prog.icon;
              return (
                <article
                  key={prog.id}
                  onMouseMove={handleCardMouseMove}
                  className="spotlight-card group rounded-3xl border border-slate-200/80 bg-[#f8fafc] p-7 flex flex-col justify-between transition-all duration-300 hover:bg-white hover:border-[#00994d]/50 hover:shadow-[0_20px_50px_rgba(10,25,47,0.08)] hover:-translate-y-1.5"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <div className="w-11 h-11 rounded-2xl bg-[#0a192f] text-[#00ff88] flex items-center justify-center transition-transform duration-300 group-hover:scale-110">
                        <Icon className="w-5 h-5" />
                      </div>
                      <span className="rounded-full bg-white border border-slate-200 px-3 py-1 text-[11px] font-semibold text-slate-600">
                        {prog.tag}
                      </span>
                    </div>

                    <h3 className="mt-6 text-xl font-bold text-[#0a192f]">{prog.title}</h3>
                    <p className="mt-2.5 text-sm text-slate-600 leading-relaxed">{prog.desc}</p>
                  </div>

                  <div className="mt-7 pt-5 border-t border-slate-200/70">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      Capstone Proof
                    </div>
                    <div className="mt-1 text-xs font-bold text-[#0a192f]">{prog.deliverable}</div>

                    <Link
                      to={`/register?track=${prog.id}`}
                      className="mt-5 w-full inline-flex items-center justify-center gap-2 rounded-full bg-white border border-slate-300 px-4 py-2.5 text-xs font-bold text-[#0a192f] group-hover:bg-[#0a192f] group-hover:text-white group-hover:border-[#0a192f] transition-colors"
                    >
                      Enrol — ₦150,000
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4. POWERFUL PLATFORM FEATURES BENTO GRID (FRAMER CLEAN WHITE STYLE) */}
      <section id="features" className="bg-[#f8fafc] py-20 md:py-24 border-y border-slate-100">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <span className="inline-block rounded-full bg-[#0a192f]/5 px-3.5 py-1 text-xs font-bold text-[#0a192f]">
              Platform Capabilities
            </span>
            <h2 className="mt-3 text-3xl sm:text-4xl font-extrabold tracking-tight text-[#0a192f]">
              Everything Built Into One Learning Console
            </h2>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {PLATFORM_FEATURES.map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  onMouseMove={handleCardMouseMove}
                  className="spotlight-card rounded-2xl border border-slate-200/80 bg-white p-6 transition-all duration-300 hover:shadow-lg hover:-translate-y-1"
                >
                  <div className="w-10 h-10 rounded-xl bg-[#00994d]/10 text-[#00994d] flex items-center justify-center mb-4">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-bold text-[#0a192f]">{feat.title}</h3>
                  <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">{feat.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5. SIMPLE 4-STEP JOURNEY (STEP 1 -> STEP 2 -> STEP 3 -> DONE) */}
      <section id="how-it-works" className="bg-white py-20 md:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <span className="inline-block rounded-full bg-[#00994d]/10 px-3.5 py-1 text-xs font-bold text-[#00994d]">
              How It Works
            </span>
            <h2 className="mt-3 text-3xl sm:text-4xl font-extrabold tracking-tight text-[#0a192f]">
              Start Learning in Four Simple Steps
            </h2>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              { step: 'Step 1', title: 'Enrol', desc: 'Pick your track and create your student account in under two minutes.' },
              { step: 'Step 2', title: 'Settle Tuition', desc: 'Pay ₦150,000 via Card, Bank Transfer, USSD, or redeem a scholarship coupon.' },
              { step: 'Step 3', title: 'Build Weekly', desc: 'Attend live Zoom sessions, watch replays, and submit mentor-graded work.' },
              { step: 'Done', title: 'Graduate', desc: 'Pass proctored checkpoints and unlock your QR-verified certificate.' },
            ].map((s, idx) => (
              <div
                key={s.step}
                className="rounded-2xl border border-slate-200/80 bg-[#f8fafc] p-6 hover:bg-white hover:shadow-md transition-all duration-300"
              >
                <span
                  className={`inline-block rounded-full px-3 py-1 text-[11px] font-bold ${
                    idx === 3
                      ? 'bg-[#00994d] text-white'
                      : 'bg-white border border-slate-200 text-[#0a192f]'
                  }`}
                >
                  {s.step}
                </span>
                <h3 className="mt-4 text-lg font-bold text-[#0a192f]">{s.title}</h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6. CLEAN TUITION & SCHOLARSHIP CARD + FAQ + CREDENTIAL VERIFICATION */}
      <section id="tuition" className="bg-[#f8fafc] py-20 md:py-24 border-t border-slate-100">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 space-y-16">
          {/* Tuition & Coupon Card */}
          <div className="rounded-3xl border border-slate-200 bg-white p-8 sm:p-10 shadow-[0_14px_45px_rgba(10,25,47,0.05)] grid lg:grid-cols-[1.15fr_0.85fr] gap-10 items-center">
            <div>
              <span className="inline-block rounded-full bg-[#00994d]/10 px-3.5 py-1 text-xs font-bold text-[#00994d]">
                Transparent Tuition
              </span>
              <h2 className="mt-3 text-3xl sm:text-4xl font-extrabold text-[#0a192f]">
                One All-Inclusive Fee. Zero Hidden Charges.
              </h2>
              <p className="mt-3 text-sm sm:text-base text-slate-600 leading-relaxed">
                Every track includes 10 weeks of live classes, permanent replay access, weekly mentor feedback, proctored assessments, and your verified certificate. Have a scholarship coupon? Apply it directly at checkout.
              </p>

              <div className="mt-6 grid sm:grid-cols-2 gap-3 text-xs font-medium text-slate-700">
                {[
                  '10 Weeks Live Zoom Classes',
                  'HD Class Replay Vault',
                  'Direct Mentor Code & PRD Reviews',
                  'Proctored Technical Checkpoints',
                  'QR-Verified Certificate',
                  'Scholarship Coupon Support',
                ].map((inc) => (
                  <div key={inc} className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-[#00994d] flex-shrink-0" />
                    <span>{inc}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-[#f8fafc] p-7 text-center">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Any Cohort Programme
              </div>
              <div className="mt-2 text-4xl font-extrabold text-[#0a192f]">₦150,000</div>
              <div className="mt-1 text-xs text-slate-500">One-time cohort tuition</div>

              <Link
                to="/register"
                className="mt-6 w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#0a192f] px-6 py-3.5 text-sm font-bold text-white hover:bg-[#00994d] transition-colors"
              >
                Enrol Now
                <ArrowRight className="w-4 h-4" />
              </Link>
              <p className="mt-3 text-[11px] text-slate-500">
                Card · Bank Transfer · USSD · Scholarship Coupons
              </p>
            </div>
          </div>

          {/* FAQ + Credential Verification */}
          <div className="grid lg:grid-cols-[1.2fr_0.8fr] gap-10 items-start">
            <div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0a192f]">
                Frequently Asked Questions
              </h2>
              <div className="mt-6 space-y-3">
                {FAQS.map((item, idx) => {
                  const isOpen = openFaq === idx;
                  return (
                    <div
                      key={idx}
                      className="rounded-2xl border border-slate-200/80 bg-white overflow-hidden"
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
                        <div className="px-6 pb-5 text-sm text-slate-600 leading-relaxed border-t border-slate-100 pt-3">
                          {item.a}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rounded-3xl border border-slate-200/80 bg-white p-7 shadow-xs">
              <div className="w-11 h-11 rounded-2xl bg-[#00994d]/10 text-[#00994d] flex items-center justify-center mb-4">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-extrabold text-[#0a192f]">
                Verify a Graduate Credential
              </h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Enter any ExtremeSolutions Certificate Serial ID to verify authenticity and view the graduate's capstone project.
              </p>

              <form onSubmit={handleVerify} className="mt-5 space-y-3">
                <input
                  type="text"
                  value={verifySerial}
                  onChange={(e) => setVerifySerial(e.target.value)}
                  placeholder="Serial ID (e.g. ES-WD-2027-001)"
                  className="w-full rounded-xl border border-slate-200 bg-[#f8fafc] px-4 py-3 text-xs font-mono uppercase text-[#0a192f] focus:bg-white focus:border-[#00994d] focus:outline-none"
                />
                <button
                  type="submit"
                  className="w-full rounded-full bg-[#0a192f] px-5 py-3 text-xs font-bold text-white hover:bg-[#00994d] transition-colors cursor-pointer"
                >
                  Verify Record
                </button>
              </form>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
