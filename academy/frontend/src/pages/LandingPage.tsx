import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, ChevronDown } from 'lucide-react';

const FAQS = [
  {
    q: 'Who is eligible to apply for Cohort 01?',
    a: 'Admission is open to committed beginners, career transitioners, and junior practitioners. Candidates must have access to a personal laptop, reliable internet connectivity for live sessions, and the discipline to dedicate 10 to 12 hours weekly to coursework and builds.',
  },
  {
    q: 'What does the ₦150,000 tuition fee cover?',
    a: 'Tuition covers full access to all 10 weeks of live instruction, the on-demand lecture replay archive, weekly individual code or PRD reviews, proctored assessments, and official certificate issuance with permanent public verification.',
  },
  {
    q: 'How are missed live sessions handled?',
    a: 'All live sessions are recorded and uploaded to the Student Portal within 12 hours alongside lecture slides and reference repositories so candidates experiencing power or network interruptions never fall behind.',
  },
  {
    q: 'How do employers verify my ExtremeSolutions certificate?',
    a: 'Every issued certificate carries a unique serial identifier and QR code linked to academy.extremesolutions.com.ng/verify. Any recruiter or organization can confirm your identity, track, completion date, and capstone URL instantaneously.',
  },
];

export const LandingPage: React.FC = () => {
  const navigate = useNavigate();
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [serialInput, setSerialInput] = useState('');

  const handleVerifySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = serialInput.trim().toUpperCase();
    if (!clean) {
      navigate('/verify');
      return;
    }
    navigate(`/verify/${encodeURIComponent(clean)}`);
  };

  return (
    <div className="bg-white text-[#0A0D12]">
      {/* 2. Hero Section — Asymmetric 2-Column Swiss-Institutional Editorial Split */}
      <section className="bg-white border-b border-[#E2E8F0]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 md:py-24">
          <div className="grid lg:grid-cols-[1.25fr_0.95fr] gap-12 lg:gap-16 items-start">
            {/* Left Editorial Column */}
            <div>
              <p className="font-meta text-[11px] font-semibold text-[#475569]">
                EXECUTIVE &amp; APPLIED TECHNICAL EDUCATION
              </p>

              <h1 className="font-editorial mt-5 text-4xl sm:text-5xl lg:text-[56px] font-medium tracking-[-0.02em] leading-[1.08] text-[#0A0D12]">
                Rigorous Engineering and Product Leadership for Builders Who Ship.
              </h1>

              <p className="mt-6 max-w-[65ch] text-base leading-[1.65] text-[#475569]">
                ExtremeSolutions Academy bridges the gap between theoretical instruction and production reality. Through live, faculty-led online cohorts in Full-Stack Web Engineering and Product Management, candidates master systems architecture, commercial product discovery, and live deployment—graduating with verified credentials and production-grade work.
              </p>

              <div className="mt-9 flex flex-wrap items-center gap-3.5">
                <Link
                  to="/register"
                  className="inline-flex items-center gap-2 bg-[#0A0D12] px-6 py-3.5 text-xs sm:text-sm font-semibold text-white hover:bg-[#1E293B] transition-colors"
                >
                  Enrol in Cohort 01 — ₦150,000
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <a
                  href="#programmes"
                  className="inline-flex items-center border border-[#CBD5E1] bg-white px-6 py-3.5 text-xs sm:text-sm font-semibold text-[#0A0D12] hover:border-[#0A0D12] transition-colors"
                >
                  Inspect Curriculum
                </a>
              </div>
            </div>

            {/* Right Column: Structured Cohort Ledger Box (1px hairline border) */}
            <aside className="border border-[#CBD5E1] bg-[#F8FAFC]">
              <div className="px-6 py-3.5 border-b border-[#CBD5E1] bg-[#0A0D12] text-white flex items-center justify-between">
                <span className="font-meta text-[11px] font-semibold">COHORT 01 LEDGER</span>
                <span className="font-meta text-[10px] text-[#00ff88]">ADMISSIONS OPEN</span>
              </div>

              <dl className="divide-y divide-[#E2E8F0]">
                <div className="px-6 py-4">
                  <dt className="font-meta text-[10px] font-semibold text-[#475569]">
                    INTAKE SCHEDULE
                  </dt>
                  <dd className="mt-1 text-sm font-semibold text-[#0A0D12]">
                    Cohort 01 — Q1 2027
                  </dd>
                </div>

                <div className="px-6 py-4">
                  <dt className="font-meta text-[10px] font-semibold text-[#475569]">
                    DELIVERY FORMAT
                  </dt>
                  <dd className="mt-1 text-sm font-semibold text-[#0A0D12]">
                    Live Online Lectures + Weekly Code &amp; PRD Reviews
                  </dd>
                </div>

                <div className="px-6 py-4">
                  <dt className="font-meta text-[10px] font-semibold text-[#475569]">
                    DURATION
                  </dt>
                  <dd className="mt-1 text-sm font-semibold text-[#0A0D12]">
                    10 Weeks Intensive
                  </dd>
                </div>

                <div className="px-6 py-4">
                  <dt className="font-meta text-[10px] font-semibold text-[#475569]">
                    TUITION FEE
                  </dt>
                  <dd className="mt-1 text-sm font-semibold text-[#0A0D12]">
                    ₦150,000 (Inclusive of Assessment &amp; Certification)
                  </dd>
                </div>

                <div className="px-6 py-4">
                  <dt className="font-meta text-[10px] font-semibold text-[#475569]">
                    CREDENTIAL
                  </dt>
                  <dd className="mt-1 text-sm font-semibold text-[#0A0D12]">
                    Verified Certificate of Proficiency (QR &amp; Serial Authenticated)
                  </dd>
                </div>
              </dl>
            </aside>
          </div>
        </div>
      </section>

      {/* 3. The Institutional Mandate — 3-Column 1px Hairline Grid */}
      <section className="bg-[#F8FAFC] border-b border-[#E2E8F0]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 md:py-24">
          <div className="max-w-3xl mb-12">
            <p className="font-meta text-[11px] font-semibold text-[#475569]">
              THE INSTITUTIONAL MANDATE
            </p>
            <h2 className="font-editorial mt-3 text-3xl sm:text-4xl font-medium tracking-[-0.02em] text-[#0A0D12]">
              Built on Production Standards, Not Tutorial Shortcuts.
            </h2>
          </div>

          <div className="grid md:grid-cols-3 border-t border-l border-[#E2E8F0] bg-white">
            <div className="p-8 border-r border-b border-[#E2E8F0]">
              <div className="font-meta text-[11px] font-semibold text-[#1E3A5F]">01</div>
              <h3 className="mt-3 text-lg font-semibold text-[#0A0D12]">
                Practitioner-Led Instruction
              </h3>
              <p className="mt-3 text-sm leading-[1.65] text-[#475569]">
                Every lecture and architectural review is led directly by active systems engineers and product operators building live commercial software—never outsourced teaching assistants.
              </p>
            </div>

            <div className="p-8 border-r border-b border-[#E2E8F0]">
              <div className="font-meta text-[11px] font-semibold text-[#1E3A5F]">02</div>
              <h3 className="mt-3 text-lg font-semibold text-[#0A0D12]">
                Mandatory Capstone Proof
              </h3>
              <p className="mt-3 text-sm leading-[1.65] text-[#475569]">
                Certificates are never awarded for passive attendance. Graduation requires passing timed, proctored assessments and shipping a live, production-deployed web system or full product specification.
              </p>
            </div>

            <div className="p-8 border-r border-b border-[#E2E8F0]">
              <div className="font-meta text-[11px] font-semibold text-[#1E3A5F]">03</div>
              <h3 className="mt-3 text-lg font-semibold text-[#0A0D12]">
                Verifiable Institutional Credentials
              </h3>
              <p className="mt-3 text-sm leading-[1.65] text-[#475569]">
                Each graduate receives an encrypted serial ID and public verification dossier hosted on academy.extremesolutions.com.ng, allowing employers to inspect both the credential and the candidate's capstone deliverable.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Academic Programmes — Two Structured Track Prospectuses */}
      <section id="programmes" className="bg-white border-b border-[#E2E8F0]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 md:py-24">
          <div className="max-w-3xl mb-14">
            <p className="font-meta text-[11px] font-semibold text-[#475569]">
              ACADEMIC PROSPECTUS
            </p>
            <h2 className="font-editorial mt-3 text-3xl sm:text-4xl font-medium tracking-[-0.02em] text-[#0A0D12]">
              Cohort 01 Academic Tracks
            </h2>
            <p className="mt-4 max-w-[65ch] text-base leading-[1.65] text-[#475569]">
              Select one specialized track. Both programmes run for 10 weeks with mandatory weekly deliverables, live technical clinics, and formal final evaluation.
            </p>
          </div>

          <div className="space-y-12">
            {/* Track A */}
            <article className="border border-[#CBD5E1] bg-white">
              <div className="px-6 sm:px-8 py-4 border-b border-[#E2E8F0] bg-[#F8FAFC] flex flex-wrap items-center justify-between gap-2">
                <span className="font-meta text-[11px] font-semibold text-[#0F172A]">
                  PROG-01 // FULL-STACK WEB ENGINEERING
                </span>
                <span className="font-meta text-[11px] text-[#475569]">10 WEEKS INTENSIVE</span>
              </div>

              <div className="grid lg:grid-cols-[1fr_1.15fr] divide-y lg:divide-y-0 lg:divide-x divide-[#E2E8F0]">
                <div className="p-6 sm:p-8 flex flex-col justify-between">
                  <div>
                    <h3 className="font-editorial text-2xl sm:text-3xl font-medium text-[#0A0D12] leading-snug">
                      Applied Full-Stack Web Development &amp; Systems Deployment
                    </h3>
                    <p className="mt-4 max-w-[65ch] text-sm sm:text-[15px] leading-[1.65] text-[#475569]">
                      Designed for aspiring and junior developers ready to move beyond isolated syntax into production software engineering. Candidates learn to architect relational databases, build type-safe backend APIs, implement authentication and payment webhooks, and deploy applications onto live Linux servers.
                    </p>

                    <div className="mt-6 pt-6 border-t border-[#E2E8F0]">
                      <div className="font-meta text-[10px] font-semibold text-[#475569]">
                        GRADUATION REQUIREMENT
                      </div>
                      <p className="mt-2 text-sm leading-[1.65] text-[#0A0D12]">
                        A live, database-backed web application deployed on a custom domain with authentication, clean Git history, and documented system architecture.
                      </p>
                    </div>
                  </div>

                  <div className="mt-8 pt-6 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <div className="font-meta text-[10px] text-[#475569]">TUITION</div>
                      <div className="text-xl font-bold text-[#0A0D12]">₦150,000</div>
                    </div>
                    <Link
                      to="/register?track=BACKEND_WEB_DEVELOPMENT"
                      className="inline-flex items-center gap-2 bg-[#0A0D12] px-5 py-3 text-xs font-semibold text-white hover:bg-[#1E293B] transition-colors"
                    >
                      Enrol in Web Engineering
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>

                <div className="p-6 sm:p-8 bg-[#F8FAFC]">
                  <div className="font-meta text-[11px] font-semibold text-[#0F172A] mb-4">
                    CORE MODULES (WEEKS 1–10)
                  </div>
                  <dl className="divide-y divide-[#E2E8F0] border-t border-b border-[#E2E8F0]">
                    {[
                      [
                        'Weeks 01–02',
                        'Modern TypeScript, Semantic Architecture & Version Control Workflows (Git/GitHub)',
                      ],
                      [
                        'Weeks 03–04',
                        'Frontend Engineering, State Architecture & Responsive Interface Systems',
                      ],
                      [
                        'Weeks 05–06',
                        'Backend Systems with Node.js, RESTful API Design & Input Validation',
                      ],
                      [
                        'Weeks 07–08',
                        'Relational Database Design (PostgreSQL/MySQL), Indexing & Query Optimization',
                      ],
                      [
                        'Weeks 09–10',
                        'Application Security (OWASP), Payment Integration, Linux VPS Deployment & Capstone Defense',
                      ],
                    ].map(([weeks, desc]) => (
                      <div key={weeks} className="py-3.5 grid sm:grid-cols-[120px_1fr] gap-2 sm:gap-4">
                        <dt className="font-meta text-[11px] font-semibold text-[#1E3A5F]">
                          {weeks}
                        </dt>
                        <dd className="text-sm leading-[1.6] text-[#0F172A]">{desc}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </div>
            </article>

            {/* Track B */}
            <article className="border border-[#CBD5E1] bg-white">
              <div className="px-6 sm:px-8 py-4 border-b border-[#E2E8F0] bg-[#F8FAFC] flex flex-wrap items-center justify-between gap-2">
                <span className="font-meta text-[11px] font-semibold text-[#0F172A]">
                  PROG-02 // COMMERCIAL PRODUCT MANAGEMENT
                </span>
                <span className="font-meta text-[11px] text-[#475569]">10 WEEKS INTENSIVE</span>
              </div>

              <div className="grid lg:grid-cols-[1fr_1.15fr] divide-y lg:divide-y-0 lg:divide-x divide-[#E2E8F0]">
                <div className="p-6 sm:p-8 flex flex-col justify-between">
                  <div>
                    <h3 className="font-editorial text-2xl sm:text-3xl font-medium text-[#0A0D12] leading-snug">
                      Product Management, Discovery &amp; Go-To-Market Execution
                    </h3>
                    <p className="mt-4 max-w-[65ch] text-sm sm:text-[15px] leading-[1.65] text-[#475569]">
                      Structured for analytical problem-solvers, founders, and aspiring product managers. Candidates learn to validate market demand, write unambiguous Product Requirements Documents (PRDs), collaborate with engineering teams, define measurable KPIs, and execute disciplined product launches.
                    </p>

                    <div className="mt-6 pt-6 border-t border-[#E2E8F0]">
                      <div className="font-meta text-[10px] font-semibold text-[#475569]">
                        GRADUATION REQUIREMENT
                      </div>
                      <p className="mt-2 text-sm leading-[1.65] text-[#0A0D12]">
                        A complete Commercial Product Dossier containing validated user research, a production-ready PRD, interactive prototype, and a 90-day acquisition plan.
                      </p>
                    </div>
                  </div>

                  <div className="mt-8 pt-6 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <div className="font-meta text-[10px] text-[#475569]">TUITION</div>
                      <div className="text-xl font-bold text-[#0A0D12]">₦150,000</div>
                    </div>
                    <Link
                      to="/register?track=PRODUCT_MANAGEMENT"
                      className="inline-flex items-center gap-2 bg-[#0A0D12] px-5 py-3 text-xs font-semibold text-white hover:bg-[#1E293B] transition-colors"
                    >
                      Enrol in Product Management
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>

                <div className="p-6 sm:p-8 bg-[#F8FAFC]">
                  <div className="font-meta text-[11px] font-semibold text-[#0F172A] mb-4">
                    CORE MODULES (WEEKS 1–10)
                  </div>
                  <dl className="divide-y divide-[#E2E8F0] border-t border-b border-[#E2E8F0]">
                    {[
                      [
                        'Weeks 01–02',
                        'Problem Discovery, Customer Interviews & Market Opportunity Sizing',
                      ],
                      [
                        'Weeks 03–04',
                        'Writing Precision PRDs, User Stories, Edge-Case Mapping & Acceptance Criteria',
                      ],
                      [
                        'Weeks 05–06',
                        'Information Architecture, User Flows & Low-to-High Fidelity Wireframing',
                      ],
                      [
                        'Weeks 07–08',
                        'Agile Execution, Engineering Trade-offs, Backlog Prioritization & QA Management',
                      ],
                      [
                        'Weeks 09–10',
                        'Product Analytics (OKRs/KPIs), Distribution Strategy & Capstone Product Defense',
                      ],
                    ].map(([weeks, desc]) => (
                      <div key={weeks} className="py-3.5 grid sm:grid-cols-[120px_1fr] gap-2 sm:gap-4">
                        <dt className="font-meta text-[11px] font-semibold text-[#1E3A5F]">
                          {weeks}
                        </dt>
                        <dd className="text-sm leading-[1.6] text-[#0F172A]">{desc}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* 5. The Academic Rhythm & Governance — 4-Step Horizontal Ledger */}
      <section id="methodology" className="bg-[#0A0D12] text-white border-b border-[#1E293B]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 md:py-24">
          <div className="max-w-3xl mb-12">
            <p className="font-meta text-[11px] font-semibold text-[#00ff88]">
              GOVERNANCE &amp; METHODOLOGY
            </p>
            <h2 className="font-editorial mt-3 text-3xl sm:text-4xl font-medium tracking-[-0.02em] text-white">
              The Weekly Academic Cadence
            </h2>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 border-t border-l border-[#1E293B]">
            {[
              {
                code: '01 // Live Lectures & Architecture Clinics',
                body: 'Interactive instructor-led sessions held via Zoom, recorded in high definition and archived immediately in your student vault for offline review.',
              },
              {
                code: '02 // Weekly Applied Deliverables',
                body: 'Every module concludes with a graded repository submission or product specification reviewed directly by faculty with written technical feedback.',
              },
              {
                code: '03 // Proctored Timed Assessments',
                body: 'Periodic examinations conducted inside our browser-locked assessment environment to verify genuine individual mastery.',
              },
              {
                code: '04 // Capstone Defense & Certification',
                body: 'Final submission of your deployed product or case study before the review board, unlocking your verifiable ExtremeSolutions credential.',
              },
            ].map((step) => (
              <div key={step.code} className="p-7 border-r border-b border-[#1E293B]">
                <h3 className="font-meta text-[11px] font-semibold text-[#00ff88] leading-relaxed">
                  {step.code}
                </h3>
                <p className="mt-4 text-sm leading-[1.65] text-[#CBD5E1]">{step.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6. Admissions, Tuition & Verification FAQ */}
      <section id="admissions" className="bg-white border-b border-[#E2E8F0]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 md:py-24">
          <div className="grid lg:grid-cols-[0.9fr_1.4fr] gap-12 items-start">
            <div>
              <p className="font-meta text-[11px] font-semibold text-[#475569]">
                ADMISSIONS &amp; FEES
              </p>
              <h2 className="font-editorial mt-3 text-3xl sm:text-4xl font-medium tracking-[-0.02em] text-[#0A0D12]">
                Admissions, Tuition &amp; Verification FAQ
              </h2>
              <p className="mt-4 text-sm leading-[1.65] text-[#475569]">
                For corporate sponsorships or direct admissions enquiries, write to{' '}
                <a
                  href="mailto:academy@extremesolutions.com.ng"
                  className="font-medium text-[#0A0D12] underline underline-offset-4"
                >
                  academy@extremesolutions.com.ng
                </a>
                .
              </p>
            </div>

            <div className="border-t border-[#E2E8F0] divide-y divide-[#E2E8F0]">
              {FAQS.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div key={idx} className="py-5">
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      className="w-full text-left flex items-center justify-between gap-6 cursor-pointer"
                    >
                      <span className="text-base font-semibold text-[#0A0D12]">{item.q}</span>
                      <ChevronDown
                        className={`w-4 h-4 text-[#475569] flex-shrink-0 transition-transform ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <p className="mt-3 max-w-[65ch] text-sm leading-[1.65] text-[#475569]">
                        {item.a}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 7. Public Credential Verification Strip */}
      <section className="bg-[#F8FAFC]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14 md:py-16">
          <div className="border border-[#CBD5E1] bg-white p-6 sm:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
            <div className="max-w-xl">
              <p className="font-meta text-[10px] font-semibold text-[#475569]">
                PUBLIC CREDENTIAL REGISTRY
              </p>
              <h2 className="font-editorial mt-2 text-2xl sm:text-3xl font-medium text-[#0A0D12]">
                Verify an ExtremeSolutions Credential
              </h2>
              <p className="mt-2 text-sm leading-[1.65] text-[#475569]">
                Enter a graduate's Certificate Serial Number (e.g., ES-WD-2027-001) to validate authenticity.
              </p>
            </div>

            <form
              onSubmit={handleVerifySubmit}
              className="flex flex-col sm:flex-row gap-3 w-full lg:w-auto"
            >
              <input
                type="text"
                value={serialInput}
                onChange={(e) => setSerialInput(e.target.value)}
                placeholder="Serial Number"
                aria-label="Certificate Serial Number"
                className="font-mono text-xs uppercase border border-[#CBD5E1] bg-white px-4 py-3 text-[#0A0D12] sm:w-64 focus:border-[#0A0D12] focus:outline-none"
              />
              <button
                type="submit"
                className="bg-[#0A0D12] px-6 py-3 text-xs font-semibold text-white hover:bg-[#1E293B] transition-colors whitespace-nowrap cursor-pointer"
              >
                Verify Record
              </button>
            </form>
          </div>
        </div>
      </section>
    </div>
  );
};
