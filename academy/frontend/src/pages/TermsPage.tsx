import React from 'react';
import { Link } from 'react-router-dom';
import { SeoHead } from '../components/SeoHead';

export const TermsPage: React.FC = () => {
  return (
    <div className="bg-white text-[#0a192f]">
      <SeoHead
        title="Terms of Use | ExtremeSolutions Academy"
        description="Plain-language terms for using ExtremeSolutions Academy, making official platform payments, cohort deferral and maintaining portal access."
        path="/terms"
        jsonLd={[
          {
            '@context': 'https://schema.org',
            '@type': 'WebPage',
            name: 'Terms of Use',
            url: 'https://academy.extremesolutions.com.ng/terms',
          },
          {
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://academy.extremesolutions.com.ng/' },
              { '@type': 'ListItem', position: 2, name: 'Terms of Use', item: 'https://academy.extremesolutions.com.ng/terms' },
            ],
          },
        ]}
      />

      <section className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        <nav aria-label="Breadcrumb" className="text-xs text-slate-500 mb-6 flex items-center gap-2">
          <Link to="/" className="hover:text-[#0a192f] transition-colors">
            Home
          </Link>
          <span>/</span>
          <span className="text-[#0a192f] font-semibold">Terms of Use</span>
        </nav>

        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#0a192f]">
          Terms of Use
        </h1>
        <p className="mt-4 text-sm sm:text-base leading-relaxed text-slate-600">
          These terms explain the rules for using ExtremeSolutions Academy
          (academy.extremesolutions.com.ng), operated by ExtremeSolutions Limited. By creating an
          account or enrolling in a programme, you agree to these terms.
        </p>

        <div className="mt-6 rounded-2xl border-2 border-amber-300 bg-amber-50 p-5 sm:p-6">
          <p className="text-xs font-extrabold uppercase tracking-wider text-amber-900">
            Official Platform Payments Only
          </p>
          <p className="mt-2 text-sm leading-relaxed text-amber-950">
            All tuition payments must be made directly on the ExtremeSolutions Academy platform.
            Never pay into anyone&apos;s personal or private bank account. Payments made outside the
            platform are not recognised by the Academy.
          </p>
        </div>

        <div className="mt-8 space-y-7 text-sm sm:text-base leading-relaxed text-slate-700">
          <div>
            <h2 className="text-lg font-bold text-[#0a192f]">1. Your Account</h2>
            <p className="mt-2">
              Give accurate information when you register, including a working email address, phone
              number and WhatsApp number. Your account is for you alone. Do not share your login
              details with another person.
            </p>
          </div>

          <div>
            <h2 className="text-lg font-bold text-[#0a192f]">2. No Refunds and Cohort Deferral</h2>
            <p className="mt-2">
              No refund is given for any payment made. If you cannot make it for your current
              cohort, you can defer your admission to the next cohort at any time. See our full{' '}
              <Link to="/refunds" className="font-semibold text-[#00994d] hover:underline">
                Refund and Payment Policy
              </Link>{' '}
              for details.
            </p>
          </div>

          <div>
            <h2 className="text-lg font-bold text-[#0a192f]">3. Instalments and Dashboard Access</h2>
            <p className="mt-2">
              If an instalment becomes due and is not paid, your student dashboard will be locked
              until the payment is completed. Before any dashboard is locked, an Academy
              representative will contact you by phone call, email and WhatsApp message.
            </p>
          </div>

          <div>
            <h2 className="text-lg font-bold text-[#0a192f]">4. Course Materials and Conduct</h2>
            <p className="mt-2">
              Slides, recordings, assignments and study materials inside your student portal are for
              your personal learning only. Do not copy, resell or redistribute Academy materials
              without written permission. Treat tutors and fellow students with respect in live
              classes and community spaces.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-[#f8fafc] p-5">
            <h2 className="text-base font-bold text-[#0a192f]">5. Contact</h2>
            <p className="mt-2 text-sm text-slate-600">
              Questions about these terms go to{' '}
              <a
                href="mailto:academy@extremesolutions.com.ng"
                className="font-semibold text-[#0a192f] hover:text-[#00994d]"
              >
                academy@extremesolutions.com.ng
              </a>{' '}
              or WhatsApp{' '}
              <a
                href="https://wa.me/2349052585622"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-[#0a192f] hover:text-[#00994d] whitespace-nowrap"
              >
                +234 905 258 5622
              </a>
              .
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
