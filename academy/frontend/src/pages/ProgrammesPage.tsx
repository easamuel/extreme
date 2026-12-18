import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Blocks, Code2, Cpu, Database, Layers } from 'lucide-react';
import { Track } from '../context/AuthContext';
import { RevealSection } from '../components/RevealSection';

interface ProgrammeCard {
  id: Track;
  tag: string;
  title: string;
  icon: React.ComponentType<{ className?: string }>;
}

const PROGRAMMES: ProgrammeCard[] = [
  { id: 'AI_SOFTWARE_DEVELOPMENT', tag: 'Applied AI', title: 'AI Software Development', icon: Cpu },
  { id: 'PRODUCT_MANAGEMENT', tag: 'Product Strategy', title: 'Product Management', icon: Layers },
  { id: 'NO_CODE_WEB_DEVELOPMENT', tag: 'Visual Systems', title: 'No-Code Web Development', icon: Blocks },
  { id: 'FRONTEND_WEB_DEVELOPMENT', tag: 'Client Engineering', title: 'Frontend Web Development', icon: Code2 },
  { id: 'BACKEND_WEB_DEVELOPMENT', tag: 'Server & Data', title: 'Backend Web Development', icon: Database },
];

export const ProgrammesPage: React.FC = () => {
  const handleCardMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--card-x', `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty('--card-y', `${e.clientY - rect.top}px`);
  };

  return (
    <div className="bg-white text-[#0a192f]">
      <section className="relative overflow-hidden bg-white pt-14 pb-16 border-b border-slate-100">
        <div className="framer-grid-bg absolute inset-0 pointer-events-none" aria-hidden="true" />
        <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 text-center">
          <span className="inline-block rounded-full bg-[#00994d]/10 px-3.5 py-1 text-xs font-bold text-[#00994d]">
            Programmes
          </span>
          <h1 className="animate-fade-up mt-4 text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-[#0a192f]">
            Choose Your Path to Mastery
          </h1>
          <p className="animate-fade-up-1 mx-auto mt-5 max-w-2xl text-base sm:text-lg text-slate-600 leading-relaxed">
            Explore our current disciplines below. Additional tracks are introduced as our faculty expands.
          </p>
        </div>
      </section>

      <section className="py-20 bg-white">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {PROGRAMMES.map((prog, idx) => {
              const Icon = prog.icon;
              return (
                <RevealSection key={prog.id} delayMs={idx * 70}>
                  <article
                    onMouseMove={handleCardMouseMove}
                    className="spotlight-card group rounded-3xl border border-slate-200/80 bg-[#f8fafc] p-8 flex flex-col justify-between h-full transition-all duration-300 hover:bg-white hover:border-[#00994d]/50 hover:shadow-[0_20px_50px_rgba(10,25,47,0.08)] hover:-translate-y-1.5"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <div className="w-12 h-12 rounded-2xl bg-[#0a192f] text-[#00ff88] flex items-center justify-center transition-transform duration-300 group-hover:scale-110">
                          <Icon className="w-6 h-6" />
                        </div>
                        <span className="rounded-full bg-white border border-slate-200 px-3 py-1 text-[11px] font-semibold text-slate-600">
                          {prog.tag}
                        </span>
                      </div>

                      <h2 className="mt-8 text-2xl font-bold text-[#0a192f]">{prog.title}</h2>
                    </div>

                    <div className="mt-10 pt-5 border-t border-slate-200/70 flex items-center justify-between gap-3">
                      <Link
                        to={`/register?track=${prog.id}`}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0a192f] group-hover:text-[#00994d] transition-colors"
                      >
                        Apply Now
                        <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
                      </Link>
                      <Link
                        to="/pricing"
                        className="text-xs font-medium text-slate-500 hover:text-[#0a192f]"
                      >
                        See Tuition
                      </Link>
                    </div>
                  </article>
                </RevealSection>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
};
