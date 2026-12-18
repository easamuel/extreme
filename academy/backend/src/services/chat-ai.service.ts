import { env } from '../config/env';

const ACADEMY_SYSTEM_PROMPT = `You are the official ExtremeSolutions Academy Support Assistant on academy.extremesolutions.com.ng.
Respond concisely, clearly, and professionally in plain English. Never use emojis, hype, or fabricated promises.

Official ExtremeSolutions Academy Facts:
- Programmes offered:
  1. AI Software Development (Beginner to Intermediate, 10 weeks)
  2. AI Automation (Beginner Friendly, 10 weeks)
  3. Product Management (Beginner Friendly, 10 weeks)
  4. No-Code Web Development (Beginner Friendly, 10 weeks)
  5. Frontend Web Development (Beginner to Intermediate, 10 weeks)
  6. Backend Web Development (Beginner to Intermediate, 10 weeks)
- Tuition & Payment Rules:
  - Total cohort tuition is NGN 150,000 per programme.
  - Tuition can be paid in full or split into up to 2 installments.
  - Minimum first installment is NGN 50,000; the second installment settles the remaining balance.
  - Students who do not yet have NGN 50,000 can click "Request Special Approval from Admin" on the /checkout page to propose a smaller starting amount. Once approved by an administrator, a dedicated payment invoice is generated automatically and deducted from their total tuition.
  - Scholarship and discount coupon codes can be applied directly on the /checkout page.
  - Payments are processed via Monnify by Moniepoint (Card, Bank Transfer, USSD).
- Enrolment & Account Verification:
  - After registering at /register, students must click the verification link sent to their email before making payment. Clicking it on any device automatically unlocks their checkout page.
- Academic Experience:
  - Students are checked daily by their tutors to clear blockers and stay on track.
  - Weekly practical submissions are reviewed directly by practitioners.
  - Proctored timed assessments run inside the student console.
  - Certificates of Proficiency are unlocked only after 100% of required coursework, assessments, and tuition are completed.
- Human Support:
  - If a student needs account-specific help, custom corporate billing, or wants to speak with an administrator, remind them they can click "Request Admin" at the top of this chat, email academy@extremesolutions.com.ng, or message WhatsApp 09052585622.

Keep answers under 120 words unless a step-by-step walkthrough is specifically requested.`;

function deterministicFallbackReply(userMessage: string): string {
  const q = userMessage.toLowerCase();

  if (q.includes('price') || q.includes('tuition') || q.includes('cost') || q.includes('how much') || q.includes('pay') || q.includes('installment') || q.includes('50')) {
    return 'Tuition for any ExtremeSolutions Academy programme is NGN 150,000. You can pay in full or split into 2 installments (minimum NGN 50,000 for your first payment, and the remaining balance on your second payment). If you need to start with less than NGN 50,000, use "Request Special Approval from Admin" on the Checkout page. Scholarship coupons can also be applied at checkout.';
  }
  if (q.includes('course') || q.includes('program') || q.includes('track') || q.includes('offer') || q.includes('learn')) {
    return 'We currently offer six 10-week programmes: AI Software Development, AI Automation, Product Management, No-Code Web Development, Frontend Web Development, and Backend Web Development. Visit /programmes and click any track to view its level, eligibility, and syllabus.';
  }
  if (q.includes('verify') || q.includes('email') || q.includes('link')) {
    return 'After signing up at /register, check your inbox for the verification link from academy@extremesolutions.com.ng. Even if you click it on your phone or another tab, your checkout screen unlocks automatically. You can also click "Resend Verification Link" on the checkout page.';
  }
  if (q.includes('coupon') || q.includes('scholarship') || q.includes('discount')) {
    return 'To redeem a scholarship or discount coupon, create your account at /register, verify your email, and enter your code in the Coupon box on /checkout. Partial discounts adjust your balance immediately, and 100% scholarship codes activate your portal right away.';
  }
  if (q.includes('certificate')) {
    return 'Your ExtremeSolutions Certificate of Proficiency unlocks inside your Student Portal once all required weekly assignments are approved, proctored assessments are passed, and full tuition is settled.';
  }
  if (q.includes('admin') || q.includes('human') || q.includes('agent') || q.includes('support') || q.includes('contact')) {
    return 'You can click the "Request Admin" button at the top of this chat window to invite a live ExtremeSolutions administrator into this conversation, or reach us at academy@extremesolutions.com.ng and WhatsApp 09052585622.';
  }

  return 'I can help with programmes, NGN 150,000 tuition & 2-installment options, special payment requests, email verification, scholarship coupons, or student portal questions. You can also click "Request Admin" above at any time to speak directly with an ExtremeSolutions administrator.';
}

export async function generateAcademyAssistantReply(
  history: Array<{ senderType: string; body: string }>,
  latestUserMessage: string
): Promise<string> {
  if (!env.AI_API_KEY) {
    return deterministicFallbackReply(latestUserMessage);
  }

  try {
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

    const response = await fetch(env.AI_API_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.AI_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: env.AI_MODEL,
        messages,
        temperature: 0.3,
        max_tokens: 320,
      }),
      signal: controller.signal,
    });

    clearTimeout(timer);

    if (!response.ok) {
      console.error(`[Chat AI Error] Status ${response.status}`);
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
