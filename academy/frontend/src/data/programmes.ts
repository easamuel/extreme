import { Blocks, Code2, Cpu, Database, Layers, Megaphone, Workflow } from 'lucide-react';
import { Track } from '../context/AuthContext';

export interface CourseReview {
  name: string;
  role: string;
  rating: number;
  comment: string;
}

export interface ProgrammeDetail {
  id: Track;
  slug: string;
  title: string;
  level: string;
  duration: string;
  tutorSupport: string;
  overview: string;
  whoCanTake: string[];
  curriculum: string[];
  reviews: CourseReview[];
  icon: typeof Cpu;
}

export const PROGRAMMES_DATA: ProgrammeDetail[] = [
  {
    id: 'AI_SOFTWARE_DEVELOPMENT',
    slug: 'ai-software-development',
    title: 'AI Software Development',
    level: 'Beginner to Intermediate',
    duration: '10 Weeks Intensive',
    tutorSupport: 'Daily Tutor Check-Ins & Direct Code Reviews',
    overview:
      'Learn how to design, build, and deploy practical software powered by modern AI models. Move beyond basic prompts into structured API outputs, document retrieval systems, tool execution, and reliable production engineering.',
    whoCanTake: [
      'Developers who want to transition into applied AI software engineering',
      'Computer science students and technical graduates building modern AI products',
      'Founders and technical builders automating real workflows with language models',
      'Anyone comfortable with basic programming logic ready to build production AI tools',
    ],
    curriculum: [
      'LLM API architecture, streaming responses, and strict JSON schema validation',
      'Document indexing, embeddings, and retrieval-augmented generation (RAG)',
      'Tool calling, multi-step workflows, error recovery, and cost control',
      'Automated evaluation suites, security guardrails, and production deployment',
    ],
    reviews: [],
    icon: Cpu,
  },
  {
    id: 'AI_AUTOMATION',
    slug: 'ai-automation',
    title: 'AI Automation',
    level: 'Beginner Friendly',
    duration: '10 Weeks Intensive',
    tutorSupport: 'Daily Tutor Check-Ins & Workflow Audits',
    overview:
      'Design end-to-end intelligent business automations that connect CRMs, email, WhatsApp, spreadsheets, databases, and AI agents so organizations eliminate repetitive manual work reliably.',
    whoCanTake: [
      'Beginners and non-coders looking to build high-demand AI workflow systems',
      'Operations managers, virtual assistants, and agencies automating client processes',
      'Founders who want to automate lead capture, onboarding, billing, and reporting',
      'Freelancers offering AI automation consulting and workflow deployment services',
    ],
    curriculum: [
      'Process mapping, trigger/action architecture, webhooks, and REST API connections',
      'Building multi-step AI workflows with n8n, Make, and structured prompt pipelines',
      'Automated WhatsApp, email, CRM, and document extraction agents',
      'Error handling, retry queues, client handoff, and commercial workflow packaging',
    ],
    reviews: [],
    icon: Workflow,
  },
  {
    id: 'PRODUCT_MANAGEMENT',
    slug: 'product-management',
    title: 'Product Management',
    level: 'Beginner Friendly',
    duration: '10 Weeks Intensive',
    tutorSupport: 'Daily Tutor Check-Ins & Direct PRD Reviews',
    overview:
      'Master end-to-end product leadership from customer discovery and unambiguous Product Requirements Documents (PRDs) to working smoothly with engineering teams and launching commercial software.',
    whoCanTake: [
      'Complete beginners transitioning into tech without a coding background',
      'Operations leads, business analysts, and customer success professionals',
      'Startup founders who want to scope products cleanly for engineering teams',
      'Junior product managers looking to strengthen technical fluency and execution',
    ],
    curriculum: [
      'User research, customer interviews, and problem validation frameworks',
      'Writing crisp PRDs, user stories, edge-case matrices, and acceptance criteria',
      'Information architecture, user flows, wireframing, and engineering collaboration',
      'Sprint prioritization, product analytics (KPIs/OKRs), and go-to-market launches',
    ],
    reviews: [],
    icon: Layers,
  },
  {
    id: 'NO_CODE_WEB_DEVELOPMENT',
    slug: 'no-code-web-development',
    title: 'No-Code Web Development',
    level: 'Beginner Friendly',
    duration: '10 Weeks Intensive',
    tutorSupport: 'Daily Tutor Check-Ins & Build Reviews',
    overview:
      'Build commercial websites, authenticated client portals, relational databases, and automated payment workflows at high speed without writing low-level code.',
    whoCanTake: [
      'Complete beginners who want to launch real web platforms quickly',
      'UI/UX designers and freelancers looking to deliver full live websites to clients',
      'Small business owners and entrepreneurs building their own digital systems',
      'Operations specialists automating internal portals, forms, and workflows',
    ],
    curriculum: [
      'Responsive grid architecture, clean design systems, and technical SEO',
      'Relational data modeling, dynamic templates, and role-based user portals',
      'Payment integration, webhook automation, and transactional email triggers',
      'Custom domain setup, speed optimization, and professional client handoff',
    ],
    reviews: [],
    icon: Blocks,
  },
  {
    id: 'FRONTEND_WEB_DEVELOPMENT',
    slug: 'frontend-development',
    title: 'Frontend Development',
    level: 'Beginner to Intermediate',
    duration: '10 Weeks Intensive',
    tutorSupport: 'Daily Tutor Check-Ins & Direct Code Reviews',
    overview:
      'Learn modern client-side engineering for web and mobile applications with React, TypeScript, responsive UI architecture, and clean API integration built for fast real-world performance.',
    whoCanTake: [
      'Beginners committed to becoming professional frontend software engineers',
      'Self-taught HTML/CSS learners ready to master React and TypeScript for web and mobile apps',
      'UI designers who want to build their own production interfaces',
      'University students preparing for remote and local software engineering roles',
    ],
    curriculum: [
      'Semantic HTML, modern CSS layout mastery, and responsive cross-device design systems',
      'TypeScript fundamentals, strict typing, and reusable React component architecture',
      'REST API integration, form validation, authentication flows, and error handling',
      'Performance optimization, accessibility, and automated production builds',
    ],
    reviews: [],
    icon: Code2,
  },
  {
    id: 'BACKEND_WEB_DEVELOPMENT',
    slug: 'backend-development',
    title: 'Backend Development',
    level: 'Beginner to Intermediate',
    duration: '10 Weeks Intensive',
    tutorSupport: 'Daily Tutor Check-Ins & Architecture Reviews',
    overview:
      'Architect secure, scalable server APIs powering web and mobile apps—covering normalized PostgreSQL databases, hardened authentication, payment webhooks, and live Linux deployments.',
    whoCanTake: [
      'Aspiring backend engineers ready to build real database-backed systems for web and mobile apps',
      'Frontend developers expanding into full-stack Node.js and PostgreSQL engineering',
      'Technical graduates looking to master API security, databases, and Linux hosting',
      'Developers who want hands-on production deployment experience',
    ],
    curriculum: [
      'Node.js and TypeScript REST API architecture for web and mobile clients',
      'Relational PostgreSQL schema design, migrations, indexing, and transactions',
      'Authentication security, role-based access control, and OWASP hardening',
      'Payment gateway webhooks, Nginx reverse proxies, and Linux VPS deployment',
    ],
    reviews: [],
    icon: Database,
  },
  {
    id: 'SOCIAL_MEDIA_MANAGEMENT',
    slug: 'social-media-management',
    title: 'Social Media Management',
    level: 'Beginner Friendly',
    duration: '10 Weeks Intensive',
    tutorSupport: 'Daily Tutor Check-Ins & Campaign Reviews',
    overview:
      'Learn how to run real brand accounts across X, LinkedIn, Instagram, Facebook, TikTok, and WhatsApp Channels. Move beyond posting flyers into audience positioning, platform-native hooks, content systems, paid campaigns, analytics, and client reporting.',
    whoCanTake: [
      'Beginners looking to build a high-demand digital career without writing code',
      'Creators and brand managers who want structured content systems and measurable growth',
      'Business owners growing their own products and services across social platforms',
      'Freelancers preparing to manage retainer accounts for local and international clients',
    ],
    curriculum: [
      'Brand positioning, audience research, and platform-native hooks for X, LinkedIn, Instagram, and TikTok',
      '30-day content calendars, short-form video scripting, and AI-assisted production workflows',
      'Community management, WhatsApp Channel growth, and lead conversion funnels',
      'Meta Ads fundamentals, performance analytics, client reporting, and retainer pitching',
    ],
    reviews: [],
    icon: Megaphone,
  },
];

export function getProgrammeBySlug(slug: string | undefined): ProgrammeDetail | undefined {
  if (!slug) return undefined;
  const aliasMap: Record<string, string> = {
    'frontend-web-development': 'frontend-development',
    'backend-web-development': 'backend-development',
  };
  const resolved = aliasMap[slug] || slug;
  return PROGRAMMES_DATA.find((p) => p.slug === resolved);
}

export function getProgrammeByTrack(track: Track): ProgrammeDetail | undefined {
  return PROGRAMMES_DATA.find((p) => p.id === track);
}
