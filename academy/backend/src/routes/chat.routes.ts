import { Router, Request, Response } from 'express';
import { z } from 'zod';
import jwt from 'jsonwebtoken';
import { ChatSenderType, ChatSessionStatus, UserRole } from '@prisma/client';
import { prisma } from '../config/prisma';
import { env } from '../config/env';
import { ACCESS_COOKIE_NAME } from '../middleware/auth';
import { generateSecureToken } from '../utils/crypto';
import { sanitizePlainText } from '../utils/sanitize';
import { generateAcademyAssistantReply } from '../services/chat-ai.service';
import { sendAcademyEmail } from '../services/email.service';

const router = Router();

const initSessionSchema = z.object({
  visitorToken: z.string().min(8).max(128).optional(),
  visitorName: z.string().max(120).optional(),
  visitorEmail: z.string().email().optional().or(z.literal('')),
});

const sendMessageSchema = z.object({
  body: z.string().min(1).max(2000),
  visitorName: z.string().max(120).optional(),
  visitorEmail: z.string().email().optional().or(z.literal('')),
});

/**
 * Optionally resolves authenticated user from HTTP-only cookie without blocking anonymous visitors.
 */
async function resolveOptionalUser(req: Request) {
  try {
    const token = req.cookies?.[ACCESS_COOKIE_NAME];
    if (!token) return null;
    const decoded = jwt.verify(token, env.JWT_SECRET, {
      issuer: 'academy.extremesolutions.com.ng',
      audience: 'academy.extremesolutions.com.ng',
    }) as { sub?: string; type?: string };
    if (decoded.type !== 'access' || !decoded.sub) return null;
    return prisma.user.findUnique({
      where: { id: decoded.sub },
      select: { id: true, fullName: true, email: true },
    });
  } catch {
    return null;
  }
}

/**
 * Create or resume a live chat session.
 */
router.post('/session', async (req: Request, res: Response) => {
  const parsed = initSessionSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid chat session request.' });
    return;
  }

  const authUser = await resolveOptionalUser(req);
  const existingToken = parsed.data.visitorToken?.trim();

  if (existingToken) {
    const existing = await prisma.chatSession.findUnique({
      where: { visitorToken: existingToken },
      include: { messages: { orderBy: { createdAt: 'asc' }, take: 100 } },
    });
    if (existing) {
      if (authUser && !existing.userId) {
        await prisma.chatSession.update({
          where: { id: existing.id },
          data: {
            userId: authUser.id,
            visitorName: authUser.fullName,
            visitorEmail: authUser.email,
          },
        });
      }
      res.json({ session: existing });
      return;
    }
  }

  const visitorToken = generateSecureToken(24);
  const session = await prisma.chatSession.create({
    data: {
      visitorToken,
      userId: authUser?.id ?? null,
      visitorName: authUser?.fullName || sanitizePlainText(parsed.data.visitorName) || 'Academy Visitor',
      visitorEmail: authUser?.email || (parsed.data.visitorEmail ? parsed.data.visitorEmail.trim().toLowerCase() : null),
      status: ChatSessionStatus.AI_ACTIVE,
      messages: {
        create: {
          senderType: ChatSenderType.AI,
          senderName: 'Academy Assistant',
          body: 'Welcome to ExtremeSolutions Academy. Ask any question about our programmes, tuition & installments, scholarships, or enrolment. You can also click "Request Admin" anytime to speak with a live advisor.',
        },
      },
    },
    include: { messages: { orderBy: { createdAt: 'asc' } } },
  });

  res.status(201).json({ session });
});

/**
 * Fetch live chat session & messages by visitorToken (for real-time polling).
 */
router.get('/session/:visitorToken', async (req: Request, res: Response) => {
  const visitorToken = String(req.params.visitorToken).trim();
  const session = await prisma.chatSession.findUnique({
    where: { visitorToken },
    include: {
      messages: { orderBy: { createdAt: 'asc' }, take: 120 },
    },
  });

  if (!session) {
    res.status(404).json({ error: 'Chat session not found.' });
    return;
  }

  res.json({ session });
});

/**
 * Send a user message.
 * - If status is AI_ACTIVE or ADMIN_REQUESTED (admin hasn't joined yet), AI replies cleanly.
 * - If status is ADMIN_JOINED, AI stays silent so the live Admin has full control.
 */
router.post('/session/:visitorToken/message', async (req: Request, res: Response) => {
  const parsed = sendMessageSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Message cannot be empty.' });
    return;
  }

  const visitorToken = String(req.params.visitorToken).trim();
  const session = await prisma.chatSession.findUnique({
    where: { visitorToken },
    include: { messages: { orderBy: { createdAt: 'asc' }, take: 30 } },
  });

  if (!session) {
    res.status(404).json({ error: 'Chat session not found.' });
    return;
  }

  const authUser = await resolveOptionalUser(req);
  const cleanBody = sanitizePlainText(parsed.data.body);
  const senderName =
    authUser?.fullName ||
    sanitizePlainText(parsed.data.visitorName) ||
    session.visitorName ||
    'Visitor';

  const userMsg = await prisma.chatMessage.create({
    data: {
      sessionId: session.id,
      senderType: ChatSenderType.USER,
      senderName,
      body: cleanBody,
    },
  });

  await prisma.chatSession.update({
    where: { id: session.id },
    data: {
      lastMessageAt: new Date(),
      ...(authUser && !session.userId
        ? { userId: authUser.id, visitorName: authUser.fullName, visitorEmail: authUser.email }
        : {}),
      ...(session.status === ChatSessionStatus.CLOSED ? { status: ChatSessionStatus.AI_ACTIVE } : {}),
    },
  });

  let aiMsg = null;
  // AI responds unless a live Admin has actively joined the conversation
  if (session.status !== ChatSessionStatus.ADMIN_JOINED) {
    const replyText = await generateAcademyAssistantReply(session.messages, cleanBody);
    aiMsg = await prisma.chatMessage.create({
      data: {
        sessionId: session.id,
        senderType: ChatSenderType.AI,
        senderName: 'Academy Assistant',
        body: replyText,
      },
    });
    await prisma.chatSession.update({
      where: { id: session.id },
      data: { lastMessageAt: new Date() },
    });
  }

  const refreshed = await prisma.chatSession.findUnique({
    where: { id: session.id },
    include: { messages: { orderBy: { createdAt: 'asc' }, take: 120 } },
  });

  res.status(201).json({ userMessage: userMsg, aiMessage: aiMsg, session: refreshed });
});

/**
 * Visitor requests a live Administrator to join the conversation.
 */
router.post('/session/:visitorToken/request-admin', async (req: Request, res: Response) => {
  const visitorToken = String(req.params.visitorToken).trim();
  const session = await prisma.chatSession.findUnique({ where: { visitorToken } });

  if (!session) {
    res.status(404).json({ error: 'Chat session not found.' });
    return;
  }

  if (session.status === ChatSessionStatus.ADMIN_JOINED) {
    res.json({ alreadyJoined: true });
    return;
  }

  await prisma.$transaction([
    prisma.chatSession.update({
      where: { id: session.id },
      data: { status: ChatSessionStatus.ADMIN_REQUESTED, lastMessageAt: new Date() },
    }),
    prisma.chatMessage.create({
      data: {
        sessionId: session.id,
        senderType: ChatSenderType.SYSTEM,
        senderName: 'System',
        body: 'You requested a live administrator. Our team has been notified and can join this conversation shortly. You can continue chatting in the meantime.',
      },
    }),
  ]);

  // Alert admin(s) via email asynchronously
  const admins = await prisma.user.findMany({
    where: { role: UserRole.ADMIN },
    select: { email: true },
  });
  for (const admin of admins) {
    sendAcademyEmail({
      to: admin.email,
      subject: `[Live Chat Request] ${session.visitorName || 'Visitor'} requested an Admin`,
      title: 'Live Support Administrator Requested',
      bodyText: `${session.visitorName || 'An Academy visitor'} (${session.visitorEmail || 'Guest'}) requested a live administrator in the platform chat.\n\nOpen ${env.APP_URL}/admin and switch to the Live Chats tab to join immediately.`,
    }).catch(() => {});
  }

  const updated = await prisma.chatSession.findUnique({
    where: { id: session.id },
    include: { messages: { orderBy: { createdAt: 'asc' }, take: 120 } },
  });

  res.json({ session: updated });
});

export default router;
