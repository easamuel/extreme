import React from 'react';
import { Link } from 'react-router-dom';
import { SeoHead } from '../components/SeoHead';

export const PrivacyPage: React.FC = () => {
  return (
    <div className="bg-white text-[#0a192f]">
      <SeoHead
        title="Privacy Policy | ExtremeSolutions Academy"
        description="Learn what information ExtremeSolutions Academy collects when you sign up, how we use it to run your programme, and how to contact us."
        path="/privacy"
        jsonLd={[
          {
            '@context': 'https://schema.org',
            '@type': 'WebPage',
            name: 'Privacy Policy',
            url: 'https://academy.extremesolutions.com.ng/privacy',
          },
          {
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://academy.extremesolutions.com.ng/' },
              { '@type': 'ListItem', position: 2, name: 'Privacy Policy', item: 'https://academy.extremesolutions.com.ng/privacy' },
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
          <span className="text-[#0a192f] font-semibold">Privacy Policy</span>
        </nav>

        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#0a192f]">
          Privacy Policy
        </h1>
        <p className="mt-4 text-sm sm:text-base leading-relaxed text-slate-600">
          This page explains what information ExtremeSolutions Academy
          (academy.extremesolutions.com.ng, operated by ExtremeSolutions Limited) collects when you
          use our site and how we use it.
        </p>

        <div className="mt-8 space-y-7 text-sm sm:text-base leading-relaxed text-slate-700">
          <div>
            <h2 className="text-lg font-bold text-[#0a192f]">1. Information You Give Us</h2>
            <p className="mt-2">
              When you register or enrol, we collect your full name, email address, phone number,
              WhatsApp number and chosen programme. As you study, we also keep your assignment
              submissions, quiz and test records, and support chat messages so tutors can review
              your work and help you.
            </p>
          </div>

          <div>
            <h2 className="text-lg font-bold text-[#0a192f]">2. How We Use Your Information</h2>
            <p className="mt-2">
              We use your details to create and run your student account, verify your email, send
              onboarding and class updates, review your coursework, and reach you by phone call,
              email or WhatsApp when needed (including before any dashboard lock).
            </p>
          </div>

          <div>
            <h2 className="text-lg font-bold text-[#0a192f]">3. Payments</h2>
            <p className="mt-2">
              Payments are processed through our platform checkout. We keep your payment reference,
              amount paid and payment status to confirm your enrolment. We do not store your bank
              card details on the Academy platform.
            </p>
          </div>

          <div>
            <h2 className="text-lg font-bold text-[#0a192f]">4. Site Analytics</h2>
            <p className="mt-2">
              We use Google Tag Manager on the Academy site to understand which pages visitors read
              and where sign-ups come from so we can improve the platform.
            </p>
          </div>

          <div>
            <h2 className="text-lg font-bold text-[#0a192f]">5. Sharing Your Details</h2>
            <p className="mt-2">
              We do not sell your personal details. We only share information with service providers
              needed to run the Academy (such as email delivery and checkout payment processing) or
              where required by law.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-[#f8fafc] p-5">
            <h2 className="text-base font-bold text-[#0a192f]">6. Questions or Updates</h2>
            <p className="mt-2 text-sm text-slate-600">
              To ask a question about your information or request an update to your account details,
              email{' '}
              <a
                href="mailto:academy@extremesolutions.com.ng"
                className="font-semibold text-[#0a192f] hover:text-[#00994d]"
              >
                academy@extremesolutions.com.ng
              </a>
              .
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
