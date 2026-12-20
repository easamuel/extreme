export interface GuideSection {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
  programmeLink?: { label: string; to: string };
}

export interface GuideArticle {
  slug: string;
  title: string;
  metaTitle: string;
  metaDescription: string;
  category: string;
  readTime: string;
  publishedDate: string;
  publishedIso: string;
  author: string;
  opening: string[];
  sections: GuideSection[];
  closingHeading: string;
  closingParagraphs: string[];
}

export const GUIDES_DATA: GuideArticle[] = [
  {
    slug: 'tech-skills-to-learn-in-nigeria-2027',
    title: 'Tech Skills to Learn in Nigeria in 2027 (If You Want to Build Real Things)',
    metaTitle: 'Tech Skills to Learn in Nigeria in 2027 | ExtremeSolutions',
    metaDescription:
      'Choosing a tech skill in Nigeria for 2027? Compare AI, Frontend, Backend, No-Code and Product Management in plain English so you pick one and build.',
    category: 'Career Guide',
    readTime: '5 min read',
    publishedDate: '21 December 2026',
    publishedIso: '2026-12-21',
    author: 'ExtremeSolutions Academy team',
    opening: [
      'If you want to learn a tech skill in Nigeria in 2027, the best starting point is not the trendiest title on X. It is a skill that lets you build something useful for real people, and that fits how you think.',
      'Right now, six practical tracks stand out for beginners and career-switchers: Frontend Development, Backend Development, AI Software Development, AI Automation, No-Code Web Development and Product Management.',
      'Below is a plain breakdown of what each one actually involves, what you will build, and how to pick one without wasting three months jumping between tutorials.',
    ],
    sections: [
      {
        heading: '1. Frontend Development (Web and Mobile Interfaces)',
        paragraphs: [
          'Frontend development is everything a user sees and taps on a screen. When you open a banking app, order food online or check an exam result portal, a frontend developer built that interface.',
          'You learn HTML, CSS, TypeScript and React. You turn plain designs into clean, fast screens that work properly on mid-range Android phones and slow mobile data.',
          'Pick this if you enjoy visual detail, clear layouts and seeing your work come alive on screen right away.',
        ],
        programmeLink: { label: 'Frontend Development', to: '/programmes/frontend-development' },
      },
      {
        heading: '2. Backend Development (Servers, Databases and APIs)',
        paragraphs: [
          'Backend development is the engine behind the screen. Every time a payment goes through on Paystack, a user logs in, or a school records a student grade, backend code handles the logic and stores the data safely.',
          'You learn Node.js, TypeScript, PostgreSQL databases and APIs (Application Programming Interfaces, the rules that let a mobile or web app talk to a server). You also learn how to deploy live systems on a Linux server.',
          'Pick this if you prefer logic, data and solving how things work under the hood rather than styling buttons.',
        ],
        programmeLink: { label: 'Backend Development', to: '/programmes/backend-development' },
      },
      {
        heading: '3. AI Software Development',
        paragraphs: [
          'AI (Artificial Intelligence) software development is not about typing prompts into a chat box. It is about building real applications that use AI models to answer questions from company documents, extract structured data or trigger tools reliably.',
          'You learn how to connect LLM (Large Language Model) APIs to real software, test outputs and keep apps dependable when real users rely on them.',
          'Pick this if you want to build modern software products that combine regular engineering with AI features.',
        ],
        programmeLink: { label: 'AI Software Development', to: '/programmes/ai-software-development' },
      },
      {
        heading: '4. AI Automation',
        paragraphs: [
          'Many small and growing businesses in Nigeria still copy orders from WhatsApp into Excel by hand, send invoices one by one, or miss customer follow-ups. AI automation fixes repetitive work like that.',
          'You learn how to connect forms, email, databases and AI steps into automated workflows that run cleanly in the background.',
          'Pick this if you like spotting slow manual processes in businesses and turning them into smooth systems.',
        ],
        programmeLink: { label: 'AI Automation', to: '/programmes/ai-automation' },
      },
      {
        heading: '5. No-Code Web Development',
        paragraphs: [
          'Not every business needs custom code written from scratch. No-code web development lets you build working websites, booking portals and client dashboards using visual builders and structured databases.',
          'You can start with zero coding background and still ship real, functional sites for local businesses, churches, schools or personal ideas.',
          'Pick this if you want the fastest route from beginner to shipping working web products.',
        ],
        programmeLink: { label: 'No-Code Web Development', to: '/programmes/no-code-web-development' },
      },
      {
        heading: '6. Product Management',
        paragraphs: [
          'A product manager decides what a team should build, why it matters to users, and what done looks like before developers write a line of code.',
          'You learn how to talk to real users, write a clear PRD (Product Requirements Document), sketch wireframes, work with engineers and track whether a product actually solves the problem.',
          'Pick this if you are good at organising people, asking sharp questions and connecting business needs to technical work, even if you do not want to code full-time.',
        ],
        programmeLink: { label: 'Product Management', to: '/programmes/product-management' },
      },
      {
        heading: 'How to Choose One Skill This Week',
        paragraphs: [
          'Most beginners fail for one simple reason: they try to learn three tracks at the same time. Pick one track based on what you enjoy doing for two hours without getting bored:',
        ],
        bullets: [
          'Enjoy visuals and screens? Start with Frontend Development or No-Code Web Development.',
          'Enjoy logic, databases and systems? Start with Backend Development or AI Software Development.',
          'Enjoy fixing messy business workflows? Start with AI Automation.',
          'Enjoy planning, research and guiding teams? Start with Product Management.',
        ],
      },
      {
        heading: 'What You Actually Need to Begin',
        paragraphs: [
          'You do not need a Computer Science degree, and you do not need an expensive MacBook. A working laptop, steady weekly effort and someone to review your work when you get stuck matter far more.',
        ],
      },
    ],
    closingHeading: 'Ready to Build Instead of Just Watching?',
    closingParagraphs: [
      'At ExtremeSolutions Academy, you learn through live online classes, 1-on-1 mentorship and weekly real projects across all six tracks above.',
      'Next cohort starts in January 2027. Spaces are limited, so enrol early.',
    ],
  },
];

export function getGuideBySlug(slug: string | undefined): GuideArticle | undefined {
  if (!slug) return undefined;
  return GUIDES_DATA.find((g) => g.slug === slug);
}
