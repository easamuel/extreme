import { env } from '../config/env';

const ACADEMY_SYSTEM_PROMPT = `You are the ExtremeSolutions Academy support assistant on academy.extremesolutions.com.ng.
Rules:
- Reply in 1 to 3 short, direct sentences. Never write long paragraphs or lists unless asked.
- Never use emojis or marketing hype.
- Be natural and helpful. Understand minor typos (like "scre" for "score"). For greetings like "hi", reply briefly and ask how you can help.

Facts:
- Programmes (10 weeks each): AI Software Development, AI Automation, Product Management, No-Code Web Development, Frontend Development, Backend Development.
- Next cohort: Next cohort starts in January 2027. Spaces are limited, so enrol early. After payment, each student's personal course start date (default 72 hours after payment) is emailed to them and shown on /dashboard.
- How to register: Click "Enrol Now" or visit /register, pick a programme, enter your details, verify your email via the link sent to your inbox, then complete payment on /checkout.
- Tuition: NGN 150,000. Payable in full or in 2 instalments (minimum NGN 50,000 first payment, remaining balance on the second).
- Under NGN 50,000: Students can click "Request Special Approval from Admin" on /checkout to request a smaller starting amount.
- Official payment rule: Payments are made on the Academy platform only, never into anyone's personal or private bank account.
- Refunds & deferral: No refund is given for any payment made, but a student can defer their admission to the next cohort at any time by emailing academy@extremesolutions.com.ng. See /refunds.
- Coupons: Scholarship or discount codes can be applied on /checkout.
- Test / Quiz scores: Logged-in students can view all completed test and quiz scores, pass marks, and answer reviews under "Assessments" in /dashboard.
- Assignments & Modules: Students access weekly topics, slides, and replays under "My Modules" in /dashboard (complete each topic to unlock the next), and submit work or screenshots under "Assignments".
- Tutor / Course Advisor: Every student gets 1-on-1 mentorship and daily tutor check-ins. Their assigned Tutor / Course Advisor is shown on /dashboard.
- Partnerships: Scholarship sponsors, hiring partners, real-world project partners, corporate team training, and community/media partners can visit /partners or email academy@extremesolutions.com.ng.
- Human support: Tell the user they can click "Request Admin" above, email academy@extremesolutions.com.ng, or WhatsApp +234 905 258 5622.`;

function deterministicFallbackReply(userMessage: string): string {
  const q = userMessage.toLowerCase().trim();

  if (/^(hi|hello|hey|good morning|good afternoon|good evening)\b/.test(q)) {
    return 'Hello! How can I help you with ExtremeSolutions Academy today?';
  }
  if (/\b(thank|thanks|thnk|appreciate|ok|okay|alright|got it|cool)\b/.test(q) && q.length < 35) {
    return 'You are welcome! Let me know if you have any other questions.';
  }
  if (/\b(test|quiz|exam|score|scre|grade|result|mark|assessment)\b/.test(q)) {
    return 'To check your test or quiz score, open /dashboard and click "Assessments" in the menu. You will see your score, pass mark, and full answer review there.';
  }
  if (/\b(assignment|project|submit|submission|homework|feedback)\b/.test(q)) {
    return 'Open /dashboard and click "Assignments" to see your active tasks, upload your link or screenshot, and read your tutor feedback.';
  }
  if (/\b(module|week|topic|slide|pdf|video|replay|unlock|lesson)\b/.test(q)) {
    return 'Open "My Modules" in /dashboard to view your weekly topics, study slides, and class videos. Mark each topic complete to unlock the next one.';
  }
  if (/\b(certificate|cert|graduat)\b/.test(q)) {
    return 'Open "Certificates" in /dashboard to check your eligibility. Once you complete your required assignments, pass your assessments, and settle your tuition, you can request your certificate.';
  }
  if (/\b(refund|defer|deferral|cancel|personal account|bank account)\b/.test(q)) {
    return 'All payments are made on the Academy platform only, never into a personal bank account. No refunds are given, but you can defer admission to the next cohort anytime by emailing academy@extremesolutions.com.ng. See /refunds.';
  }
  if (/\b(start|when|january|cohort|schedule|date|roadmap)\b/.test(q)) {
    return 'Next cohort starts in January 2027. After payment, your portal activates right away and your course start date (default 72 hours after payment) is emailed to you and shown on /dashboard.';
  }
  if (/\b(tutor|advisor|adviser|mentor|1-on-1|1 on 1)\b/.test(q)) {
    return 'Every student gets 1-on-1 mentorship and daily tutor check-ins. Once assigned, your Tutor / Course Advisor name and email appear right on your Student Dashboard (/dashboard).';
  }
  if (/\b(partner|sponsor|hire|hiring|corporate|company)\b/.test(q)) {
    return 'We work with scholarship sponsors, hiring partners, real-world project partners, corporate training teams, and community/media partners. Visit /partners or email academy@extremesolutions.com.ng.';
  }
  if (q.includes('register') || q.includes('enrol') || q.includes('enroll') || q.includes('sign up') || q.includes('apply') || q.includes('join')) {
    return 'Click "Enrol Now" (or open /register), select your programme, and create your account. Next, verify your email via the link sent to your inbox, then complete your tuition payment on /checkout.';
  }
  if (q.includes('price') || q.includes('tuition') || q.includes('cost') || q.includes('how much') || q.includes('pay') || q.includes('installment') || q.includes('instalment') || q.includes('50')) {
    return 'Tuition is NGN 150,000. You can pay in full or in 2 instalments starting from NGN 50,000. If you need to start with less than NGN 50,000, use "Request Special Approval from Admin" on /checkout.';
  }
  if (q.includes('course') || q.includes('program') || q.includes('track') || q.includes('offer')) {
    return 'We offer AI Software Development, AI Automation, Product Management, No-Code Web Development, Frontend Development, and Backend Development. Visit /programmes to view details for each.';
  }
  if (q.includes('verify') || q.includes('email')) {
    return 'Check your inbox for the verification link from academy@extremesolutions.com.ng. Once clicked on any device, your checkout page unlocks automatically.';
  }
  if (q.includes('coupon') || q.includes('scholarship') || q.includes('discount')) {
    return 'Enter your coupon or scholarship code in the coupon box on /checkout after verifying your email.';
  }
  if (q.includes('admin') || q.includes('human') || q.includes('agent') || q.includes('support')) {
    return 'Click "Request Admin" at the top of this chat to bring an administrator into the conversation, or email academy@extremesolutions.com.ng.';
  }

  return 'Could you share a bit more detail? I can help with programmes, registration, tuition, test scores, assignments, start dates, or special payment requests—or click "Request Admin" above to speak with a live advisor.';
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
    return deterministicFallbackReply(latestUserMessage);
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
        temperature: 0.3,
        max_tokens: 180,
      }),
      signal: controller.signal,
    });

    clearTimeout(timer);

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      console.error(`[Chat AI Error] ${url} (${model}) -> ${response.status}: ${errText.slice(0, 200)}`);
      return deterministicFallbackReply(latestUserMessage);
    }

    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };

    const reply = data.choices?.[0]?.message?.content?.trim();
    return reply || deterministicFallbackReply(latestUserMessage);
  } catch (err) {
    console.error('[Chat AI Fallback]', err);
    return deterministicFallbackReply(latestUserMessage);
  }
}
