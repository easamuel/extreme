import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { GUIDES_DATA, getGuideBySlug } from '../data/guides';
import { SeoHead } from '../components/SeoHead';
import { NotFoundPage } from './NotFoundPage';

export const GuideDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const guide = getGuideBySlug(slug);

  if (!guide) {
    return <NotFoundPage />;
  }

  const otherGuides = GUIDES_DATA.filter((g) => g.slug !== guide.slug);

  return (
    <div className="bg-white text-[#0a192f]">
      <SeoHead
        title={guide.metaTitle}
        description={guide.metaDescription}
        path={`/guides/${guide.slug}`}
        jsonLd={[
          {
            '@context': 'https://schema.org',
            '@type': 'Article',
            headline: guide.title,
            description: guide.metaDescription,
            datePublished: guide.publishedIso,
            dateModified: guide.publishedIso,
            author: {
              '@type': 'Organization',
              name: guide.author,
              url: 'https://academy.extremesolutions.com.ng/about',
            },
            publisher: {
              '@type': 'EducationalOrganization',
              name: 'ExtremeSolutions Academy',
              logo: {
                '@type': 'ImageObject',
                url: 'https://academy.extremesolutions.com.ng/images/icon-512.png',
              },
            },
            mainEntityOfPage: `https://academy.extremesolutions.com.ng/guides/${guide.slug}`,
          },
          {
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://academy.extremesolutions.com.ng/' },
              { '@type': 'ListItem', position: 2, name: 'Guides', item: 'https://academy.extremesolutions.com.ng/guides' },
              { '@type': 'ListItem', position: 3, name: guide.title, item: `https://academy.extremesolutions.com.ng/guides/${guide.slug}` },
            ],
          },
        ]}
      />

      <article className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-10 sm:py-16">
        <nav aria-label="Breadcrumb" className="text-xs text-slate-500 mb-6 flex flex-wrap items-center gap-2">
          <Link to="/" className="hover:text-[#0a192f] transition-colors">
            Home
          </Link>
          <span>/</span>
          <Link to="/guides" className="hover:text-[#0a192f] transition-colors">
            Guides
          </Link>
          <span>/</span>
          <span className="text-[#0a192f] font-semibold">{guide.category}</span>
        </nav>

        <header className="pb-8 border-b border-slate-200">
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
            <span className="rounded-full bg-[#e4f6ed] px-3 py-1 font-bold text-[#007a3d]">
              {guide.category}
            </span>
            <span>{guide.readTime}</span>
            <span>·</span>
            <span>Updated {guide.publishedDate}</span>
          </div>
          <h1 className="mt-4 text-3xl sm:text-4xl font-extrabold tracking-tight text-[#0a192f] leading-[1.15]">
            {guide.title}
          </h1>
          <p className="mt-4 text-xs font-medium text-slate-500">
            Written by <span className="font-semibold text-[#0a192f]">{guide.author}</span>
          </p>
        </header>

        <div className="mt-8 space-y-5 text-base leading-relaxed text-slate-700">
          {guide.opening.map((p, idx) => (
            <p key={idx}>{p}</p>
          ))}
        </div>

        <div className="mt-10 space-y-10">
          {guide.sections.map((sec) => (
            <section key={sec.heading}>
              <h2 className="text-xl sm:text-2xl font-bold text-[#0a192f]">{sec.heading}</h2>
              <div className="mt-3 space-y-4 text-base leading-relaxed text-slate-700">
                {sec.paragraphs.map((p, idx) => (
                  <p key={idx}>{p}</p>
                ))}
              </div>
              {sec.bullets && sec.bullets.length > 0 && (
                <ul className="mt-4 space-y-2.5 pl-5 list-disc text-base leading-relaxed text-slate-700">
                  {sec.bullets.map((b, idx) => (
                    <li key={idx}>{b}</li>
                  ))}
                </ul>
              )}
              {sec.programmeLink && (
                <p className="mt-3 text-sm">
                  <span className="text-slate-500">Related programme: </span>
                  <Link
                    to={sec.programmeLink.to}
                    className="font-bold text-[#00994d] hover:underline"
                  >
                    {sec.programmeLink.label}
                  </Link>
                </p>
              )}
            </section>
          ))}
        </div>

        {/* Closing CTA */}
        <div className="mt-12 rounded-2xl bg-[#0a192f] p-7 sm:p-9 text-white">
          <h2 className="text-xl sm:text-2xl font-bold">{guide.closingHeading}</h2>
          <div className="mt-3 space-y-2 text-sm sm:text-base text-white/80">
            {guide.closingParagraphs.map((p, idx) => (
              <p key={idx}>{p}</p>
            ))}
          </div>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              to="/programmes"
              className="inline-flex items-center gap-2 rounded-xl bg-[#00994d] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#007a3d] transition-colors"
            >
              Explore Programmes
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/register"
              className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 py-2.5 text-sm font-bold text-white hover:bg-white/20 transition-colors"
            >
              Enrol Now
            </Link>
          </div>
          <div className="mt-5 pt-4 border-t border-white/10 flex flex-wrap gap-4 text-xs text-white/75">
            <a href="mailto:academy@extremesolutions.com.ng" className="hover:text-[#00ff88] break-all sm:break-normal">
              academy@extremesolutions.com.ng
            </a>
            <a
              href="https://wa.me/2349052585622"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#00ff88] whitespace-nowrap"
            >
              WhatsApp: +234 905 258 5622
            </a>
          </div>
        </div>

        {otherGuides.length > 0 && (
          <div className="mt-12 pt-8 border-t border-slate-200">
            <h2 className="text-base font-bold text-[#0a192f] mb-4">More Guides</h2>
            <div className="space-y-3">
              {otherGuides.map((g) => (
                <Link
                  key={g.slug}
                  to={`/guides/${g.slug}`}
                  className="block rounded-xl border border-slate-200 bg-[#f8fafc] px-4 py-3 text-sm font-semibold text-[#0a192f] hover:border-[#00994d] hover:text-[#00994d] transition-colors"
                >
                  {g.title}
                </Link>
              ))}
            </div>
          </div>
        )}

        <div className="mt-10">
          <Link
            to="/guides"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-[#0a192f]"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to all guides
          </Link>
        </div>
      </article>
    </div>
  );
};
