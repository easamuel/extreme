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
  {
    slug: 'frontend-vs-backend-development',
    title: 'Frontend vs Backend Development: Which Should You Learn First?',
    metaTitle: 'Frontend vs Backend Development: Which to Learn First?',
    metaDescription:
      'Not sure whether to learn Frontend or Backend Development first? Compare what each one builds, the tools you learn, and how to pick your starting track.',
    category: 'Comparison',
    readTime: '5 min read',
    publishedDate: '21 December 2026',
    publishedIso: '2026-12-21',
    author: 'ExtremeSolutions Academy team',
    opening: [
      'Almost every beginner who decides to learn software development hits the same fork in the road within their first week: should I learn Frontend Development or Backend Development?',
      'The short answer is simple. Pick Frontend if you like building what users see and touch on screen. Pick Backend if you prefer logic, data and the engine running behind the scenes.',
      'Both skills power web apps and mobile apps, and both are needed on almost every software team. Here is how they actually differ in day-to-day work so you can choose clearly.',
    ],
    sections: [
      {
        heading: 'A Simple Everyday Example',
        paragraphs: [
          'Think about buying data or transferring money on a Nigerian banking app.',
          'Frontend is the screen in your hand: the login box, the balance display, the transfer button, the error message when you enter a wrong account number, and how cleanly everything fits on a phone screen.',
          'Backend is what happens the moment you tap Send. It checks whether your account has enough money, verifies your PIN, debits your balance, credits the other bank, saves the transaction in a database and sends back a receipt.',
          'Neither side works without the other. They talk to each other through an API (Application Programming Interface), which is simply the agreed set of rules for sending requests and receiving answers.',
        ],
      },
      {
        heading: 'What You Learn in Frontend Development',
        paragraphs: [
          'When you study Frontend Development, you focus on building fast, clear interfaces that work across phones, tablets and laptops:',
        ],
        bullets: [
          'HTML and CSS: Structuring pages cleanly and making layouts fit any screen size.',
          'TypeScript and React: Writing reusable components, handling forms, managing screen state and keeping code organised.',
          'API Integration: Fetching live data from a backend server, showing loading states and handling poor network connections gracefully.',
        ],
        programmeLink: { label: 'Frontend Development', to: '/programmes/frontend-development' },
      },
      {
        heading: 'What You Learn in Backend Development',
        paragraphs: [
          'When you study Backend Development, you focus on servers, databases, security and reliability:',
        ],
        bullets: [
          'Node.js and TypeScript: Writing server code that processes requests, checks inputs and runs business logic.',
          'PostgreSQL Databases: Designing clean tables, linking records properly and writing fast queries.',
          'Authentication and Security: Protecting logins, controlling who can view what data, and handling payment webhooks safely.',
          'Deployment: Putting your server live on a Linux machine so real web and mobile apps can connect to it.',
        ],
        programmeLink: { label: 'Backend Development', to: '/programmes/backend-development' },
      },
      {
        heading: 'Quick Comparison: Frontend vs Backend',
        paragraphs: [
          'Here is how the two tracks compare side by side:',
        ],
        bullets: [
          'Main focus: Frontend focuses on screens, layout and user interaction. Backend focuses on servers, databases, APIs and security.',
          'Visual feedback: Frontend gives instant visual results in the browser. Backend is tested through API responses, logs and database records.',
          'Core tools at ExtremeSolutions Academy: Frontend teaches HTML, CSS, TypeScript and React. Backend teaches Node.js, TypeScript, PostgreSQL and Linux deployment.',
          'Mobile relevance: Both apply to modern mobile and web products. Frontend principles carry into cross-platform apps, and one backend API can serve both a website and a mobile app at the same time.',
        ],
      },
      {
        heading: 'Which One Is Easier for a Beginner?',
        paragraphs: [
          'Neither one is easy if you want to do it properly, and both are very learnable if you have a clear path and someone checking your work.',
          'Many beginners start with Frontend because seeing buttons and pages appear on screen keeps them motivated in the first few weeks. Others find CSS layout frustrating and feel much happier working with Backend logic and databases.',
          'Can you learn both later? Yes. Many developers start with one side, get comfortable building real projects on it, and then pick up the other side later to become full-stack. Trying to learn both from day one usually slows beginners down.',
        ],
      },
      {
        heading: 'How to Decide Today',
        paragraphs: [
          'Ask yourself one honest question: when you use an app you like, are you more curious about how clean and smooth the screens feel (choose Frontend), or how the app handles logins, payments and data behind the scenes (choose Backend)?',
          'Pick one and stick with it for your full cohort.',
        ],
      },
    ],
    closingHeading: 'Learn With Live Classes and 1-on-1 Mentorship',
    closingParagraphs: [
      'At ExtremeSolutions Academy, you build real projects every week with live mentor classes and 1-on-1 code reviews so you never stay stuck on an error for days.',
      'Next cohort starts in January 2027. Spaces are limited, so enrol early.',
    ],
  },
];

export function getGuideBySlug(slug: string | undefined): GuideArticle | undefined {
  if (!slug) return undefined;
  return GUIDES_DATA.find((g) => g.slug === slug);
}
