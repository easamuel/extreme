import React from 'react';
import { Link } from 'react-router-dom';
import { SeoHead } from '../components/SeoHead';

export const RefundsPage: React.FC = () => {
  return (
    <div className="bg-white text-[#0a192f]">
      <SeoHead
        title="Refund & Payment Policy | ExtremeSolutions Academy"
        description="Read the ExtremeSolutions Academy refund, cohort deferral, official platform payment and instalment access policy before enrolling."
        path="/refunds"
        jsonLd={[
          {
            '@context': 'https://schema.org',
            '@type': 'WebPage',
            name: 'Refund and Payment Policy',
            url: 'https://academy.extremesolutions.com.ng/refunds',
          },
          {
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://academy.extremesolutions.com.ng/' },
              { '@type': 'ListItem', position: 2, name: 'Refund & Payment Policy', item: 'https://academy.extremesolutions.com.ng/refunds' },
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
          <span className="text-[#0a192f] font-semibold">Refund &amp; Payment Policy</span>
        </nav>

        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#0a192f]">
          Refund and Payment Policy
        </h1>

        <div className="mt-6 rounded-2xl border-2 border-amber-300 bg-amber-50 p-5 sm:p-6">
          <p className="text-xs font-extrabold uppercase tracking-wider text-amber-900">
            Important: Pay on the Academy Platform Only
          </p>
          <p className="mt-2 text-sm leading-relaxed text-amber-950">
            All payments must be made directly on the ExtremeSolutions Academy platform (
            <span className="font-semibold">academy.extremesolutions.com.ng</span>). Never pay into
            anyone&apos;s personal or private bank account. Any payment made outside the official
            Academy platform is not recognised by ExtremeSolutions Academy.
          </p>
        </div>

        <div className="mt-8 space-y-8 text-sm sm:text-base leading-relaxed text-slate-700">
          <div>
            <h2 className="text-lg font-bold text-[#0a192f]">No Refunds</h2>
            <p className="mt-2">
              No refund is given for any payment made on ExtremeSolutions Academy. Please check your
              chosen programme and make sure you are ready to start before completing payment.
            </p>
          </div>

          <div>
            <h2 className="text-lg font-bold text-[#0a192f]">Deferring to the Next Cohort</h2>
            <p className="mt-2">
              If you cannot make it for your current cohort, you can defer your admission to the
              next cohort at any time. To request a deferral, contact us at{' '}
              <a
                href="mailto:academy@extremesolutions.com.ng"
                className="font-semibold text-[#00994d] hover:underline"
              >
                academy@extremesolutions.com.ng
              </a>
              .
            </p>
          </div>

          <div>
            <h2 className="text-lg font-bold text-[#0a192f]">Instalments and Dashboard Access</h2>
            <p className="mt-2">
              If you pay in instalments and an instalment becomes due and is not paid, your student
              dashboard will be locked until the due payment is made.
            </p>
            <p className="mt-2">
              Before any dashboard is locked, an Academy representative will contact you by phone
              call, email and WhatsApp message.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-[#f8fafc] p-5">
            <h2 className="text-base font-bold text-[#0a192f]">Questions</h2>
            <p className="mt-2 text-sm text-slate-600">
              If you have any questions about a payment, deferral or your account, email{' '}
              <a
                href="mailto:academy@extremesolutions.com.ng"
                className="font-semibold text-[#0a192f] hover:text-[#00994d]"
              >
                academy@extremesolutions.com.ng
              </a>{' '}
              or message us on WhatsApp at{' '}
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
