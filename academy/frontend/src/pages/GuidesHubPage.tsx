import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { GUIDES_DATA } from '../data/guides';
import { SeoHead } from '../components/SeoHead';

export const GuidesHubPage: React.FC = () => {
  return (
    <div className="bg-white text-[#0a192f]">
      <SeoHead
        title="Guides & Resources | ExtremeSolutions Academy Nigeria"
        description="Plain-English tech guides written for aspiring builders in Nigeria and Africa. Compare tech skills, plan your learning path and start building."
        path="/guides"
        jsonLd={[
          {
            '@context': 'https://schema.org',
            '@type': 'CollectionPage',
            name: 'ExtremeSolutions Academy Guides',
            url: 'https://academy.extremesolutions.com.ng/guides',
          },
          {
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://academy.extremesolutions.com.ng/' },
              { '@type': 'ListItem', position: 2, name: 'Guides', item: 'https://academy.extremesolutions.com.ng/guides' },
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
            <span className="text-[#0a192f] font-semibold">Guides</span>
          </nav>

          <span className="inline-block rounded-full bg-[#e4f6ed] px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-[#007a3d]">
            Guides for Builders
          </span>
          <h1 className="mt-4 text-3xl sm:text-5xl font-extrabold tracking-tight text-[#0a192f] leading-[1.1]">
            Practical Tech Guides in Plain English.
          </h1>
          <p className="mt-4 max-w-2xl text-base sm:text-lg leading-relaxed text-slate-600">
            Straight answers written by the ExtremeSolutions Academy team to help you pick a skill,
            avoid tutorial loops and build real projects.
          </p>
        </div>
      </section>

      <section className="py-12 sm:py-16 bg-[#f8fafc]">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 space-y-5">
          {GUIDES_DATA.map((guide) => (
            <article
              key={guide.slug}
              className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 hover:border-[#00994d] transition-colors"
            >
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                <span className="rounded-full bg-[#e4f6ed] px-2.5 py-0.5 font-bold text-[#007a3d]">
                  {guide.category}
                </span>
                <span>{guide.readTime}</span>
                <span>·</span>
                <span>{guide.publishedDate}</span>
                <span>·</span>
                <span>By {guide.author}</span>
              </div>
              <h2 className="mt-3 text-xl sm:text-2xl font-bold text-[#0a192f]">
                <Link to={`/guides/${guide.slug}`} className="hover:text-[#00994d] transition-colors">
                  {guide.title}
                </Link>
              </h2>
              <p className="mt-2.5 text-sm sm:text-base leading-relaxed text-slate-600">
                {guide.metaDescription}
              </p>
              <Link
                to={`/guides/${guide.slug}`}
                className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-[#00994d] hover:text-[#0a192f] transition-colors"
              >
                Read guide
                <ArrowRight className="w-4 h-4" />
              </Link>
            </article>
          ))}
        </div>
      </section>

      <section className="py-12 sm:py-16 bg-white">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-2xl bg-[#0a192f] p-7 sm:p-9 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold">Ready to Learn With a Real Mentor?</h2>
              <p className="mt-2 text-sm text-white/80">
                Next cohort starts in January 2027. Spaces are limited, so enrol early.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 flex-shrink-0">
              <Link
                to="/programmes"
                className="rounded-xl bg-[#00994d] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#007a3d] transition-colors"
              >
                Explore Programmes
              </Link>
              <Link
                to="/register"
                className="rounded-xl border border-white/25 bg-white/10 px-5 py-2.5 text-sm font-bold text-white hover:bg-white/20 transition-colors"
              >
                Enrol Now
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
