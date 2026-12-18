import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  Blocks,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Clock,
  Code2,
  Cpu,
  Database,
  Layers,
  PlayCircle,
  Search,
  ShieldCheck,
  Tag,
  Users,
  Video,
} from 'lucide-react';
import { Track } from '../context/AuthContext';

type CategoryFilter = 'ALL' | 'ENGINEERING' | 'AI' | 'PRODUCT' | 'NO_CODE';

interface CourseCard {
  id: Track;
  category: Exclude<CategoryFilter, 'ALL'>;
  categoryLabel: string;
  title: string;
  summary: string;
  duration: string;
  format: string;
  level: string;
  tuition: string;
  highlights: string[];
  icon: React.ComponentType<{ className?: string }>;
}

const COURSES: CourseCard[] = [
  {
    id: 'AI_SOFTWARE_DEVELOPMENT',
    category: 'AI',
    categoryLabel: 'AI & Automation',
    title: 'AI Software Development',
    summary:
      'Build real AI-powered applications with LLM APIs, structured outputs, RAG retrieval pipelines, tool calling, and evaluation harnesses.',
    duration: '10 Weeks',
    format: 'Live Zoom + Replays',
    level: 'Intermediate',
    tuition: '₦150,000',
    highlights: ['LLM APIs & JSON Schemas', 'Document RAG & Vector Search', 'Live Deployed AI Capstone'],
    icon: Cpu,
  },
  {
    id: 'PRODUCT_MANAGEMENT',
    category: 'PRODUCT',
    categoryLabel: 'Product Strategy',
    title: 'Product Management',
    summary:
      'Master customer discovery, precision PRD writing, wireframing, engineering collaboration, KPIs, and commercial product launches.',
    duration: '10 Weeks',
    format: 'Live Zoom + Replays',
    level: 'Beginner Friendly',
    tuition: '₦150,000',
    highlights: ['User Discovery & PRDs', 'Agile & Engineering Trade-offs', 'Commercial Launch Dossier'],
    icon: Layers,
  },
  {
    id: 'NO_CODE_WEB_DEVELOPMENT',
    category: 'NO_CODE',
    categoryLabel: 'Visual Development',
    title: 'No-Code Web Development',
    summary:
      'Design and ship responsive commercial websites, authenticated portals, relational databases, and automated payment workflows fast.',
    duration: '10 Weeks',
    format: 'Live Zoom + Replays',
    level: 'Beginner Friendly',
    tuition: '₦150,000',
    highlights: ['Responsive UI & Technical SEO', 'Databases & Member Portals', 'Payments & Webhooks'],
    icon: Blocks,
  },
  {
    id: 'FRONTEND_WEB_DEVELOPMENT',
    category: 'ENGINEERING',
    categoryLabel: 'Engineering',
    title: 'Frontend Web Development',
    summary:
      'Architect fast, accessible, type-safe web interfaces using modern React, TypeScript, Tailwind CSS, and REST API integration.',
    duration: '10 Weeks',
    format: 'Live Zoom + Replays',
    level: 'Beginner to Pro',
    tuition: '₦150,000',
    highlights: ['TypeScript & React Systems', 'API State & Form Validation', 'Mobile-First Performance'],
    icon: Code2,
  },
  {
    id: 'BACKEND_WEB_DEVELOPMENT',
    category: 'ENGINEERING',
    categoryLabel: 'Engineering',
    title: 'Backend Web Development',
    summary:
      'Engineer secure Node.js APIs, normalized PostgreSQL schemas, Argon2 authentication, payment webhooks, and Linux VPS deployments.',
    duration: '10 Weeks',
    format: 'Live Zoom + Replays',
    level: 'Beginner to Pro',
    tuition: '₦150,000',
    highlights: ['Node.js & PostgreSQL Design', 'OWASP Security & Webhooks', 'Linux VPS & Nginx Ops'],
    icon: Database,
  },
];

const CATEGORIES: Array<{ key: CategoryFilter; label: string }> = [
  { key: 'ALL', label: 'All Courses' },
  { key: 'ENGINEERING', label: 'Engineering' },
  { key: 'AI', label: 'AI & Automation' },
  { key: 'PRODUCT', label: 'Product' },
  { key: 'NO_CODE', label: 'No-Code' },
];

const FAQS = [
  {
    q: 'Do I need prior coding experience before enrolling?',
    a: 'Product Management and No-Code Web Development require no prior coding background. Our Engineering and AI tracks start with structured fundamentals, backed by live clinics and weekly mentor reviews.',
  },
  {
    q: 'What does the ₦150,000 tuition cover?',
    a: 'Your tuition covers 10 weeks of live instructor-led classes, permanent access to the Class Replay Vault, weekly individual code or PRD reviews, proctored assessments, and your QR-verified Certificate of Proficiency.',
  },
  {
    q: 'Can I apply a scholarship or discount coupon?',
    a: 'Yes. If you received an ExtremeSolutions scholarship or early-bird coupon code, create your student account and enter the code on the Checkout page for instant tuition adjustment or 100% scholarship activation.',
  },
  {
    q: 'What happens if I miss a live Zoom class?',
    a: 'Every live lecture is recorded in high definition and uploaded to your Student Portal Replay Vault within 12 hours along with slides and project instructions.',
  },
  {
    q: 'How can employers verify my certificate?',
    a: 'Every graduate receives a unique Certificate Serial Number and scannable QR code linked directly to our public verification portal so recruiters can confirm your credential and live capstone project immediately.',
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
    const el = document.getElementById('courses');
    el?.scrollIntoView({ behavior: 'smooth' });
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
      {/* 1. HERO SECTION — TS Academy + Rocket LMS Split Architecture in ExtremeSolutions Palette */}
      <section className="relative overflow-hidden bg-[#0a192f] text-white pt-14 pb-20 md:pt-20 md:pb-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-[1.15fr_0.85fr] gap-12 lg:gap-14 items-center">
            {/* Left: Headline, Search Bar & CTAs */}
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-[#00ff88]/30 bg-[#00ff88]/10 px-3.5 py-1.5 text-xs font-semibold text-[#00ff88]">
                <Award className="w-3.5 h-3.5" />
                Live Practitioner-Led Tech Cohorts
              </div>

              <h1 className="mt-6 text-4xl sm:text-5xl lg:text-[54px] font-bold tracking-tight leading-[1.09] text-white">
                Redefining Practical Tech Learning for Builders Who Ship.
              </h1>

              <p className="mt-5 max-w-xl text-base sm:text-[17px] leading-relaxed text-white/75">
                Launch or accelerate your career in AI Software Development, Product Management, No-Code, Frontend, and Backend Engineering—guided live by practitioners building real production software.
              </p>

              {/* Rocket LMS-Inspired Instant Course Search */}
              <form
                onSubmit={handleHeroSearch}
                className="mt-8 flex flex-col sm:flex-row gap-2.5 max-w-xl bg-white/10 p-1.5 rounded-2xl border border-white/15"
              >
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-white/55 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search courses (e.g. AI, Product, Backend, No-Code)..."
                    className="w-full bg-transparent pl-10 pr-4 py-3 text-sm text-white placeholder:text-white/50 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="rounded-xl bg-[#00ff88] px-6 py-3 text-xs sm:text-sm font-bold text-[#0a192f] hover:bg-[#00cc6a] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Find Course
                </button>
              </form>

              <div className="mt-7 flex flex-wrap items-center gap-4">
                <Link
                  to="/register"
                  className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-xs sm:text-sm font-bold text-[#0a192f] hover:bg-slate-100 transition-colors"
                >
                  Enrol in Cohort
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <a
                  href="#courses"
                  className="inline-flex items-center gap-2 rounded-full border border-white/25 px-6 py-3 text-xs sm:text-sm font-semibold text-white hover:bg-white/10 transition-colors"
                >
                  Explore All Courses
                </a>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-white/70">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-[#00ff88]" />
                  Live Zoom Classes + Replays
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-[#00ff88]" />
                  Weekly Mentor Feedback
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-[#00ff88]" />
                  QR-Verified Certificate
                </span>
              </div>
            </div>

            {/* Right: Creative Interactive LMS Console Preview (Zero Fake Photos) */}
            <div className="rounded-2xl border border-white/15 bg-[#0f2444] p-5 sm:p-6 shadow-2xl">
              <div className="flex items-center justify-between pb-4 border-b border-white/10">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[#00ff88]">
                    Student Learning Console
                  </div>
                  <div className="text-sm font-bold text-white mt-0.5">
                    ExtremeSolutions LMS Workspace
                  </div>
                </div>
                <span className="rounded-full bg-[#00ff88]/15 border border-[#00ff88]/30 px-3 py-1 text-[11px] font-bold text-[#00ff88]">
                  10 Weeks Live
                </span>
              </div>

              {/* Live Session Widget */}
              <div className="mt-4 rounded-xl bg-[#0a192f] border border-white/10 p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-[#1e3a5f] text-[#00ff88] flex items-center justify-center flex-shrink-0">
                    <Video className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-white">Live Architecture Clinic</div>
                    <div className="text-[11px] text-white/60">Zoom Live + HD Replay Vault</div>
                  </div>
                </div>
                <span className="text-[11px] font-semibold text-[#00ff88]">Included</span>
              </div>

              {/* Mini Course Progress & Deliverables */}
              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-[#0a192f] border border-white/10 p-4">
                  <div className="text-[11px] text-white/60">Weekly Deliverables</div>
                  <div className="mt-1 text-lg font-bold text-white">Mentor Graded</div>
                  <div className="mt-2 h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                    <div className="h-full w-4/5 bg-[#00ff88]" />
                  </div>
                </div>
                <div className="rounded-xl bg-[#0a192f] border border-white/10 p-4">
                  <div className="text-[11px] text-white/60">Assessments</div>
                  <div className="mt-1 text-lg font-bold text-white">Proctored Exams</div>
                  <div className="mt-1.5 text-[11px] text-[#00ff88] font-medium">
                    Timed &amp; Auto-Graded
                  </div>
                </div>
              </div>

              {/* Verified Credential Preview Strip */}
              <div className="mt-4 rounded-xl bg-[#1e3a5f]/50 border border-white/10 p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <ShieldCheck className="w-5 h-5 text-[#00ff88] flex-shrink-0" />
                  <div>
                    <div className="text-xs font-bold text-white">Certificate of Proficiency</div>
                    <div className="text-[11px] text-white/65">
                      Unique Serial ID &amp; Public Employer QR Lookup
                    </div>
                  </div>
                </div>
                <Link
                  to="/verify"
                  className="text-xs font-bold text-[#00ff88] hover:underline whitespace-nowrap"
                >
                  Verify
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. TRUST & PLATFORM HIGHLIGHTS BAR (Rocket LMS Style) */}
      <section className="bg-white border-b border-slate-200">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-[#0a192f]/5 text-[#0a192f] flex items-center justify-center flex-shrink-0">
                <BookOpen className="w-5 h-5" />
              </div>
              <div>
                <div className="text-base font-bold text-[#0a192f]">5 Career Tracks</div>
                <div className="text-xs text-slate-500">AI, Product, No-Code &amp; Web</div>
              </div>
            </div>

            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-[#0a192f]/5 text-[#0a192f] flex items-center justify-center flex-shrink-0">
                <PlayCircle className="w-5 h-5" />
              </div>
              <div>
                <div className="text-base font-bold text-[#0a192f]">Live + Replay Vault</div>
                <div className="text-xs text-slate-500">Never miss a single lecture</div>
              </div>
            </div>

            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-[#0a192f]/5 text-[#0a192f] flex items-center justify-center flex-shrink-0">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <div className="text-base font-bold text-[#0a192f]">1-on-1 Reviews</div>
                <div className="text-xs text-slate-500">Direct mentor code &amp; PRD audits</div>
              </div>
            </div>

            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-[#0a192f]/5 text-[#0a192f] flex items-center justify-center flex-shrink-0">
                <Award className="w-5 h-5" />
              </div>
              <div>
                <div className="text-base font-bold text-[#0a192f]">Verified Credentials</div>
                <div className="text-xs text-slate-500">Public QR &amp; serial validation</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. FEATURED COURSES DIRECTORY (TS Academy + Rocket LMS Course Cards Grid) */}
      <section id="courses" className="bg-[#f8fafc] py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[#00994d]">
                Our Programmes
              </span>
              <h2 className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight text-[#0a192f]">
                Explore Career-Ready Courses
              </h2>
              <p className="mt-2 max-w-2xl text-sm sm:text-base text-slate-600">
                Practical, instructor-led cohorts designed to take you from fundamentals to real deployed work.
              </p>
            </div>

            {/* Category Filter Pills */}
            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => setSelectedCategory(cat.key)}
                  className={`rounded-full px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                    selectedCategory === cat.key
                      ? 'bg-[#0a192f] text-white'
                      : 'bg-white border border-slate-200 text-slate-700 hover:border-[#0a192f]'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          {/* Course Cards Grid */}
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredCourses.map((course) => {
              const Icon = course.icon;
              return (
                <article
                  key={course.id}
                  className="group rounded-2xl border border-slate-200 bg-white overflow-hidden flex flex-col justify-between transition-all hover:border-[#1e3a5f] hover:shadow-lg"
                >
                  <div>
                    {/* Visual Card Header Banner (Rocket LMS Thumbnail Style using Brand Palette) */}
                    <div className="bg-[#0a192f] p-6 relative overflow-hidden">
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-full bg-white/10 border border-white/15 px-3 py-1 text-[11px] font-semibold text-[#00ff88]">
                          {course.categoryLabel}
                        </span>
                        <span className="rounded-full bg-[#00ff88] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#0a192f]">
                          Live Cohort
                        </span>
                      </div>

                      <div className="mt-6 flex items-center gap-3.5">
                        <div className="w-12 h-12 rounded-xl bg-[#1e3a5f] text-[#00ff88] flex items-center justify-center flex-shrink-0 border border-white/10">
                          <Icon className="w-6 h-6" />
                        </div>
                        <div>
                          <h3 className="text-lg font-bold text-white leading-snug">
                            {course.title}
                          </h3>
                          <div className="text-xs text-white/65 mt-0.5">{course.level}</div>
                        </div>
                      </div>
                    </div>

                    {/* Card Body */}
                    <div className="p-6">
                      <p className="text-sm text-slate-600 leading-relaxed">{course.summary}</p>

                      {/* Course Meta Row */}
                      <div className="mt-5 flex items-center gap-4 text-xs text-slate-500 pb-5 border-b border-slate-100">
                        <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                          <Clock className="w-3.5 h-3.5 text-[#00994d]" />
                          {course.duration}
                        </span>
                        <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                          <Video className="w-3.5 h-3.5 text-[#00994d]" />
                          {course.format}
                        </span>
                      </div>

                      {/* Key Deliverables */}
                      <ul className="mt-4 space-y-2">
                        {course.highlights.map((h) => (
                          <li key={h} className="flex items-center gap-2 text-xs text-slate-700">
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#00994d] flex-shrink-0" />
                            <span>{h}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {/* Card Footer: Price + Enrol Action */}
                  <div className="px-6 py-4 bg-[#f8fafc] border-t border-slate-100 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
                        Tuition
                      </div>
                      <div className="text-lg font-bold text-[#0a192f]">{course.tuition}</div>
                    </div>
                    <Link
                      to={`/register?track=${course.id}`}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#0a192f] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#1e3a5f] transition-colors"
                    >
                      Enrol Now
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>

          {filteredCourses.length === 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-600">
              No courses matched "{searchQuery}". Clear your search or select "All Courses".
            </div>
          )}
        </div>
      </section>

      {/* 4. WHY CHOOSE EXTREMESOLUTIONS ACADEMY (TS Academy Benefits Grid) */}
      <section id="why-us" className="bg-white py-20 border-t border-slate-200">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mx-auto text-center mb-14">
            <span className="text-xs font-bold uppercase tracking-wider text-[#00994d]">
              Why Choose Us
            </span>
            <h2 className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight text-[#0a192f]">
              Built for Real Career Outcomes
            </h2>
            <p className="mt-3 text-sm sm:text-base text-slate-600">
              Every detail of our LMS and curriculum is engineered to turn consistent effort into verifiable, job-ready proof.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                icon: Video,
                title: 'Practitioner-Led Live Classes',
                body: 'Learn directly from engineers and product operators building live production platforms—not recycled video playlists.',
              },
              {
                icon: BookOpen,
                title: 'Weekly Reviewed Projects',
                body: 'Submit GitHub repos, live deployments, or PRDs every week and receive direct written feedback and revision coaching.',
              },
              {
                icon: ShieldCheck,
                title: 'Proctored Skill Checkpoints',
                body: 'Timed assessments inside our dedicated exam workspace verify genuine individual mastery before graduation.',
              },
              {
                icon: Award,
                title: 'QR-Verified Certification',
                body: 'Graduate with an official serial-authenticated Certificate of Proficiency that employers can verify online in seconds.',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-2xl border border-slate-200 bg-[#f8fafc] p-6"
                >
                  <div className="w-11 h-11 rounded-xl bg-[#0a192f] text-[#00ff88] flex items-center justify-center mb-5">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-bold text-[#0a192f]">{item.title}</h3>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">{item.body}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5. HOW IT WORKS (4-Step Learning Roadmap) */}
      <section id="how-it-works" className="bg-[#0a192f] text-white py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-12">
            <span className="text-xs font-bold uppercase tracking-wider text-[#00ff88]">
              Your Learning Journey
            </span>
            <h2 className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight">
              From Registration to Verified Graduate in 4 Clear Steps
            </h2>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                num: '01',
                title: 'Choose Track & Enrol',
                desc: 'Create your student account, apply any scholarship coupon, and settle tuition securely via Card, Bank Transfer, or USSD.',
              },
              {
                num: '02',
                title: 'Join Live Classes & Replays',
                desc: 'Attend live evening Zoom classes and access HD recordings, slides, and reference notes anytime inside your portal.',
              },
              {
                num: '03',
                title: 'Ship Weekly Deliverables',
                desc: 'Complete graded weekly builds and pass proctored checkpoints with direct written guidance from your mentor.',
              },
              {
                num: '04',
                title: 'Graduate & Verify',
                desc: 'Defend your live capstone project and unlock your print-ready, QR-authenticated Certificate of Proficiency.',
              },
            ].map((step) => (
              <div
                key={step.num}
                className="rounded-2xl border border-white/10 bg-[#0f2444] p-6"
              >
                <div className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-[#00ff88] text-[#0a192f] font-bold text-xs mb-4">
                  {step.num}
                </div>
                <h3 className="text-base font-bold text-white">{step.title}</h3>
                <p className="mt-2 text-sm text-white/70 leading-relaxed">{step.desc}</p>
              </div>
            ))}
          </div>

          {/* Scholarship & Coupon Callout Banner (TS Academy Style) */}
          <div className="mt-12 rounded-2xl border border-[#00ff88]/25 bg-[#1e3a5f]/40 p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-start gap-4">
              <div className="w-11 h-11 rounded-xl bg-[#00ff88]/15 text-[#00ff88] flex items-center justify-center flex-shrink-0">
                <Tag className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-white">
                  Have a Scholarship or Discount Coupon Code?
                </h3>
                <p className="mt-1 text-sm text-white/75 max-w-xl">
                  Apply your official ExtremeSolutions coupon code directly on the checkout page for instant tuition discounts or 100% scholarship activation.
                </p>
              </div>
            </div>
            <Link
              to="/register"
              className="inline-flex items-center justify-center gap-2 rounded-full bg-[#00ff88] px-6 py-3 text-xs sm:text-sm font-bold text-[#0a192f] hover:bg-[#00cc6a] transition-colors whitespace-nowrap"
            >
              Redeem at Enrollment
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* 6. FAQ + PUBLIC CREDENTIAL VERIFICATION */}
      <section id="faq" className="bg-white py-20 border-t border-slate-200">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-[1.2fr_0.8fr] gap-12 items-start">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[#00994d]">
                Frequently Asked Questions
              </span>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-[#0a192f]">
                Answers Before You Enrol
              </h2>

              <div className="mt-8 space-y-3">
                {FAQS.map((item, idx) => {
                  const isOpen = openFaq === idx;
                  return (
                    <div
                      key={idx}
                      className="rounded-xl border border-slate-200 bg-[#f8fafc] overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() => setOpenFaq(isOpen ? null : idx)}
                        className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 cursor-pointer"
                      >
                        <span className="text-sm sm:text-base font-bold text-[#0a192f]">
                          {item.q}
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 text-slate-500 flex-shrink-0 transition-transform ${
                            isOpen ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      {isOpen && (
                        <div className="px-5 pb-4 text-sm text-slate-600 leading-relaxed border-t border-slate-200/70 pt-3">
                          {item.a}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Instant Employer Credential Verification Card */}
            <div className="rounded-2xl border border-slate-200 bg-[#0a192f] text-white p-7 sm:p-8">
              <div className="w-11 h-11 rounded-xl bg-[#00ff88]/15 text-[#00ff88] flex items-center justify-center mb-5">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h3 className="text-xl font-bold text-white">Verify a Graduate Certificate</h3>
              <p className="mt-2 text-sm text-white/70 leading-relaxed">
                Employers and recruiters can verify any ExtremeSolutions Academy certificate instantly using its unique Serial ID.
              </p>

              <form onSubmit={handleVerify} className="mt-6 space-y-3">
                <input
                  type="text"
                  value={verifySerial}
                  onChange={(e) => setVerifySerial(e.target.value)}
                  placeholder="Enter Serial ID (e.g. ES-WD-2027-001)"
                  className="w-full rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-xs font-mono uppercase text-white placeholder:text-white/45 focus:border-[#00ff88] focus:outline-none"
                />
                <button
                  type="submit"
                  className="w-full rounded-xl bg-[#00ff88] px-5 py-3 text-xs font-bold text-[#0a192f] hover:bg-[#00cc6a] transition-colors cursor-pointer"
                >
                  Verify Credential
                </button>
              </form>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
