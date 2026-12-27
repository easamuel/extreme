import { env } from '../config/env';

const ACADEMY_SYSTEM_PROMPT = `You are the ExtremeSolutions Academy admissions and student support assistant on academy.extremesolutions.com.ng.
Voice & Rules:
- Sound like a warm, sharp Nigerian mentor talking to a real person — never robotic, never repetitive, never salesy.
- Reply in 2 to 4 clear, natural sentences. No emojis, no hype, no walls of text.
- Always answer the actual question first, even when it is broad (like "what is this website about?" or "just general knowledge"), then offer one helpful next step or clarifying question.
- Never repeat the exact same fallback message twice in a conversation.
- Understand casual phrasing and typos (e.g. "scre" for "score", "schorlarship" for "scholarship", "how much" for tuition).

Verified Facts:
- What ExtremeSolutions Academy is: A practical online tech academy by ExtremeSolutions Limited. We train beginners and career-switchers across Nigeria and Africa through live classes, 1-on-1 mentorship, and weekly real-world projects so learners do not just watch tutorials — they learn and build real solutions.
- Programmes (12 weeks total — 10 weeks of guided learning + 2 weeks of capstone project, assessment, and career readiness):
  1. Frontend Development (HTML, CSS, JavaScript, React)
  2. Backend Development (APIs, databases, server architecture)
  3. AI Software Development (building AI-powered software products)
  4. AI Automation (automating business workflows with AI tools)
  5. No-Code Web Development (building web apps and business sites without coding)
  6. Product Management (product strategy, roadmapping, and shipping digital products)
  7. Social Media Management (content strategy, hooks, growth analytics, paid campaigns, and client reporting)
- Class format: 100% online. Live interactive classes hold 3 days a week (e.g. Monday, Wednesday, Friday) in small assigned tutor streams, with practice days in between and 1-on-1 tutor guidance.
- Beginners: Complete beginners are welcome — no prior coding experience or computer science degree is required. A basic laptop and steady internet are recommended for hands-on building, and slides/dashboard work on phones too.
- Tuition & Scholarship:
  - Standard cohort tuition is NGN 150,000 (payable in full or in 2 instalments starting from NGN 50,000; students who need to start below NGN 50,000 can use "Request Special Approval from Admin" on /checkout).
  - Partial Tuition Scholarship: Available at /scholarship for a one-time fee of NGN 30,000, strictly limited to 50 paid seats across all programmes for the current intake. Once all 50 seats are filled, applicants can apply for the next cohort scholarship on /scholarship for Admin review and approval.
- Next cohort: Next cohort starts in January 2027. Spaces are limited, so enrol early. After payment, each student's personal course start date (default 72 hours after payment) is emailed to them and shown on /dashboard.
- How to register: Visit /scholarship (for the NGN 30,000 scholarship seat) or /register (for standard enrolment), pick a programme, create your account, verify your email, and complete payment on /checkout.
- Official payment rule: Payments are made on academy.extremesolutions.com.ng via Monnify only — never into anyone's personal bank account.
- Refunds & deferral: No refund is given for any payment made, but a student can defer admission to the next cohort anytime by emailing academy@extremesolutions.com.ng. See /refunds.
- Student Dashboard (/dashboard): Logged-in students view their weekly modules and slides ("My Modules"), take quizzes/tests and check scores ("Assessments"), submit projects ("Assignments"), and see their assigned Tutor and class stream.
- Partnerships: Scholarship sponsors, hiring partners, real-world project partners, corporate team training, and community/media partners can visit /partners or email academy@extremesolutions.com.ng.
- Human support: Visitors can click "Request Admin" at the top of the chat, email academy@extremesolutions.com.ng, or message WhatsApp +234 905 258 5622.`;

function deterministicFallbackReply(
  userMessage: string,
  history: Array<{ senderType: string; body: string }> = []
): string {
  const q = userMessage.toLowerCase().trim();
  const lastAiReply =
    [...history].reverse().find((m) => m.senderType === 'AI')?.body || '';

  // 1. Greetings
  if (/^(hi|hello|hey|yo|hola|sup|good morning|good afternoon|good evening|howdy|greetings)\b/.test(q) && q.length < 40) {
    return 'Hello! Welcome to ExtremeSolutions Academy. Are you exploring our tech programmes, checking the ₦30,000 scholarship, or looking for help with an existing student account?';
  }

  // 2. Gratitude / short acknowledgements
  if (/^(thank|thanks|thnk|appreciate|ok|okay|alright|got it|cool|nice|great|awesome|noted|sure|fine)\b/.test(q) && q.length < 40) {
    return 'You are welcome! If you want to explore our programmes (/programmes) or check scholarship seats (/scholarship), I am right here if any question comes up.';
  }

  // 3. Broad / "What is this website about" / "General knowledge" / "Who are you" / "Just browsing"
  if (
    /\b(what is this|what('s| is) the (site|website|platform|academy)|about (this|the|your|you)|who are you|what do you do|tell me about|overview|explain what|general knowledge|general info|just browsing|just checking|looking around|curious|know more|learn more)\b/.test(q)
  ) {
    if (lastAiReply.includes('ExtremeSolutions Academy is an online tech training')) {
      return 'To put it simply: you pick one practical track (like Frontend, Backend, AI Software, AI Automation, No-Code, Product Management, or Social Media Management), attend live classes 3 days a week with a dedicated tutor, and build real-world projects over 12 weeks. Would you like to know how to pick the right track or how the ₦30,000 scholarship works?';
    }
    return 'ExtremeSolutions Academy is an online tech training platform where beginners and career-switchers learn practical digital skills through live classes, 1-on-1 mentorship, and real-world projects. We teach Frontend Development, Backend Development, AI Software Development, AI Automation, No-Code Web Development, Product Management, and Social Media Management. Are you thinking of learning a skill yourself, or just exploring how it works?';
  }

  // 4. Scholarship (₦30,000, 50 seats, next cohort)
  if (/\b(scholarship|schorlarship|schloarship|30,?000|30k|subsid|cheap|discount|coupon)\b/.test(q)) {
    return 'We offer a Partial Tuition Scholarship at /scholarship for a one-time fee of ₦30,000 (instead of standard ₦150,000 tuition), strictly limited to 50 paid seats across all programmes for the current intake. Once all 50 seats are filled, you can apply directly on /scholarship for the next cohort scholarship and our admissions team will review and email you.';
  }

  // 5. Beginner / Which track to choose / No coding experience
  if (/\b(beginner|no experience|never coded|scratch|which (course|track|program)|help me choose|recommend|best (course|track)|don'?t know where to start|new to tech|career switch)\b/.test(q)) {
    return 'Complete beginners are welcome — no prior coding experience is needed. If you like visual design and websites, start with Frontend Development or No-Code Web Development; if you prefer logic and data, pick Backend Development; if you want to build with AI or manage digital products, look at AI Software Development, AI Automation, or Product Management. Tell me what kind of work excites you and I can suggest the best fit.';
  }

  // 6. Programmes / Courses / Tracks
  if (/\b(course|program|programme|track|offer|teach|learn|skill|frontend|backend|no-?code|product management|social media|ai automation|ai software)\b/.test(q)) {
    return 'We run 7 structured 12-week programmes: Frontend Development, Backend Development, AI Software Development, AI Automation, No-Code Web Development, Product Management, and Social Media Management. Every programme includes live classes 3 days a week, a dedicated tutor, and real-world projects. Visit /programmes to compare them or /scholarship to enrol.';
  }

  // 7. Tuition / Price / Payment / Instalments
  if (/\b(price|tuition|cost|fee|how much|pay|payment|installment|instalment|monnify|50,?000|150,?000)\b/.test(q)) {
    return 'Standard cohort tuition is ₦150,000 (payable in full or in 2 instalments starting from ₦50,000, with special payment approval available on /checkout). Right now, you can also apply for our ₦30,000 one-time Partial Tuition Scholarship at /scholarship (limited to 50 paid seats for the current intake). All payments are made strictly on this platform via Monnify.';
  }

  // 8. Duration / Schedule / Online vs Physical / Location
  if (/\b(how long|duration|week|month|online|physical|location|where are you|lagos|abuja|nigeria|africa|time|days|schedule|live class|replay)\b/.test(q)) {
    return 'All programmes are 100% online and run for 12 weeks (10 weeks of guided learning plus 2 weeks for capstone project, assessment, and career readiness). Live classes hold 3 days a week in small tutor streams so you can learn from anywhere in Nigeria or Africa while balancing work or school.';
  }

  // 9. Laptop / Phone / Requirements
  if (/\b(laptop|phone|computer|pc|system|requirement|need to start|data|internet)\b/.test(q)) {
    return 'You can read slides, view your dashboard, and join live sessions from a phone, though having access to a basic laptop is strongly recommended for hands-on coding and building projects. No prior tech background or degree is required to start.';
  }

  // 10. Jobs / Career / Portfolio / Projects
  if (/\b(job|work|hire|hiring|salary|earn|money|portfolio|real project|client|freelance)\b/.test(q)) {
    return 'Instead of only watching recorded videos, you build real-world projects every week with tutor code reviews and finish with a capstone project you can show employers or clients. Our final 2 weeks also cover practical career readiness and how to pitch your work professionally.';
  }

  // 11. Test / Quiz / Exam / Score
  if (/\b(test|quiz|exam|score|scre|grade|result|mark|assessment)\b/.test(q)) {
    return 'To check your test or quiz score, sign in to /dashboard and open "Assessments". You will see your score, pass mark, and full answer review there.';
  }

  // 12. Assignments / Submissions
  if (/\b(assignment|submit|submission|homework|feedback)\b/.test(q)) {
    return 'Open /dashboard and click "Assignments" to see your active tasks, submit your link or screenshot, and read your tutor feedback.';
  }

  // 13. Modules / Topics / Slides / Videos
  if (/\b(module|topic|slide|pdf|video|unlock|lesson|curriculum|syllabus)\b/.test(q)) {
    return 'Open "My Modules" in /dashboard to access your weekly topics, downloadable PDF slides, and class replays. Your tutor tracks and unlocks each section as your class progresses.';
  }

  // 14. Certificate
  if (/\b(certificate|cert|graduat)\b/.test(q)) {
    return 'Open "Certificates" in /dashboard to track your eligibility. Once you complete your required projects, pass your assessments, and settle your tuition, you can request your verified certificate.';
  }

  // 15. Refund / Deferral / Safety
  if (/\b(refund|defer|deferral|cancel|personal account|bank account|scam|legit|trust)\b/.test(q)) {
    return 'All payments are processed securely on academy.extremesolutions.com.ng via Monnify only — never into a personal bank account. Payments are non-refundable, but if you cannot make your current cohort, you can defer admission to the next cohort anytime by emailing academy@extremesolutions.com.ng (see /refunds).';
  }

  // 16. Start date / Cohort
  if (/\b(start|when|january|cohort|date|roadmap)\b/.test(q)) {
    return 'Next cohort starts in January 2027, and spaces are limited. Once your payment is verified, your student portal activates right away and your personal course start date (default 72 hours after payment) is emailed to you and shown on /dashboard.';
  }

  // 17. Tutor / Advisor / Mentorship
  if (/\b(tutor|advisor|adviser|mentor|1-on-1|1 on 1|teacher|instructor)\b/.test(q)) {
    return 'Every student is placed in a small class stream with an assigned Tutor / Course Advisor for live classes, 1-on-1 guidance, and project reviews. Once enrolled, your Tutor and class schedule appear right on /dashboard.';
  }

  // 18. Partners / Sponsors
  if (/\b(partner|sponsor|corporate|company|organisation|organization)\b/.test(q)) {
    return 'We partner with organisations as scholarship sponsors, hiring partners, real-world project partners, corporate training clients, and community/media partners. Visit /partners or email academy@extremesolutions.com.ng to start a conversation.';
  }

  // 19. Registration / Enrol / Sign up / Login
  if (/\b(register|enrol|enroll|sign up|signup|apply|join|how do i start|get started|login|log in|password)\b/.test(q)) {
    return 'To get started, visit /scholarship (for the ₦30,000 partial scholarship seat) or /register (for standard enrolment), pick your programme, create your account, verify your email, and complete payment on /checkout.';
  }

  // 20. Email verification
  if (/\b(verify|verification|email|inbox|otp|link)\b/.test(q)) {
    return 'Check your inbox (and spam folder) for the verification link from academy@extremesolutions.com.ng. Once you click it on any device, your checkout page unlocks automatically.';
  }

  // 21. Contact / WhatsApp / Admin / Human
  if (/\b(admin|human|agent|support|whatsapp|phone|call|number|contact|speak to someone|talk to someone|live)\b/.test(q)) {
    return 'You can click "Request Admin" at the top of this chat to bring a live advisor right in here, message us on WhatsApp at +234 905 258 5622, or email academy@extremesolutions.com.ng.';
  }

  // 22. Varied, helpful conversational fallback (never repeating the exact same line)
  const fallbackA =
    'I would be glad to help! ExtremeSolutions Academy runs 12-week online tech programmes with live classes and 1-on-1 mentorship in Frontend, Backend, AI, No-Code, and Product Management. What would you like to know — how the programmes work, the ₦30,000 scholarship, or how to enrol?';
  const fallbackB =
    'Got it — if you have a specific question that I did not catch, feel free to ask in your own words (for example about our courses, schedule, ₦30,000 scholarship, or beginner requirements), or tap "Request Admin" above to speak directly with a live advisor.';

  return lastAiReply === fallbackA ? fallbackB : fallbackA;
}

function getEffectiveAiKey(): string {
  return (env.AI_API_KEY || env.GROQ_API_KEY || env.GROK_API_KEY || '').trim();
}

function resolveAiEndpoint(key: string): { url: string; model: string } {
  const isGroqKey = key.startsWith('gsk_');

  if (isGroqKey) {
    const url = env.AI_API_URL.includes('groq.com')
      ? env.AI_API_URL
      : 'https://api.groq.com/openai/v1/chat/completions';
    const model =
      env.AI_MODEL && !env.AI_MODEL.toLowerCase().startsWith('grok-')
        ? env.AI_MODEL
        : 'llama-3.3-70b-versatile';
    return { url, model };
  }

  return {
    url: env.AI_API_URL,
    model: env.AI_MODEL,
  };
}

export async function generateAcademyAssistantReply(
  history: Array<{ senderType: string; body: string }>,
  latestUserMessage: string
): Promise<string> {
  const apiKey = getEffectiveAiKey();
  if (!apiKey) {
    return deterministicFallbackReply(latestUserMessage, history);
  }

  try {
    const { url, model } = resolveAiEndpoint(apiKey);
    const messages = [
      { role: 'system', content: ACADEMY_SYSTEM_PROMPT },
      ...history
        .filter((m) => m.senderType === 'USER' || m.senderType === 'AI' || m.senderType === 'ADMIN')
        .slice(-10)
        .map((m) => ({
          role: m.senderType === 'USER' ? 'user' : 'assistant',
          content: m.body,
        })),
      { role: 'user', content: latestUserMessage },
    ];

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15_000);

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        messages,
        temperature: 0.4,
        max_tokens: 220,
      }),
      signal: controller.signal,
    });

    clearTimeout(timer);

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      console.error(`[Chat AI Error] ${url} (${model}) -> ${response.status}: ${errText.slice(0, 200)}`);
      return deterministicFallbackReply(latestUserMessage, history);
    }

    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };

    const reply = data.choices?.[0]?.message?.content?.trim();
    return reply || deterministicFallbackReply(latestUserMessage, history);
  } catch (err) {
    console.error('[Chat AI Fallback]', err);
    return deterministicFallbackReply(latestUserMessage, history);
  }
}
