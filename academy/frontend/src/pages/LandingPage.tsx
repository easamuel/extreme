import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  Blocks,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Clock,
  Code2,
  Cpu,
  Database,
  FileCheck2,
  GraduationCap,
  Layers,
  Play,
  Search,
  ShieldCheck,
  Tag,
  Users,
  Video,
} from 'lucide-react';
import { Track } from '../context/AuthContext';

type CategoryFilter = 'ALL' | 'AI' | 'PRODUCT' | 'NO_CODE' | 'FRONTEND' | 'BACKEND';

interface CourseCard {
  id: Track;
  category: Exclude<CategoryFilter, 'ALL'>;
  categoryLabel: string;
  title: string;
  instructor: string;
  summary: string;
  duration: string;
  lessons: string;
  tuition: string;
  accentBg: string;
  icon: React.ComponentType<{ className?: string }>;
}

const COURSES: CourseCard[] = [
  {
    id: 'AI_SOFTWARE_DEVELOPMENT',
    category: 'AI',
    categoryLabel: 'AI Engineering',
    title: 'AI Software Development',
    instructor: 'ExtremeSolutions AI Faculty',
    summary:
      'Build real production AI apps with LLM APIs, structured JSON outputs, document RAG pipelines, tool calling, and automated evals.',
    duration: '10 Weeks',
    lessons: '20 Live Clinics',
    tuition: '₦150,000',
    accentBg: 'from-[#0a192f] to-[#1e3a5f]',
    icon: Cpu,
  },
  {
    id: 'PRODUCT_MANAGEMENT',
    category: 'PRODUCT',
    categoryLabel: 'Product Strategy',
    title: 'Product Management',
    instructor: 'ExtremeSolutions Product Team',
    summary:
      'Master customer discovery, precision PRD writing, wireframing, sprint trade-offs, KPIs, and commercial product launches.',
    duration: '10 Weeks',
    lessons: '20 Live Clinics',
    tuition: '₦150,000',
    accentBg: 'from-[#0f2444] to-[#1e3a5f]',
    icon: Layers,
  },
  {
    id: 'NO_CODE_WEB_DEVELOPMENT',
    category: 'NO_CODE',
    categoryLabel: 'No-Code Systems',
    title: 'No-Code Web Development',
    instructor: 'ExtremeSolutions Web Studio',
    summary:
      'Design and ship commercial web apps, relational databases, member portals, and automated payment workflows at speed.',
    duration: '10 Weeks',
    lessons: '20 Live Clinics',
    tuition: '₦150,000',
    accentBg: 'from-[#0a192f] to-[#163254]',
    icon: Blocks,
  },
  {
    id: 'FRONTEND_WEB_DEVELOPMENT',
    category: 'FRONTEND',
    categoryLabel: 'Frontend Engineering',
    title: 'Frontend Web Development',
    instructor: 'ExtremeSolutions Engineering',
    summary:
      'Architect fast, accessible, type-safe web interfaces using modern React, TypeScript, Tailwind CSS, and REST APIs.',
    duration: '10 Weeks',
    lessons: '20 Live Clinics',
    tuition: '₦150,000',
    accentBg: 'from-[#102a4c] to-[#1e3a5f]',
    icon: Code2,
  },
  {
    id: 'BACKEND_WEB_DEVELOPMENT',
    category: 'BACKEND',
    categoryLabel: 'Backend Engineering',
    title: 'Backend Web Development',
    instructor: 'ExtremeSolutions Systems Team',
    summary:
      'Engineer secure Node.js APIs, PostgreSQL relational schemas, Argon2id auth, payment webhooks, and Linux VPS ops.',
    duration: '10 Weeks',
    lessons: '20 Live Clinics',
    tuition: '₦150,000',
    accentBg: 'from-[#0a192f] to-[#1b365d]',
    icon: Database,
  },
];

const CATEGORY_CARDS: Array<{
  key: Exclude<CategoryFilter, 'ALL'>;
  title: string;
  count: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { key: 'AI', title: 'AI Software Dev', count: 'Live Track', icon: Cpu },
  { key: 'PRODUCT', title: 'Product Mgmt', count: 'Live Track', icon: Layers },
  { key: 'NO_CODE', title: 'No-Code Web', count: 'Live Track', icon: Blocks },
  { key: 'FRONTEND', title: 'Frontend Web', count: 'Live Track', icon: Code2 },
  { key: 'BACKEND', title: 'Backend Web', count: 'Live Track', icon: Database },
];

const FAQS = [
  {
    q: 'Do I need prior experience before joining a cohort?',
    a: 'Product Management and No-Code Web Development are completely beginner-friendly. Our Frontend, Backend, and AI tracks guide you step by step from structured fundamentals to live production deployment.',
  },
  {
    q: 'What is included in the ₦150,000 tuition?',
    a: 'Full access to 10 weeks of live Zoom classes, HD recordings in your Replay Vault, weekly mentor reviews on your repositories or PRDs, proctored checkpoints, and a QR-verified Certificate of Proficiency.',
  },
  {
    q: 'How do scholarship or discount coupon codes work?',
    a: 'Create your student account and enter your official ExtremeSolutions coupon code on the Checkout page. Partial discounts update your payable balance instantly, while 100% scholarship codes unlock your portal immediately.',
  },
  {
    q: 'How do employers verify my certificate?',
    a: 'Every graduate receives a unique Certificate Serial ID and scannable QR code linked directly to our public verification portal so recruiters can confirm your authenticity and capstone link in seconds.',
  },
];

export const LandingPage: React.FC = () => {
  const navigate = useNavigate();
  const [selectedCategory, setSelectedCategory] = useState<CategoryFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [verifySerial, setVerifySerial] = useState('');

  const filteredCourses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return COURSES.filter((course) => {
      const matchesCat = selectedCategory === 'ALL' || course.category === selectedCategory;
      const matchesSearch =
        !q ||
        course.title.toLowerCase().includes(q) ||
        course.summary.toLowerCase().includes(q) ||
        course.categoryLabel.toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [selectedCategory, searchQuery]);

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    document.getElementById('courses')?.scrollIntoView({ behavior: 'smooth' });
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
      {/* 1. ROCKET LMS STYLE WHITE HERO WITH FLOATING ANIMATED LMS COMPOSITION */}
      <section className="relative overflow-hidden bg-white pt-12 pb-20 md:pt-20 md:pb-28">
        {/* Subtle airy architectural background */}
        <div className="hero-dot-grid absolute inset-0 opacity-60 pointer-events-none" aria-hidden="true" />
        <div
          className="absolute -top-24 right-0 w-[520px] h-[520px] rounded-full bg-[#00ff88]/8 blur-3xl pointer-events-none"
          aria-hidden="true"
        />
        <div
          className="absolute bottom-0 -left-24 w-[420px] h-[420px] rounded-full bg-[#1e3a5f]/5 blur-3xl pointer-events-none"
          aria-hidden="true"
        />

        <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-[1.08fr_0.92fr] gap-12 lg:gap-16 items-center">
            {/* Left Column */}
            <div>
              <div className="animate-fade-up inline-flex items-center gap-2 rounded-full bg-[#00994d]/10 border border-[#00994d]/20 px-4 py-1.5 text-xs font-semibold text-[#00994d]">
                <GraduationCap className="w-4 h-4" />
                Live Online Tech Academy &amp; LMS
              </div>

              <h1 className="animate-fade-up-delay-1 mt-6 text-4xl sm:text-5xl lg:text-[56px] font-extrabold tracking-tight leading-[1.09] text-[#0a192f]">
                Joy of learning &amp;{' '}
                <span className="relative inline-block text-[#1e3a5f]">
                  shipping real software.
                  <span
                    className="absolute left-0 -bottom-1 w-full h-2.5 bg-[#00ff88]/45 -z-10 rounded-full"
                    aria-hidden="true"
                  />
                </span>
              </h1>

              <p className="animate-fade-up-delay-2 mt-6 max-w-xl text-base sm:text-[17px] leading-relaxed text-slate-600">
                Master AI Software Development, Product Management, No-Code, Frontend, and Backend Engineering inside a modern live cohort platform built by active practitioners.
              </p>

              {/* Rocket LMS Signature Elevated Pill Search Bar */}
              <form
                onSubmit={handleHeroSearch}
                className="animate-fade-up-delay-3 mt-8 flex flex-col sm:flex-row items-stretch sm:items-center gap-2 max-w-xl rounded-2xl sm:rounded-full bg-white p-2 border border-slate-200 shadow-[0_14px_40px_rgba(10,25,47,0.08)]"
              >
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search courses, tracks, or skills..."
                    className="w-full bg-transparent pl-11 pr-4 py-3 text-sm text-[#0a192f] placeholder:text-slate-400 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="rounded-xl sm:rounded-full bg-[#00994d] px-7 py-3 text-sm font-semibold text-white shadow-md shadow-[#00994d]/25 hover:bg-[#007d3f] transition-all cursor-pointer whitespace-nowrap"
                >
                  Search
                </button>
              </form>

              <div className="animate-fade-up-delay-3 mt-7 flex flex-wrap items-center gap-x-6 gap-y-2.5 text-xs font-medium text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-[#00994d]" />
                  Live Zoom Classes
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-[#00994d]" />
                  Weekly Code &amp; PRD Reviews
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-[#00994d]" />
                  QR-Verified Certificates
                </span>
              </div>
            </div>

            {/* Right Column: Rocket LMS Signature Animated Floating Cards Composition on White */}
            <div className="relative py-6 sm:py-10">
              {/* Main Elevated LMS Classroom Preview Card */}
              <div className="relative mx-auto max-w-md rounded-3xl border border-slate-100 bg-white p-5 shadow-[0_24px_65px_rgba(10,25,47,0.10)]">
                {/* Simulated Video Lesson Stage */}
                <div className="rounded-2xl bg-gradient-to-br from-[#0a192f] via-[#132c4e] to-[#1e3a5f] p-6 text-white relative overflow-hidden">
                  <div className="flex items-center justify-between">
                    <span className="rounded-full bg-[#00ff88]/20 border border-[#00ff88]/30 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#00ff88]">
                      Live Cohort Classroom
                    </span>
                    <span className="text-[11px] font-medium text-white/75">Week 04 / 10</span>
                  </div>

                  <div className="my-7 flex items-center justify-center">
                    <div className="w-16 h-16 rounded-full bg-white/15 backdrop-blur-sm border border-white/25 flex items-center justify-center shadow-lg transition-transform hover:scale-105">
                      <div className="w-12 h-12 rounded-full bg-[#00ff88] text-[#0a192f] flex items-center justify-center">
                        <Play className="w-5 h-5 fill-current ml-0.5" />
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs">
                    <div>
                      <div className="font-bold text-white">Systems &amp; API Architecture</div>
                      <div className="text-[11px] text-white/65">HD Replay + Downloadable Slides</div>
                    </div>
                    <span className="font-mono text-[11px] text-[#00ff88]">01:45:00</span>
                  </div>
                </div>

                {/* Progress Bar & Action Row */}
                <div className="mt-5 px-1">
                  <div className="flex items-center justify-between text-xs font-semibold text-[#0a192f]">
                    <span>Cohort Progress</span>
                    <span className="text-[#00994d]">84% Completed</span>
                  </div>
                  <div className="mt-2 h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div className="h-full w-[84%] rounded-full bg-[#00994d]" />
                  </div>
                  <div className="mt-4 pt-4 border-t border-slate-100 flex items-center justify-between">
                    <div className="text-xs text-slate-500">
                      Next: <strong className="text-[#0a192f]">Capstone Architecture Review</strong>
                    </div>
                    <Link
                      to="/register"
                      className="text-xs font-bold text-[#00994d] hover:underline"
                    >
                      Join Cohort
                    </Link>
                  </div>
                </div>
              </div>

              {/* Floating Animated Card 1 (Top Left) */}
              <div className="animate-float-slow hidden sm:flex items-center gap-3 absolute -top-2 -left-4 rounded-2xl bg-white border border-slate-100 px-4 py-3 shadow-[0_14px_35px_rgba(10,25,47,0.10)]">
                <div className="w-10 h-10 rounded-xl bg-[#00994d]/10 text-[#00994d] flex items-center justify-center">
                  <Video className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs font-bold text-[#0a192f]">Live Zoom Sessions</div>
                  <div className="text-[11px] text-slate-500">Interactive + Replay Vault</div>
                </div>
              </div>

              {/* Floating Animated Card 2 (Bottom Left) */}
              <div className="animate-float-medium hidden sm:flex items-center gap-3 absolute bottom-2 -left-6 rounded-2xl bg-white border border-slate-100 px-4 py-3 shadow-[0_14px_35px_rgba(10,25,47,0.10)]">
                <div className="w-10 h-10 rounded-xl bg-[#0a192f] text-[#00ff88] flex items-center justify-center">
                  <FileCheck2 className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs font-bold text-[#0a192f]">Assignment Approved</div>
                  <div className="text-[11px] text-[#00994d] font-semibold">Mentor Score: 96/100</div>
                </div>
              </div>

              {/* Floating Animated Card 3 (Top Right) */}
              <div className="animate-float-reverse hidden sm:flex items-center gap-3 absolute top-14 -right-4 rounded-2xl bg-white border border-slate-100 px-4 py-3 shadow-[0_14px_35px_rgba(10,25,47,0.10)]">
                <div className="w-10 h-10 rounded-xl bg-[#1e3a5f]/10 text-[#1e3a5f] flex items-center justify-center">
                  <Award className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs font-bold text-[#0a192f]">QR Certificate</div>
                  <div className="text-[11px] text-slate-500">Publicly Verifiable</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. ROCKET LMS FLOATING 4-STATISTICS CARDS BAR */}
      <section className="bg-white pb-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              {
                icon: Users,
                value: 'Practitioners',
                label: 'Active Engineers & PM Mentors',
                tint: 'bg-[#00994d]/10 text-[#00994d]',
              },
              {
                icon: BookOpen,
                value: '5 Tracks',
                label: 'AI, Product, No-Code & Web',
                tint: 'bg-[#1e3a5f]/10 text-[#1e3a5f]',
              },
              {
                icon: Video,
                value: '10 Weeks',
                label: 'Live Zoom + HD Replay Vault',
                tint: 'bg-[#0a192f]/10 text-[#0a192f]',
              },
              {
                icon: ShieldCheck,
                value: 'Verified',
                label: 'Proctored Exams & QR Credentials',
                tint: 'bg-[#00994d]/10 text-[#00994d]',
              },
            ].map((stat) => {
              const Icon = stat.icon;
              return (
                <div
                  key={stat.label}
                  className="rounded-2xl border border-slate-100 bg-white p-6 shadow-[0_10px_30px_rgba(10,25,47,0.05)] hover:-translate-y-1.5 hover:shadow-[0_16px_40px_rgba(10,25,47,0.09)] transition-all duration-300 text-center"
                >
                  <div
                    className={`w-12 h-12 mx-auto rounded-2xl flex items-center justify-center ${stat.tint}`}
                  >
                    <Icon className="w-6 h-6" />
                  </div>
                  <div className="mt-4 text-xl font-extrabold text-[#0a192f]">{stat.value}</div>
                  <div className="mt-1 text-xs text-slate-500">{stat.label}</div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. ROCKET LMS TRENDING CATEGORIES GRID */}
      <section id="categories" className="bg-[#f8fafc] py-16 border-y border-slate-100">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[#00994d]">
                Trending Categories
              </span>
              <h2 className="mt-1.5 text-2xl sm:text-3xl font-extrabold text-[#0a192f]">
                Browse Specializations
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setSelectedCategory('ALL')}
              className="text-xs font-bold text-[#1e3a5f] hover:text-[#00994d] cursor-pointer self-start sm:self-auto"
            >
              Show All Courses
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {CATEGORY_CARDS.map((cat) => {
              const Icon = cat.icon;
              const active = selectedCategory === cat.key;
              return (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(active ? 'ALL' : cat.key);
                    document.getElementById('courses')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className={`group rounded-2xl p-5 text-center border transition-all duration-300 cursor-pointer hover:-translate-y-1.5 ${
                    active
                      ? 'bg-[#0a192f] text-white border-[#0a192f] shadow-xl'
                      : 'bg-white text-[#0a192f] border-slate-100 shadow-sm hover:shadow-lg hover:border-[#00994d]/40'
                  }`}
                >
                  <div
                    className={`w-12 h-12 mx-auto rounded-2xl flex items-center justify-center transition-transform duration-300 group-hover:scale-110 ${
                      active
                        ? 'bg-[#00ff88] text-[#0a192f]'
                        : 'bg-[#00994d]/10 text-[#00994d]'
                    }`}
                  >
                    <Icon className="w-6 h-6" />
                  </div>
                  <div className="mt-4 text-sm font-bold">{cat.title}</div>
                  <div
                    className={`mt-1 text-[11px] ${
                      active ? 'text-[#00ff88]' : 'text-slate-500'
                    }`}
                  >
                    {cat.count}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4. ROCKET LMS FEATURED COURSES GRID (WHITE ELEVATED CARDS WITH SMOOTH HOVER LIFT) */}
      <section id="courses" className="bg-white py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[#00994d]">
                Featured Programmes
              </span>
              <h2 className="mt-1.5 text-3xl sm:text-4xl font-extrabold tracking-tight text-[#0a192f]">
                Cohort Courses Open for Enrollment
              </h2>
              <p className="mt-2 text-sm sm:text-base text-slate-600">
                Select a programme to enrol. Every track includes live classes, replays, mentor reviews, and certification.
              </p>
            </div>

            {selectedCategory !== 'ALL' && (
              <button
                type="button"
                onClick={() => setSelectedCategory('ALL')}
                className="rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer self-start md:self-auto"
              >
                Clear Filter ({selectedCategory})
              </button>
            )}
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-7">
            {filteredCourses.map((course) => {
              const Icon = course.icon;
              return (
                <article
                  key={course.id}
                  className="group rounded-3xl border border-slate-100 bg-white shadow-[0_10px_35px_rgba(10,25,47,0.06)] hover:shadow-[0_22px_55px_rgba(10,25,47,0.12)] hover:-translate-y-2 transition-all duration-300 overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    {/* Elevated Card Artwork Header */}
                    <div
                      className={`bg-gradient-to-br ${course.accentBg} p-6 relative overflow-hidden`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-full bg-white/15 backdrop-blur-sm px-3 py-1 text-[11px] font-semibold text-white">
                          {course.categoryLabel}
                        </span>
                        <span className="rounded-full bg-[#00ff88] px-3 py-1 text-[10px] font-extrabold uppercase tracking-wide text-[#0a192f]">
                          Live Class
                        </span>
                      </div>

                      <div className="mt-7 flex items-center justify-between">
                        <div className="w-14 h-14 rounded-2xl bg-white/10 border border-white/15 text-[#00ff88] flex items-center justify-center transition-transform duration-300 group-hover:scale-110">
                          <Icon className="w-7 h-7" />
                        </div>
                        <div className="text-right">
                          <div className="text-[11px] text-white/65">Cohort Tuition</div>
                          <div className="text-xl font-extrabold text-white">{course.tuition}</div>
                        </div>
                      </div>
                    </div>

                    {/* Clean White Card Body */}
                    <div className="p-6">
                      <div className="text-xs font-semibold text-[#00994d]">
                        {course.instructor}
                      </div>
                      <h3 className="mt-1.5 text-lg font-extrabold text-[#0a192f] group-hover:text-[#1e3a5f] transition-colors">
                        {course.title}
                      </h3>
                      <p className="mt-2.5 text-sm text-slate-600 leading-relaxed">
                        {course.summary}
                      </p>

                      {/* Rocket LMS Meta Row */}
                      <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                          <Clock className="w-3.5 h-3.5 text-[#00994d]" />
                          {course.duration}
                        </span>
                        <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                          <Calendar className="w-3.5 h-3.5 text-[#00994d]" />
                          {course.lessons}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Card Action Footer */}
                  <div className="px-6 pb-6">
                    <Link
                      to={`/register?track=${course.id}`}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0a192f] px-5 py-3 text-xs font-bold text-white hover:bg-[#00994d] transition-colors"
                    >
                      Enrol in Programme
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5. HOW IT WORKS + SCHOLARSHIP COUPON BANNER (CLEAN WHITE & SOFT SLATE) */}
      <section id="how-it-works" className="bg-[#f8fafc] py-20 border-t border-slate-100">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <span className="text-xs font-bold uppercase tracking-wider text-[#00994d]">
              How It Works
            </span>
            <h2 className="mt-2 text-3xl sm:text-4xl font-extrabold text-[#0a192f]">
              Your Path From Enrolment to Verification
            </h2>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                step: '01',
                title: 'Create Account & Enrol',
                desc: 'Pick your track, apply any scholarship coupon, and complete tuition checkout via Card, Transfer, or USSD.',
              },
              {
                step: '02',
                title: 'Join Live Zoom & Replays',
                desc: 'Attend live evening sessions and access HD lecture recordings and slide decks inside your student portal.',
              },
              {
                step: '03',
                title: 'Complete Weekly Builds',
                desc: 'Submit real code repositories or product specs every week and receive direct mentor reviews and scores.',
              },
              {
                step: '04',
                title: 'Pass & Get Certified',
                desc: 'Complete proctored checkpoints and your capstone to unlock your QR-verified Certificate of Proficiency.',
              },
            ].map((item) => (
              <div
                key={item.step}
                className="rounded-2xl border border-slate-100 bg-white p-6 shadow-[0_8px_28px_rgba(10,25,47,0.04)] hover:-translate-y-1.5 transition-all duration-300"
              >
                <div className="w-10 h-10 rounded-xl bg-[#00994d]/10 text-[#00994d] font-extrabold text-sm flex items-center justify-center mb-4">
                  {item.step}
                </div>
                <h3 className="text-base font-bold text-[#0a192f]">{item.title}</h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>

          {/* Rocket LMS-style Promotional Scholarship / Coupon Banner */}
          <div className="mt-14 rounded-3xl bg-gradient-to-r from-[#0a192f] to-[#1e3a5f] p-8 sm:p-10 text-white shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-2xl bg-[#00ff88]/15 text-[#00ff88] flex items-center justify-center flex-shrink-0">
                <Tag className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-xl font-bold text-white">
                  Redeem a Scholarship or Discount Coupon
                </h3>
                <p className="mt-1.5 text-sm text-white/75 max-w-xl">
                  Enter your ExtremeSolutions coupon code directly on the checkout screen for instant tuition reduction or 100% full scholarship activation.
                </p>
              </div>
            </div>
            <Link
              to="/register"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00ff88] px-6 py-3.5 text-sm font-bold text-[#0a192f] hover:bg-[#00cc6a] transition-colors whitespace-nowrap"
            >
              Start Enrolment
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* 6. FAQ + INSTANT CERTIFICATE VERIFICATION ON WHITE */}
      <section id="faq" className="bg-white py-20 border-t border-slate-100">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-[1.2fr_0.8fr] gap-12 items-start">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[#00994d]">
                Common Questions
              </span>
              <h2 className="mt-1.5 text-3xl font-extrabold text-[#0a192f]">
                Frequently Asked Questions
              </h2>

              <div className="mt-8 space-y-3">
                {FAQS.map((item, idx) => {
                  const isOpen = openFaq === idx;
                  return (
                    <div
                      key={idx}
                      className="rounded-2xl border border-slate-100 bg-white shadow-[0_4px_18px_rgba(10,25,47,0.04)] overflow-hidden"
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

            {/* Clean White Credential Verification Card */}
            <div className="rounded-3xl border border-slate-100 bg-[#f8fafc] p-7 sm:p-8 shadow-[0_12px_35px_rgba(10,25,47,0.05)]">
              <div className="w-12 h-12 rounded-2xl bg-[#00994d]/10 text-[#00994d] flex items-center justify-center mb-5">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-extrabold text-[#0a192f]">
                Verify a Graduate Certificate
              </h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Confirm any ExtremeSolutions Academy graduate credential and inspect their capstone project using their Serial ID.
              </p>

              <form onSubmit={handleVerify} className="mt-6 space-y-3">
                <input
                  type="text"
                  value={verifySerial}
                  onChange={(e) => setVerifySerial(e.target.value)}
                  placeholder="Enter Serial ID (e.g. ES-WD-2027-001)"
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs font-mono uppercase text-[#0a192f] placeholder:text-slate-400 focus:border-[#00994d] focus:outline-none"
                />
                <button
                  type="submit"
                  className="w-full rounded-xl bg-[#00994d] px-5 py-3 text-xs font-bold text-white shadow-md shadow-[#00994d]/20 hover:bg-[#007d3f] transition-colors cursor-pointer"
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
