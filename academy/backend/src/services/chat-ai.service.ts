import { env } from '../config/env';

const ACADEMY_SYSTEM_PROMPT = `You are the ExtremeSolutions Academy support assistant on academy.extremesolutions.com.ng.
Rules:
- Reply in 1 to 3 short, direct sentences. Never write long paragraphs or lists unless asked.
- Never use emojis or marketing hype.
- Be natural and helpful. For greetings like "hi", reply briefly and ask how you can help.

Facts:
- Programmes (10 weeks each): AI Software Development, AI Automation, Product Management, No-Code Web Development, Frontend Web Development, Backend Web Development.
- How to register: Click "Enrol Now" or visit /register, pick a programme, enter your details, verify your email via the link sent to your inbox, then complete payment on /checkout.
- Tuition: NGN 150,000. Payable in full or in 2 installments (minimum NGN 50,000 first payment, remaining balance on the second).
- Under NGN 50,000: Students can click "Request Special Approval from Admin" on /checkout to request a smaller starting amount.
- Coupons: Scholarship or discount codes can be applied on /checkout.
- Tutor support: Students are checked daily by their tutors.
- Human support: Tell the user they can click "Request Admin" above or email academy@extremesolutions.com.ng.`;

function deterministicFallbackReply(userMessage: string): string {
  const q = userMessage.toLowerCase().trim();

  if (/^(hi|hello|hey|good morning|good afternoon|good evening)\b/.test(q)) {
    return 'Hello! How can I help you with ExtremeSolutions Academy today?';
  }
  if (/\b(thank|thanks|thnk|appreciate|ok|okay|alright|got it|cool)\b/.test(q) && q.length < 35) {
    return 'You are welcome! Let me know if you have any other questions.';
  }
  if (q.includes('register') || q.includes('enrol') || q.includes('enroll') || q.includes('sign up') || q.includes('apply') || q.includes('join')) {
    return 'Click "Enrol Now" (or open /register), select your programme, and create your account. Next, verify your email via the link sent to your inbox, then complete your tuition payment on /checkout.';
  }
  if (q.includes('price') || q.includes('tuition') || q.includes('cost') || q.includes('how much') || q.includes('pay') || q.includes('installment') || q.includes('50')) {
    return 'Tuition is NGN 150,000. You can pay in full or in 2 installments starting from NGN 50,000. If you need to start with less than NGN 50,000, use "Request Special Approval from Admin" on /checkout.';
  }
  if (q.includes('course') || q.includes('program') || q.includes('track') || q.includes('offer')) {
    return 'We offer AI Software Development, AI Automation, Product Management, No-Code Web Development, Frontend Web Development, and Backend Web Development. Visit /programmes to view details for each.';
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

  return 'Could you share a bit more detail? I can help with registration, programmes, tuition, or special payment requests—or click "Request Admin" above to speak with a live advisor.';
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
