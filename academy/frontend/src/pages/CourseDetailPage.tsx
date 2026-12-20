import React from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  GraduationCap,
  MessageSquare,
  Star,
  Users,
} from 'lucide-react';
import { getProgrammeBySlug } from '../data/programmes';
import { RevealSection } from '../components/RevealSection';
import { SeoHead } from '../components/SeoHead';

export const CourseDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const programme = getProgrammeBySlug(slug);

  if (!programme) {
    return <Navigate to="/programmes" replace />;
  }

  const Icon = programme.icon;

  return (
    <div className="bg-white text-[#0a192f]">
      <SeoHead
        title={`${programme.title} | ExtremeSolutions Academy`}
        description={`${programme.overview} Level: ${programme.level}. ${programme.duration} with daily tutor check-ins.`}
        path={`/programmes/${programme.slug}`}
        jsonLd={[
          {
            '@context': 'https://schema.org',
            '@type': 'Course',
            name: programme.title,
            description: programme.overview,
            educationalLevel: programme.level,
            provider: {
              '@type': 'Organization',
              name: 'ExtremeSolutions Academy',
              sameAs: 'https://academy.extremesolutions.com.ng',
            },
            hasCourseInstance: {
              '@type': 'CourseInstance',
              courseMode: 'online',
              courseWorkload: 'P10W',
            },
            offers: {
              '@type': 'Offer',
              price: '150000',
              priceCurrency: 'NGN',
              availability: 'https://schema.org/InStock',
              url: `https://academy.extremesolutions.com.ng/register?track=${programme.id}`,
            },
          },
          {
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://academy.extremesolutions.com.ng/' },
              { '@type': 'ListItem', position: 2, name: 'Programmes', item: 'https://academy.extremesolutions.com.ng/programmes' },
              { '@type': 'ListItem', position: 3, name: programme.title, item: `https://academy.extremesolutions.com.ng/programmes/${programme.slug}` },
            ],
          },
        ]}
      />
      {/* Hero Header */}
      <section className="relative overflow-hidden bg-white pt-12 pb-16 border-b border-slate-100">
        <div className="framer-grid-bg absolute inset-0 pointer-events-none" aria-hidden="true" />
        <div className="relative z-10 mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <Link
            to="/programmes"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-[#0a192f] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Programmes
          </Link>

          <div className="mt-6 flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-[#0a192f] text-[#00ff88] flex items-center justify-center flex-shrink-0">
              <Icon className="w-7 h-7" />
            </div>
            <div>
              <h1 className="animate-fade-up text-3xl sm:text-5xl font-extrabold tracking-tight text-[#0a192f]">
                {programme.title}
              </h1>
            </div>
          </div>

          <p className="animate-fade-up-1 mt-6 max-w-3xl text-base sm:text-lg text-slate-600 leading-relaxed">
            {programme.overview}
          </p>

          {/* Key Metadata Row: Level, Duration, Daily Tutor Check-Ins */}
          <div className="animate-fade-up-2 mt-8 grid sm:grid-cols-3 gap-4">
            <div className="rounded-2xl border border-slate-200/80 bg-[#f8fafc] p-4 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#00994d]/10 text-[#00994d] flex items-center justify-center flex-shrink-0">
                <GraduationCap className="w-5 h-5" />
              </div>
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Course Level
                </div>
                <div className="text-sm font-bold text-[#0a192f]">{programme.level}</div>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-[#f8fafc] p-4 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#00994d]/10 text-[#00994d] flex items-center justify-center flex-shrink-0">
                <Clock className="w-5 h-5" />
              </div>
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Duration
                </div>
                <div className="text-sm font-bold text-[#0a192f]">{programme.duration}</div>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-[#f8fafc] p-4 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#00994d]/10 text-[#00994d] flex items-center justify-center flex-shrink-0">
                <MessageSquare className="w-5 h-5" />
              </div>
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Tutor Accountability
                </div>
                <div className="text-sm font-bold text-[#0a192f]">Checked Daily by Tutors</div>
              </div>
            </div>
          </div>

          <div className="animate-fade-up-3 mt-8 flex flex-wrap items-center gap-3.5">
            <Link
              to={`/register?track=${programme.id}`}
              className="inline-flex items-center gap-2 rounded-full bg-[#0a192f] px-8 py-3.5 text-sm font-semibold text-white hover:bg-[#00994d] transition-colors"
            >
              Apply for {programme.title}
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/pricing"
              className="rounded-full border border-slate-300 bg-white px-7 py-3.5 text-sm font-semibold text-[#0a192f] hover:border-[#0a192f] transition-colors"
            >
              View Tuition &amp; Scholarships
            </Link>
          </div>
        </div>
      </section>

      {/* Who Can Take This Course + Curriculum */}
      <section className="py-16 md:py-20 bg-white">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 grid md:grid-cols-2 gap-8">
          <RevealSection>
            <div className="rounded-3xl border border-slate-200/80 bg-[#f8fafc] p-7 sm:p-8 h-full">
              <div className="flex items-center gap-2.5 text-xs font-bold uppercase tracking-wider text-[#00994d]">
                <Users className="w-4 h-4" />
                Who Can Take This Course
              </div>
              <h2 className="mt-2 text-2xl font-bold text-[#0a192f]">Ideal Candidates</h2>
              <ul className="mt-6 space-y-3.5">
                {programme.whoCanTake.map((item) => (
                  <li key={item} className="flex items-start gap-3 text-sm text-slate-700 leading-relaxed">
                    <Check className="w-4 h-4 text-[#00994d] flex-shrink-0 mt-1" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </RevealSection>

          <RevealSection delayMs={100}>
            <div className="rounded-3xl border border-slate-200/80 bg-white p-7 sm:p-8 h-full shadow-xs">
              <div className="text-xs font-bold uppercase tracking-wider text-[#00994d]">
                Core Syllabus
              </div>
              <h2 className="mt-2 text-2xl font-bold text-[#0a192f]">What You Will Master</h2>
              <ol className="mt-6 space-y-4">
                {programme.curriculum.map((mod, idx) => (
                  <li key={mod} className="flex items-start gap-3.5 text-sm text-slate-700 leading-relaxed">
                    <span className="font-mono text-xs font-bold text-[#00994d] pt-0.5">
                      0{idx + 1}
                    </span>
                    <span>{mod}</span>
                  </li>
                ))}
              </ol>
            </div>
          </RevealSection>
        </div>
      </section>

      {/* Course Reviews */}
      <section className="py-16 md:py-20 bg-[#f8fafc] border-t border-slate-100">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <RevealSection className="mb-10">
            <div className="text-xs font-bold uppercase tracking-wider text-[#00994d]">
              Student Feedback
            </div>
            <h2 className="mt-2 text-2xl sm:text-3xl font-extrabold text-[#0a192f]">
              Course Reviews
            </h2>
          </RevealSection>

          {programme.reviews.length > 0 ? (
            <div className="grid md:grid-cols-2 gap-6">
              {programme.reviews.map((rev, idx) => (
                <RevealSection key={rev.name} delayMs={idx * 90}>
                  <div className="rounded-3xl border border-slate-200/80 bg-white p-7 h-full flex flex-col justify-between">
                    <div>
                      <div className="flex items-center gap-1 text-[#00994d]">
                        {Array.from({ length: rev.rating }).map((_, i) => (
                          <Star key={i} className="w-4 h-4 fill-current" />
                        ))}
                      </div>
                      <p className="mt-4 text-sm sm:text-base text-slate-700 leading-relaxed">
                        "{rev.comment}"
                      </p>
                    </div>
                    <div className="mt-6 pt-4 border-t border-slate-100">
                      <div className="text-sm font-bold text-[#0a192f]">{rev.name}</div>
                      <div className="text-xs text-slate-500">{rev.role}</div>
                    </div>
                  </div>
                </RevealSection>
              ))}
            </div>
          ) : (
            <RevealSection>
              <div className="rounded-3xl border border-slate-200/80 bg-white p-8 sm:p-10 text-center">
                <div className="text-base font-bold text-[#0a192f]">No feedback yet</div>
                <p className="mt-2 text-sm text-slate-500 max-w-md mx-auto">
                  Verified reviews from cohort graduates will appear here once evaluations are submitted.
                </p>
              </div>
            </RevealSection>
          )}

          <RevealSection delayMs={120} className="mt-14 rounded-3xl bg-[#0a192f] p-8 sm:p-10 text-center text-white">
            <h2 className="text-2xl sm:text-3xl font-extrabold">
              Ready to Join {programme.title}?
            </h2>
            <p className="mt-2.5 text-sm text-white/75 max-w-xl mx-auto">
              Your selected track will be automatically pre-filled when you proceed to enrolment.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3.5">
              <Link
                to={`/register?track=${programme.id}`}
                className="inline-flex items-center gap-2 rounded-full bg-[#00ff88] px-8 py-3.5 text-sm font-bold text-[#0a192f] hover:bg-[#00cc6a] transition-colors"
              >
                Enrol in {programme.title}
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
