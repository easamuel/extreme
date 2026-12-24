import React from 'react';
import { Link } from 'react-router-dom';
import { Mail, MessageCircle } from 'lucide-react';
import { SeoHead } from '../components/SeoHead';

const PARTNERSHIP_TYPES = [
  {
    title: 'Scholarship Sponsors',
    body: 'Sponsor full or partial tuition for committed learners who want to enrol in a cohort. You can fund individual seats or a targeted group of learners through our official platform scholarship codes.',
  },
  {
    title: 'Hiring Partners',
    body: 'Connect with learners who have worked through structured weekly builds and tutor reviews across software, AI, no-code and product tracks. Reach out to share open junior, internship or project roles with our Academy team.',
  },
  {
    title: 'Real-World Project Partners',
    body: 'Share a real operational or product problem from your business, and our learners will work on practical solutions as part of their training. Your team gets fresh technical thinking while learners practise on genuine problems instead of textbook exercises.',
  },
  {
    title: 'Corporate Team Training',
    body: 'Train your staff in practical AI workflows, automation, modern web development or product management through structured, live mentor-led sessions tailored to the skills your team needs.',
  },
  {
    title: 'Community and Media Partners',
    body: 'Collaborate with us on workshops, campus sessions, tech community events, scholarships or educational stories that help more young builders find a clear path into tech.',
  },
];

export const PartnersPage: React.FC = () => {
  return (
    <div className="bg-white text-[#0a192f]">
      <SeoHead
        title="Partner With Us | ExtremeSolutions Academy"
        description="Partner with ExtremeSolutions Academy through scholarships, hiring, real-world projects, team training or community and media collaboration."
        path="/partners"
        jsonLd={[
          {
            '@context': 'https://schema.org',
            '@type': 'WebPage',
            name: 'Partner With ExtremeSolutions Academy',
            url: 'https://academy.extremesolutions.com.ng/partners',
          },
          {
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://academy.extremesolutions.com.ng/' },
              { '@type': 'ListItem', position: 2, name: 'Partners', item: 'https://academy.extremesolutions.com.ng/partners' },
            ],
          },
        ]}
      />

      <section className="border-b border-slate-100 bg-white pt-10 pb-14 sm:pt-14 sm:pb-16">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <nav aria-label="Breadcrumb" className="text-xs text-slate-500 mb-6 flex items-center gap-2">
            <Link to="/" className="hover:text-[#0a192f] transition-colors">
              Home
            </Link>
            <span>/</span>
            <span className="text-[#0a192f] font-semibold">Partners</span>
          </nav>

          <span className="inline-block rounded-full bg-[#e4f6ed] px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-[#007a3d]">
            Partnerships
          </span>
          <h1 className="mt-4 text-3xl sm:text-5xl font-extrabold tracking-tight text-[#0a192f] leading-[1.1]">
            Partner With Us to Build Real Tech Talent.
          </h1>
          <div className="mt-5 space-y-4 text-base sm:text-lg leading-relaxed text-slate-600 max-w-3xl">
            <p>
              ExtremeSolutions Academy trains aspiring builders across Nigeria and Africa through
              live classes, 1-on-1 mentorship and weekly real-world projects in AI Software
              Development, AI Automation, Product Management, No-Code Web Development, Frontend
              Development and Backend Development.
            </p>
            <p>
              We work with organisations, founders and communities that want to support practical
              tech education and connect with people who build real solutions.
            </p>
          </div>
        </div>
      </section>

      <section className="border-b border-slate-100 bg-[#f8fafc] py-14 sm:py-16">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <h2 className="text-2xl sm:text-3xl font-bold text-[#0a192f]">
            Ways to Partner With Us
          </h2>
          <div className="mt-8 grid gap-5 sm:grid-cols-2">
            {PARTNERSHIP_TYPES.map((item, idx) => (
              <div
                key={item.title}
                className="rounded-2xl border border-slate-200 bg-white p-6"
              >
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#00994d] text-xs font-bold text-white">
                  {idx + 1}
                </span>
                <h3 className="mt-4 text-base font-bold text-[#0a192f]">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-white py-14 sm:py-16">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-2xl bg-[#0a192f] p-5 sm:p-10 text-white overflow-hidden">
            <h2 className="text-2xl sm:text-3xl font-bold">Start a Partnership Conversation</h2>
            <p className="mt-3 text-sm sm:text-base text-white/80 max-w-2xl">
              Tell us which partnership type fits your organisation and what you would like to
              achieve together.
            </p>
            <div className="mt-6 flex flex-col sm:flex-row sm:flex-wrap gap-3">
              <a
                href="mailto:academy@extremesolutions.com.ng?subject=Partnership%20Enquiry%20-%20ExtremeSolutions%20Academy"
                className="w-full sm:w-auto max-w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#00994d] px-4 sm:px-6 py-3 text-xs sm:text-sm font-bold text-white hover:bg-[#007a3d] transition-colors break-all sm:break-normal"
              >
                <Mail className="w-4 h-4 shrink-0" />
                <span>academy@extremesolutions.com.ng</span>
              </a>
              <a
                href="https://wa.me/2349052585622"
                target="_blank"
                rel="noopener noreferrer"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 sm:px-6 py-3 text-xs sm:text-sm font-bold text-white hover:bg-white/20 transition-colors whitespace-nowrap"
              >
                <MessageCircle className="w-4 h-4 text-[#00ff88] shrink-0" />
                <span>WhatsApp: +234 905 258 5622</span>
              </a>
            </div>
            <p className="mt-6 pt-5 border-t border-white/10 text-xs text-white/75">
              Want to learn more about our mission first?{' '}
              <Link to="/about" className="font-semibold text-[#00ff88] hover:underline">
                Read About ExtremeSolutions Academy
              </Link>
              .
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
