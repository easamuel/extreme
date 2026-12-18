import { Blocks, Code2, Cpu, Database, Layers } from 'lucide-react';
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
    reviews: [
      {
        name: 'Tunde Adebayo',
        role: 'Software Developer, Lagos',
        rating: 5,
        comment:
          'Having tutors check in every single day kept me consistent. By week six I was already shipping structured AI endpoints instead of guessing from random tutorials.',
      },
      {
        name: 'Zainab Ibrahim',
        role: 'Junior Engineer, Abuja',
        rating: 5,
        comment:
          'The code reviews were honest and practical. Every concept was tied directly to how real teams deploy AI in production.',
      },
    ],
    icon: Cpu,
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
    reviews: [
      {
        name: 'Chioma Nwosu',
        role: 'Associate Product Manager, Lagos',
        rating: 5,
        comment:
          'This programme taught me how to write PRDs that developers actually respect. The daily check-ins from my tutor made sure I never fell behind.',
      },
      {
        name: 'Ibrahim Musa',
        role: 'Operations Lead transitioning to PM',
        rating: 5,
        comment:
          'No fluff at all. Every week we produced real product documents and received line-by-line critique from practising product operators.',
      },
    ],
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
    reviews: [
      {
        name: 'Precious Okafor',
        role: 'Freelance Web Builder, Port Harcourt',
        rating: 5,
        comment:
          'I went from zero technical background to launching a full client portal with automated payments before the cohort ended.',
      },
      {
        name: 'David Eze',
        role: 'Digital Consultant, Lagos',
        rating: 5,
        comment:
          'Daily tutor check-ins meant whenever I got stuck on a database relation or webhook, it was resolved the same day.',
      },
    ],
    icon: Blocks,
  },
  {
    id: 'FRONTEND_WEB_DEVELOPMENT',
    slug: 'frontend-web-development',
    title: 'Frontend Web Development',
    level: 'Beginner to Intermediate',
    duration: '10 Weeks Intensive',
    tutorSupport: 'Daily Tutor Check-Ins & Direct Code Reviews',
    overview:
      'Learn modern client-side software engineering with React, TypeScript, responsive CSS architecture, and clean API integration built for fast real-world performance.',
    whoCanTake: [
      'Beginners committed to becoming professional frontend software engineers',
      'Self-taught HTML/CSS learners ready to master React and TypeScript properly',
      'UI designers who want to code their own production web applications',
      'University students preparing for remote and local software engineering roles',
    ],
    curriculum: [
      'Semantic HTML, modern CSS layout mastery, and responsive design systems',
      'TypeScript fundamentals, strict typing, and reusable React component architecture',
      'REST API integration, form validation, authentication flows, and error handling',
      'Performance optimization, accessibility, and automated production builds',
    ],
    reviews: [
      {
        name: 'Samuel Olatunji',
        role: 'Frontend Developer, Ibadan',
        rating: 5,
        comment:
          'I watched YouTube tutorials for a year without finishing anything real. The daily tutor accountability here completely changed how I write React and TypeScript.',
      },
      {
        name: 'Grace Adeyemi',
        role: 'Computer Science Graduate, Lagos',
        rating: 5,
        comment:
          'Every pull request got detailed comments on component structure and responsiveness. Easily the most practical training I have taken.',
      },
    ],
    icon: Code2,
  },
  {
    id: 'BACKEND_WEB_DEVELOPMENT',
    slug: 'backend-web-development',
    title: 'Backend Web Development',
    level: 'Beginner to Intermediate',
    duration: '10 Weeks Intensive',
    tutorSupport: 'Daily Tutor Check-Ins & Architecture Reviews',
    overview:
      'Architect secure, scalable server APIs, normalized PostgreSQL databases, hardened authentication systems, payment webhooks, and live Linux deployments.',
    whoCanTake: [
      'Aspiring backend engineers ready to build real database-backed systems',
      'Frontend developers expanding into full-stack Node.js and PostgreSQL engineering',
      'Technical graduates looking to master API security, databases, and Linux hosting',
      'Developers who want hands-on production deployment experience',
    ],
    curriculum: [
      'Node.js and TypeScript REST API architecture with strict input validation',
      'Relational PostgreSQL schema design, migrations, indexing, and transactions',
      'Authentication security, role-based access control, and OWASP hardening',
      'Payment gateway webhooks, Nginx reverse proxies, and Linux VPS deployment',
    ],
    reviews: [
      {
        name: 'Emmanuel Udo',
        role: 'Backend Engineer, Lagos',
        rating: 5,
        comment:
          'Deploying my own secured API with PostgreSQL, webhooks, and Nginx on a real Linux server gave me confidence in technical interviews immediately.',
      },
      {
        name: 'Kemi Balogun',
        role: 'Full-Stack Developer, Abuja',
        rating: 5,
        comment:
          'Daily tutor check-ins and strict schema reviews forced me to think like a production engineer instead of taking shortcuts.',
      },
    ],
    icon: Database,
  },
];

export function getProgrammeBySlug(slug: string | undefined): ProgrammeDetail | undefined {
  if (!slug) return undefined;
  return PROGRAMMES_DATA.find((p) => p.slug === slug);
}

export function getProgrammeByTrack(track: Track): ProgrammeDetail | undefined {
  return PROGRAMMES_DATA.find((p) => p.id === track);
}
