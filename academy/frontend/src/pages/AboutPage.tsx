import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { SeoHead } from '../components/SeoHead';

const BELIEFS = [
  {
    title: 'You become a solution by building solutions.',
    body: 'Watching someone else write code or plan a product is never enough. Real skill comes from building and fixing your own work.',
  },
  {
    title: 'Nobody should have to learn alone.',
    body: 'Most beginners do not quit because tech is too hard. They quit because nobody is there to explain what went wrong when they hit a wall.',
  },
  {
    title: 'Honest work beats shortcuts.',
    body: 'We do not sell overnight promises. We care about steady weekly effort, clear feedback and work you can actually show.',
  },
  {
    title: 'Real problems come first.',
    body: 'Good technology is not built to look clever. It is built to help real people get things done faster, clearer and better.',
  },
];

const WHO_WE_ARE_FOR = [
  {
    label: 'Complete beginners',
    desc: 'People who want a clear starting point without getting lost in random tutorials.',
  },
  {
    label: 'Career-switchers',
    desc: 'People looking to move from their current field into software, AI, no-code or product work.',
  },
  {
    label: 'University students and NYSC members',
    desc: 'Learners who want practical skills they can apply before graduation or service ends.',
  },
  {
    label: 'Young people across Nigeria and Africa',
    desc: 'Aspiring builders who want to create useful products that solve real needs.',
  },
];

export const AboutPage: React.FC = () => {
  return (
    <div className="bg-white text-[#0a192f]">
      <SeoHead
        title="About Us | ExtremeSolutions Academy Nigeria"
        description="ExtremeSolutions Academy helps aspiring African builders learn through live classes, 1-on-1 mentorship and real projects. Learn and become a solution."
        path="/about"
        jsonLd={[
          {
            '@context': 'https://schema.org',
            '@type': 'AboutPage',
            name: 'About ExtremeSolutions Academy',
            url: 'https://academy.extremesolutions.com.ng/about',
            description:
              'ExtremeSolutions Academy helps aspiring African builders learn through live classes, 1-on-1 mentorship and real projects.',
          },
          {
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://academy.extremesolutions.com.ng/' },
              { '@type': 'ListItem', position: 2, name: 'About', item: 'https://academy.extremesolutions.com.ng/about' },
            ],
          },
        ]}
      />

      {/* Opening Hero */}
      <section className="border-b border-slate-100 bg-white pt-10 pb-14 sm:pt-14 sm:pb-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <nav aria-label="Breadcrumb" className="text-xs text-slate-500 mb-6 flex items-center gap-2">
            <Link to="/" className="hover:text-[#0a192f] transition-colors">
              Home
            </Link>
            <span>/</span>
            <span className="text-[#0a192f] font-semibold">About</span>
          </nav>

          <span className="inline-block rounded-full bg-[#e4f6ed] px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-[#007a3d]">
            Learn and become a solution
          </span>

          <h1 className="mt-5 text-3xl sm:text-5xl font-extrabold tracking-tight text-[#0a192f] leading-[1.1]">
            We Build People Who Build Real Solutions.
          </h1>

          <div className="mt-6 space-y-4 text-base sm:text-lg leading-relaxed text-slate-600 max-w-3xl">
            <p>
              ExtremeSolutions Academy is the training arm of ExtremeSolutions Limited. We exist to
              help young and aspiring builders learn practical tech skills and build real-world
              solutions.
            </p>
            <p>
              Many people across Nigeria and Africa want to break into tech. They watch hours of
              videos, save threads and buy courses, yet still freeze when it is time to build
              something on their own.
            </p>
            <p>
              We started the Academy to fix that. Learning here is not about watching tutorials and
              collecting paper. It is about sitting down with people who build software, doing the
              work yourself, and shipping things that solve real problems for real people.
            </p>
          </div>
        </div>
      </section>

      {/* Vision & Mission */}
      <section className="border-b border-slate-100 bg-[#f8fafc] py-14 sm:py-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 grid gap-10 md:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
            <h2 className="text-xl sm:text-2xl font-bold text-[#0a192f]">Our Vision</h2>
            <div className="mt-4 space-y-4 text-sm sm:text-base leading-relaxed text-slate-600">
              <p>
                We want to see a generation of young African builders who do not wait for someone
                else to fix the problems around them.
              </p>
              <p>
                From everyday business tools in Lagos to software used across the continent and
                beyond, real progress comes from people who know how to think clearly and build
                properly.
              </p>
              <p className="font-semibold text-[#0a192f]">
                That is the future we are working towards. You are the solution we are building. We
                build you, so you can become a solution yourself by building the things that make
                life better.
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
            <h2 className="text-xl sm:text-2xl font-bold text-[#0a192f]">Our Mission</h2>
            <div className="mt-4 space-y-4 text-sm sm:text-base leading-relaxed text-slate-600">
              <p>
                Every week inside the Academy, our focus is simple: turn a learner into a builder.
              </p>
              <p>
                We do this through live online classes where you can ask questions in real time, not
                pre-recorded videos you watch alone at midnight. Every student works with 1-on-1
                mentorship, so someone checks on your progress, reviews your work and helps you get
                unstuck quickly.
              </p>
              <p>
                Instead of stopping at theory, you build real projects week by week across the six
                programmes we teach: AI Software Development, AI Automation, Product Management,
                No-Code Web Development, Frontend Development and Backend Development. You practise
                how real teams plan, build, review and ship work.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* What We Believe */}
      <section className="border-b border-slate-100 bg-white py-14 sm:py-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <h2 className="text-2xl sm:text-3xl font-bold text-[#0a192f]">What We Believe</h2>
          <div className="mt-8 grid gap-5 sm:grid-cols-2">
            {BELIEFS.map((item, idx) => (
              <div
                key={item.title}
                className="rounded-2xl border border-slate-200 bg-[#f8fafc] p-6"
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

      {/* Who We Are For */}
      <section className="border-b border-slate-100 bg-[#f8fafc] py-14 sm:py-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <h2 className="text-2xl sm:text-3xl font-bold text-[#0a192f]">Who We Are For</h2>
          <p className="mt-3 text-sm sm:text-base text-slate-600">
            ExtremeSolutions Academy is built for people who are ready to put in real work:
          </p>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {WHO_WE_ARE_FOR.map((item) => (
              <div
                key={item.label}
                className="rounded-xl border border-slate-200 bg-white p-5"
              >
                <h3 className="text-sm font-bold text-[#0a192f]">{item.label}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Clear Next Step */}
      <section className="bg-white py-14 sm:py-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-2xl border border-slate-200 bg-[#0a192f] p-8 sm:p-10 text-white">
            <h2 className="text-2xl sm:text-3xl font-bold">Ready to Start Building?</h2>
            <p className="mt-3 text-sm sm:text-base text-white/80 max-w-2xl">
              Next cohort starts in January 2027. Spaces are limited, so enrol early.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                to="/programmes"
                className="inline-flex items-center gap-2 rounded-xl bg-[#00994d] px-6 py-3 text-sm font-bold text-white hover:bg-[#007a3d] transition-colors"
              >
                Explore Our Programmes
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/register"
                className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-6 py-3 text-sm font-bold text-white hover:bg-white/20 transition-colors"
              >
                Enrol Now
              </Link>
            </div>
            <div className="mt-6 pt-5 border-t border-white/10 flex flex-wrap gap-4 text-xs text-white/75">
              <a
                href="mailto:academy@extremesolutions.com.ng"
                className="hover:text-[#00ff88] transition-colors break-all sm:break-normal"
              >
                Email: academy@extremesolutions.com.ng
              </a>
              <a
                href="https://wa.me/2349052585622"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[#00ff88] transition-colors whitespace-nowrap"
              >
                WhatsApp: +234 905 258 5622
              </a>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
