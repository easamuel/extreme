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
  {
    slug: 'learn-backend-development-nigeria',
    title: 'How to Learn Backend Development in Nigeria (Languages, Databases and Live Servers)',
    metaTitle: 'How to Learn Backend Development in Nigeria | Starter Guide',
    metaDescription:
      'A plain beginner guide to Backend Development in Nigeria: compare Node.js, Python, Go, Rust and PHP, learn SQL databases, and deploy real live APIs.',
    category: 'Backend Guide',
    readTime: '6 min read',
    publishedDate: '21 December 2026',
    publishedIso: '2026-12-21',
    author: 'ExtremeSolutions Academy team',
    opening: [
      'Backend development is the part of software users do not see, but rely on every second. One well-built backend powers both websites and mobile apps, handling logins, records, permissions and payments quietly in the background.',
      'If you want to learn backend development in Nigeria, you do not need to learn five languages at once. You need to understand what the main backend languages are good for, pick one solid stack, and master the core fundamentals that transfer to any language later.',
    ],
    sections: [
      {
        heading: 'The Main Backend Languages Explained Plainly',
        paragraphs: [
          'Different companies use different backend languages depending on what they are building. Here is an honest look at the main ones:',
        ],
        bullets: [
          'Node.js (JavaScript and TypeScript): Runs JavaScript on the server. Adding TypeScript catches mistakes early. It is widely used for web and mobile APIs and lets you use one language across frontend and backend.',
          'Python (Django and FastAPI): Clean, readable syntax. Very popular for APIs, automation and software that connects closely with AI and data tools.',
          'Go (Golang): Built for speed and handling many simultaneous requests cleanly. Many fintechs and high-traffic platforms use Go for reliable services.',
          'Rust: Built for top performance and strict memory safety. It is used for demanding infrastructure and systems software. It has a steeper learning curve for a complete beginner, so many developers learn it after mastering basic backend concepts.',
          'PHP (Laravel), Java and C#: Power a huge share of established businesses, schools, banks and enterprise portals across Nigeria and globally.',
        ],
      },
      {
        heading: 'Step 1: Understand How the Web Talks',
        paragraphs: [
          'No single language is the only right one. What matters most is mastering how servers, databases and security work. Once you understand those deeply in one language, picking up Go, Rust or Python later is much easier.',
          'Before installing heavy tools, spend a few days understanding what happens when a phone or browser requests data from a server. Learn the basics of HTTP (Hypertext Transfer Protocol, the language browsers and servers use to talk): requests, responses, status codes like 200, 400, 401, 404 and 500, and JSON (JavaScript Object Notation, the clean text format apps use to exchange data).',
          'Once this clicks, error messages stop looking scary. They start telling you exactly what to fix.',
        ],
      },
      {
        heading: 'Step 2: Pick One Language and Build Real APIs',
        paragraphs: [
          'An API (Application Programming Interface) is the set of URLs a website or mobile app calls to read, create, update or delete data.',
          'Pick one language and stick with it long enough to build working projects. Start with a practical local use case: a small business order tracker, a school attendance API or an event ticket check-in service. Always validate user inputs so bad data never breaks your server.',
        ],
      },
      {
        heading: 'Step 3: Learn SQL and Relational Databases Properly',
        paragraphs: [
          'Tutorials often skip databases or use toy files. Real software runs on SQL (Structured Query Language) databases like PostgreSQL or MySQL.',
          'Learn how to design clean tables, link related records with foreign keys, add indexes so searches stay fast, and use transactions so two steps either succeed together or fail safely together.',
          'For example, when a customer pays for an order, marking the payment as verified and unlocking their account should happen safely in one database transaction.',
        ],
      },
      {
        heading: 'Step 4: Practise Authentication and Real Security',
        paragraphs: [
          'Most beginner projects break down here. Learn how to hash passwords properly (never store plain-text passwords), issue HTTP-only cookies or tokens, and enforce role checks so a regular user can never open an admin route.',
          'Also check ownership on every request. A user should never be able to view someone else receipt or profile just by changing an ID in the URL.',
        ],
      },
      {
        heading: 'Step 5: Handle Payments and Live Deployment',
        paragraphs: [
          'In Nigeria, real software often connects to payment gateways like Monnify, Paystack or Flutterwave. Learn how payment webhooks work: verifying the signature and confirming the transaction directly with the gateway server before activating a user.',
          'Finally, put your API live on a Linux VPS (Virtual Private Server) behind Nginx with HTTPS. Knowing how to deploy and read server logs is what separates someone who follows videos from a real backend developer.',
        ],
        programmeLink: { label: 'Backend Development', to: '/programmes/backend-development' },
      },
      {
        heading: 'Common Mistakes Beginners Make',
        paragraphs: ['Watch out for these three habits that slow down most new learners:'],
        bullets: [
          'Switching languages every month: Jumping from Node.js to Python to Go to Rust before finishing one full project resets your progress. Master the fundamentals in one stack first.',
          'Watching without typing: Watching a six-hour video feels productive, but you only remember what you actually build and debug yourself.',
          'Skipping deployment: Code that only runs on localhost is half-finished. Always deploy your projects so real people can test them live.',
        ],
      },
    ],
    closingHeading: 'Build Your First Production Backend With 1-on-1 Guidance',
    closingParagraphs: [
      'At ExtremeSolutions Academy, our Backend Development track teaches these exact fundamentals using Node.js, TypeScript, PostgreSQL, API security, payment webhooks and Linux deployment, with live classes and 1-on-1 code reviews so you build a strong foundation you can carry into any backend language.',
      'Next cohort starts in January 2027. Spaces are limited, so enrol early.',
    ],
  },
  {
    slug: 'switch-to-tech-without-cs-degree-nigeria',
    title: 'Can You Switch Into Tech in Nigeria Without a Computer Science Degree?',
    metaTitle: 'Can You Switch to Tech in Nigeria Without a CS Degree?',
    metaDescription:
      'Wondering if you can enter tech in Nigeria without a Computer Science degree? Learn what teams actually check, which tracks fit best and how to start.',
    category: 'Career Switch',
    readTime: '5 min read',
    publishedDate: '21 December 2026',
    publishedIso: '2026-12-21',
    author: 'ExtremeSolutions Academy team',
    opening: [
      'Yes. You can switch into tech in Nigeria without studying Computer Science at university.',
      'Across Lagos, Abuja, Port Harcourt and remote teams around the world, people who studied Accounting, Economics, Microbiology, Mass Communication, Law or Engineering are building software, running AI workflows and managing digital products every day.',
      'What matters is not what is written on your JAMB admission letter or NYSC discharge certificate. What matters is whether you can build real, working solutions and explain how you built them.',
    ],
    sections: [
      {
        heading: 'What Tech Teams Actually Check',
        paragraphs: [
          'When a founder or engineering lead evaluates a beginner or career-switcher, they rarely ask for your university transcript first. They look at four practical things:',
        ],
        bullets: [
          'Real work you can show: A live link, a working app, a clean GitHub repository, an automated workflow or a well-structured product document.',
          'How clearly you think: Can you explain why you built something a certain way, and what you did when it broke?',
          'Reliability: Do you meet deadlines, take feedback without getting defensive, and follow through?',
          'Your background advantage: Coming from banking, operations, customer support, teaching or sales often helps you understand real business problems faster than someone who only knows theory.',
        ],
      },
      {
        heading: 'Best Starting Tracks If You Have Zero Coding Background',
        paragraphs: [
          'Every track at ExtremeSolutions Academy welcomes committed beginners, but some feel more natural depending on where you are coming from:',
        ],
        bullets: [
          'Product Management: Great if you already organise teams, handle clients, run operations or enjoy solving user problems without writing code full-time.',
          'No-Code Web Development: Great if you want to build real websites, portals and dashboards quickly using visual tools and databases.',
          'AI Automation: Great if you notice repetitive office work and want to build automated systems that save businesses hours every week.',
          'Frontend or Backend Development: Great if you are ready to learn coding properly from scratch and build web and mobile applications.',
          'AI Software Development: Great if you want to combine coding with modern AI tools to build smart software products.',
        ],
        programmeLink: { label: 'Explore all six programmes', to: '/programmes' },
      },
      {
        heading: 'How to Make the Switch Without Burning Out',
        paragraphs: [
          'Many career-switchers work full-time jobs, run small businesses or are serving in NYSC while learning. Trying to study six hours a day usually leads to quitting by week three.',
          'Instead, build a steady weekly rhythm:',
        ],
        bullets: [
          'Pick one track and ignore every other trend for the next 10 weeks.',
          'Protect fixed study hours every week, even if it is two focused hours in the evening after traffic or on weekends.',
          'Build instead of only watching. Turn every lesson into a small piece of real work you can test.',
          'Get regular feedback. Having a mentor review your work early stops small misunderstandings from turning into weeks of frustration.',
        ],
      },
      {
        heading: 'Common Myths That Hold People Back',
        paragraphs: ['Do not let these three myths stop you from starting:'],
        bullets: [
          'I am too bad at maths: Most web development, no-code, automation and product roles require clear everyday logic, not advanced university calculus.',
          'I am too late to start: People switch into tech in their 20s, 30s and 40s. Steady work beats starting young and drifting.',
          'I need a high-end laptop first: A clean, reliable laptop and consistent internet access are enough to learn and build real projects.',
        ],
      },
    ],
    closingHeading: 'Start Building With 1-on-1 Support',
    closingParagraphs: [
      'At ExtremeSolutions Academy, we built our programmes for beginners and career-switchers who want live classes, 1-on-1 mentorship and real weekly builds instead of guessing alone.',
      'Next cohort starts in January 2027. Spaces are limited, so enrol early.',
    ],
  },
  {
    slug: '1-on-1-mentorship-vs-self-learning-tutorials',
    title: '1-on-1 Tech Mentorship vs Watching Free Tutorials Alone',
    metaTitle: '1-on-1 Tech Mentorship vs Free Tutorials: Honest Comparison',
    metaDescription:
      'Can you learn tech in Nigeria from free YouTube videos alone, or is 1-on-1 mentorship worth it? Compare both honestly so you stop getting stuck.',
    category: 'Learning Strategy',
    readTime: '5 min read',
    publishedDate: '21 December 2026',
    publishedIso: '2026-12-21',
    author: 'ExtremeSolutions Academy team',
    opening: [
      'Free tutorials on YouTube, blogs and documentation have never been easier to find. So it is fair to ask: why pay for a mentor-led programme when so much material is already free online?',
      'The honest answer is that free tutorials are great for looking up a specific topic, but most beginners get stuck when they try to learn a whole career from random videos alone.',
      'Here is a clear look at what works with self-learning, where it breaks down, and what changes when you have a real 1-on-1 mentor checking your work.',
    ],
    sections: [
      {
        heading: 'Where Free Tutorials Actually Work Well',
        paragraphs: ['Self-learning is not useless. It works well when:'],
        bullets: [
          'You already know the basics and just need to look up how a specific library or tool works.',
          'You have strong personal discipline and already know how to read documentation and debug errors on your own.',
          'You are exploring a topic lightly before deciding if you want to commit to it.',
        ],
      },
      {
        heading: 'Where Most Self-Learners Get Stuck',
        paragraphs: [
          'When beginners rely only on free videos, the same four problems show up again and again:',
        ],
        bullets: [
          'Tutorial loop: You follow along cleanly while the instructor types, everything works, and you feel confident. The next day, you open a blank folder to build your own idea and freeze.',
          'Hours lost on small errors: A single missing comma, wrong folder path or outdated package version can eat up two evenings and half your data bundle when you have nobody to ask.',
          'No order: One video tells you to learn React first, another says start with Python, another says switch to Rust. Without a fixed roadmap, you spend months restarting from chapter one.',
          'Nobody reviews your work: Even when your code runs, you do not know if it is clean, safe or built the way real teams expect.',
        ],
      },
      {
        heading: 'What Changes With 1-on-1 Mentorship and Live Classes',
        paragraphs: [
          'A structured programme with 1-on-1 mentorship is not about hiding secret information that does not exist on the internet. It is about removing the friction that makes most learners quit:',
        ],
        bullets: [
          'A clear weekly roadmap: You know what to learn this week, what to build, and what comes next.',
          'Real feedback on your actual work: A tutor reads your code, product document or workflow and shows you what to fix and why.',
          'Fast unblocking: Instead of staring at a red error message for three days, you get direct guidance and keep moving.',
          'Accountability: Live classes and regular check-ins keep you consistent even on weeks when Lagos traffic, work or power issues make you want to postpone studying.',
        ],
        programmeLink: { label: 'See how the Academy works', to: '/how-it-works' },
      },
      {
        heading: 'How to Know Which Option Fits You Right Now',
        paragraphs: ['Be honest with yourself about the last six months:'],
        bullets: [
          'If you have already built and shipped working projects on your own using free resources, keep going and use paid mentorship only when you want to level up faster.',
          'If you have watched dozens of tutorials, bookmarked threads and bought cheap recorded courses yet still cannot build a complete project from scratch, more videos will not fix the problem. Structure and 1-on-1 mentorship will.',
        ],
      },
    ],
    closingHeading: 'Learn and Become a Solution',
    closingParagraphs: [
      'At ExtremeSolutions Academy, every programme combines live online classes, weekly real-world builds and 1-on-1 mentorship so you stop watching from the sidelines and start building real solutions.',
      'Next cohort starts in January 2027. Spaces are limited, so enrol early.',
    ],
  },
];

export function getGuideBySlug(slug: string | undefined): GuideArticle | undefined {
  if (!slug) return undefined;
  return GUIDES_DATA.find((g) => g.slug === slug);
}
