import { Router, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { EnrollmentStatus, ScholarshipApplicationStatus, Track, UserRole } from '@prisma/client';
import { prisma } from '../config/prisma';
import { env } from '../config/env';
import {
  generateSecureToken,
  hashPassword,
  sha256Hex,
  verifyPassword,
} from '../utils/crypto';
import { formatNigerianWhatsAppNumber, sanitizePlainText } from '../utils/sanitize';
import {
  ACCESS_COOKIE_NAME,
  clearAdminReturnCookie,
  clearAuthCookies,
  REFRESH_COOKIE_NAME,
  requireAuth,
  setAuthCookies,
  signAccessToken,
  verifyAdminReturnCookie,
} from '../middleware/auth';
import { authRateLimiter, CSRF_COOKIE_NAME } from '../middleware/security';
import {
  sendEmailVerificationEmail,
  sendNextCohortScholarshipAckEmail,
  sendNextCohortScholarshipAdminAlertEmail,
} from '../services/email.service';

const router = Router();

const registerSchema = z.object({
  fullName: z.string().min(3).max(160),
  email: z.string().email().max(255),
  phoneNumber: z.string().min(10).max(25),
  whatsappNumber: z.string().min(10).max(25).optional(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128)
    .regex(/[A-Z]/, 'Password must include an uppercase letter')
    .regex(/[a-z]/, 'Password must include a lowercase letter')
    .regex(/[0-9]/, 'Password must include a number'),
  track: z.nativeEnum(Track),
  cohortId: z.string().min(1).optional(),
  scholarship: z.boolean().optional(),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1).max(128),
});

async function issueSession(
  res: Response,
  req: Request,
  user: { id: string; role: UserRole }
): Promise<void> {
  const accessToken = signAccessToken(user.id, user.role);
  const rawRefreshToken = generateSecureToken(48);
  const tokenHash = sha256Hex(rawRefreshToken);
  const expiresAt = new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);

  await prisma.refreshToken.create({
    data: {
      userId: user.id,
      tokenHash,
      expiresAt,
      userAgent: req.header('user-agent')?.slice(0, 500) ?? null,
      ipAddress: req.ip?.slice(0, 64) ?? null,
    },
  });

  setAuthCookies(res, accessToken, rawRefreshToken);
}

router.get('/csrf', (req: Request, res: Response) => {
  res.json({ csrfToken: req.cookies?.[CSRF_COOKIE_NAME] || '' });
});

/**
 * Public Scholarship Intake Availability (Real DB paid-seat counter, never faked).
 */
router.get('/scholarship/status', async (_req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  const activeCohorts = await prisma.cohort.findMany({
    where: { isActive: true },
    orderBy: [{ startDate: 'asc' }, { code: 'asc' }],
    select: {
      id: true,
      name: true,
      code: true,
      track: true,
      tuitionAmountNgn: true,
      scholarshipSeatLimit: true,
      scholarshipFeeNgn: true,
      scholarshipOpen: true,
      startDate: true,
      endDate: true,
    },
  });

  // Group cohorts by intake wave suffix (e.g. C01, C02) or start month so the 50-seat cap works across all 6 tracks per intake
  const waveKeyOf = (c: { code: string; startDate: Date }) => {
    const match = c.code.match(/(C\d{2}|JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)$/i);
    return match ? match[1].toUpperCase() : c.startDate.toISOString().slice(0, 7);
  };

  const paidScholarshipUsers = await prisma.user.findMany({
    where: {
      isScholarshipSeat: true,
      enrollmentStatus: { in: [EnrollmentStatus.ACTIVE, EnrollmentStatus.GRADUATED] },
      cohortId: { not: null },
    },
    select: { cohortId: true },
  });

  const cohortById = new Map(activeCohorts.map((c) => [c.id, c]));
  const wavePaidCounts = new Map<string, number>();
  for (const u of paidScholarshipUsers) {
    if (!u.cohortId) continue;
    const c = cohortById.get(u.cohortId);
    if (!c) continue;
    const wk = waveKeyOf(c);
    wavePaidCounts.set(wk, (wavePaidCounts.get(wk) ?? 0) + 1);
  }

  // Determine the current (earliest) active intake wave — strictly 50 paid scholarship seats total across ALL programmes combined
  const currentWave = activeCohorts.length > 0 ? waveKeyOf(activeCohorts[0]) : null;
  const currentWaveCohorts = currentWave
    ? activeCohorts.filter((c) => waveKeyOf(c) === currentWave)
    : activeCohorts;
  const globalSeatLimit = Math.max(1, currentWaveCohorts[0]?.scholarshipSeatLimit || 50);
  const globalPaidSeats = currentWave ? (wavePaidCounts.get(currentWave) ?? 0) : 0;
  const globalRemainingSeats = Math.max(0, globalSeatLimit - globalPaidSeats);
  const anyCurrentWaveOpen = currentWaveCohorts.some((c) => c.scholarshipOpen);
  const isCurrentIntakeFull = !anyCurrentWaveOpen || globalRemainingSeats <= 0;

  const cohortsWithAvailability = activeCohorts.map((c) => {
    const wk = waveKeyOf(c);
    const limit = Math.max(1, c.scholarshipSeatLimit || 50);
    const paid = wavePaidCounts.get(wk) ?? 0;
    const remaining = Math.max(0, limit - paid);
    return {
      ...c,
      intakeWave: wk,
      seatLimit: limit,
      paidSeats: paid,
      remainingSeats: remaining,
      isFull: !c.scholarshipOpen || remaining <= 0,
    };
  });

  const primary = currentWaveCohorts[0] || activeCohorts[0] || null;

  res.json({
    feeNgn: primary?.scholarshipFeeNgn ?? 30000,
    commitmentFeeNgn: primary?.scholarshipFeeNgn ?? 30000,
    processingFeeNgn: 0,
    standardTuitionNgn: primary?.tuitionAmountNgn ?? 150000,
    seatLimit: globalSeatLimit,
    paidSeats: globalPaidSeats,
    remainingSeats: globalRemainingSeats,
    isCurrentIntakeFull,
    cohorts: cohortsWithAvailability,
  });
});

const nextCohortScholarshipSchema = z.object({
  fullName: z.string().min(3).max(160),
  email: z.string().email().max(255),
  phoneNumber: z.string().min(10).max(25),
  whatsappNumber: z.string().min(10).max(25).optional(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128)
    .regex(/[A-Z]/, 'Password must include an uppercase letter')
    .regex(/[a-z]/, 'Password must include a lowercase letter')
    .regex(/[0-9]/, 'Password must include a number'),
  track: z.nativeEnum(Track),
  motivation: z.string().max(1200).optional(),
});

const SCHOLARSHIP_TRACK_LABELS: Record<Track, string> = {
  AI_SOFTWARE_DEVELOPMENT: 'AI Software Development',
  AI_AUTOMATION: 'AI Automation',
  PRODUCT_MANAGEMENT: 'Product Management',
  NO_CODE_WEB_DEVELOPMENT: 'No-Code Web Development',
  FRONTEND_WEB_DEVELOPMENT: 'Frontend Development',
  BACKEND_WEB_DEVELOPMENT: 'Backend Development',
  SOCIAL_MEDIA_MANAGEMENT: 'Social Media Management',
};

/**
 * Public: Apply for Next Cohort Scholarship once all 50 current-cohort seats are filled.
 * Requires Admin approval before account/checkout access is granted.
 */
router.post('/scholarship/apply-next-cohort', authRateLimiter, async (req: Request, res: Response) => {
  try {
    const parsed = nextCohortScholarshipSchema.safeParse(req.body);
    if (!parsed.success) {
      const fieldErrors = parsed.error.flatten().fieldErrors;
      const firstError =
        Object.values(fieldErrors).flat().find(Boolean) ||
        'Please check your application details and try again.';
      res.status(400).json({ error: firstError, details: fieldErrors });
      return;
    }

    const email = parsed.data.email.trim().toLowerCase();
    const existingUser = await prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (existingUser) {
      res.status(409).json({
        error: 'An account with this email already exists. Please sign in to continue.',
      });
      return;
    }

    const existingPending = await prisma.scholarshipApplication.findFirst({
      where: { email, status: ScholarshipApplicationStatus.PENDING },
      select: { id: true },
    });
    if (existingPending) {
      res.status(409).json({
        error: 'You already have a pending next-cohort scholarship application. Our team will email you once reviewed.',
      });
      return;
    }

    const cleanName = sanitizePlainText(parsed.data.fullName);
    const cleanPhone = parsed.data.phoneNumber.trim();
    const cleanWhatsApp = formatNigerianWhatsAppNumber(
      parsed.data.whatsappNumber || parsed.data.phoneNumber
    );
    const cleanMotivation = parsed.data.motivation
      ? sanitizePlainText(parsed.data.motivation)
      : null;
    const passwordHash = await hashPassword(parsed.data.password);

    const application = await prisma.scholarshipApplication.create({
      data: {
        fullName: cleanName,
        email,
        phoneNumber: cleanPhone,
        whatsappNumber: `+${cleanWhatsApp}`,
        passwordHash,
        track: parsed.data.track,
        motivation: cleanMotivation,
        status: ScholarshipApplicationStatus.PENDING,
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        track: true,
        status: true,
        createdAt: true,
      },
    });

    const trackLabel = SCHOLARSHIP_TRACK_LABELS[parsed.data.track] || parsed.data.track;

    await sendNextCohortScholarshipAckEmail({
      to: email,
      fullName: cleanName,
      trackLabel,
    }).catch((err) => console.error('[Next Cohort Scholarship Ack Email]', err));

    const admins = await prisma.user.findMany({
      where: { role: UserRole.ADMIN },
      select: { email: true },
    });
    for (const admin of admins) {
      sendNextCohortScholarshipAdminAlertEmail({
        to: admin.email,
        applicantName: cleanName,
        applicantEmail: email,
        applicantPhone: cleanPhone,
        trackLabel,
        motivation: cleanMotivation,
      }).catch(() => {});
    }

    res.status(201).json({
      application,
      message:
        'Your next-cohort scholarship application has been received. Our admissions team will review it and email you once a decision is made.',
    });
  } catch (err) {
    console.error('[Next Cohort Scholarship Apply Error]', err);
    res.status(500).json({ error: 'Unable to submit application right now. Please try again.' });
  }
});

router.post('/register', authRateLimiter, async (req: Request, res: Response) => {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      const fieldErrors = parsed.error.flatten().fieldErrors;
      const firstError =
        Object.values(fieldErrors).flat().find(Boolean) ||
        'Please check your registration details and try again.';
      res.status(400).json({
        error: firstError,
        details: fieldErrors,
      });
      return;
    }

    const email = parsed.data.email.trim().toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const isScholarship = Boolean(parsed.data.scholarship);
    let activeCohort = parsed.data.cohortId
      ? await prisma.cohort.findFirst({
          where: { id: parsed.data.cohortId, track: parsed.data.track, isActive: true },
        })
      : null;

    if (!activeCohort) {
      activeCohort = await prisma.cohort.findFirst({
        where: { track: parsed.data.track, isActive: true },
        orderBy: { startDate: 'asc' },
      });
    }

    // Enforce strict global 50-seat scholarship cap across all programmes in the current intake wave.
    // Once all 50 paid seats are filled, applicants must submit a Next Cohort Scholarship Application for Admin approval.
    if (isScholarship && activeCohort) {
      const waveMatch = activeCohort.code.match(/(C\d{2}|JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)$/i);
      const waveSuffix = waveMatch ? waveMatch[1].toUpperCase() : null;
      const sameWaveCohorts = await prisma.cohort.findMany({
        where: {
          isActive: true,
          ...(waveSuffix ? { code: { endsWith: waveSuffix } } : { id: activeCohort.id }),
        },
        select: { id: true },
      });
      const paidInWave = await prisma.user.count({
        where: {
          isScholarshipSeat: true,
          enrollmentStatus: { in: [EnrollmentStatus.ACTIVE, EnrollmentStatus.GRADUATED] },
          cohortId: { in: sameWaveCohorts.map((c) => c.id) },
        },
      });
      const cap = Math.max(1, activeCohort.scholarshipSeatLimit || 50);
      if (!activeCohort.scholarshipOpen || paidInWave >= cap) {
        res.status(409).json({
          error:
            'All 50 scholarship seats for the current cohort have been filled. Please apply for the next cohort scholarship on this page for Admin review.',
          code: 'SCHOLARSHIP_INTAKE_FULL',
        });
        return;
      }
    }

    const passwordHash = await hashPassword(parsed.data.password);
    const cleanName = sanitizePlainText(parsed.data.fullName);
    const cleanPhone = parsed.data.phoneNumber.trim();
    const cleanWhatsApp = formatNigerianWhatsAppNumber(
      parsed.data.whatsappNumber || parsed.data.phoneNumber
    );
    const rawVerifyToken = generateSecureToken(32);
    const emailVerifyTokenHash = sha256Hex(rawVerifyToken);
    const emailVerifyExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

    const user = await prisma.user.create({
      data: {
        fullName: cleanName,
        email,
        phoneNumber: cleanPhone,
        whatsappNumber: `+${cleanWhatsApp}`,
        passwordHash,
        role: UserRole.STUDENT,
        track: parsed.data.track,
        enrollmentStatus: EnrollmentStatus.PENDING_PAYMENT,
        cohortId: activeCohort?.id ?? null,
        isScholarshipSeat: isScholarship,
        scholarshipFeeNgn: isScholarship ? (activeCohort?.scholarshipFeeNgn ?? 30000) : null,
        emailVerifiedAt: null,
        emailVerifyTokenHash,
        emailVerifyExpiresAt,
        lastLoginAt: new Date(),
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        phoneNumber: true,
        whatsappNumber: true,
        role: true,
        track: true,
        enrollmentStatus: true,
        cohortId: true,
        emailVerifiedAt: true,
        accessBlockedReason: true,
        createdAt: true,
      },
    });

    await issueSession(res, req, user);

    // Send mandatory email verification link immediately on registration
    const trackLabels: Record<Track, string> = {
      AI_SOFTWARE_DEVELOPMENT: 'AI Software Development',
      AI_AUTOMATION: 'AI Automation',
      PRODUCT_MANAGEMENT: 'Product Management',
      NO_CODE_WEB_DEVELOPMENT: 'No-Code Web Development',
      FRONTEND_WEB_DEVELOPMENT: 'Frontend Development',
      BACKEND_WEB_DEVELOPMENT: 'Backend Development',
      SOCIAL_MEDIA_MANAGEMENT: 'Social Media Management',
    };
    const trackLabel = trackLabels[parsed.data.track];
    const verifyUrl = `${env.APP_URL}/verify-email?token=${encodeURIComponent(rawVerifyToken)}`;

    sendEmailVerificationEmail({
      to: user.email,
      fullName: user.fullName,
      verifyUrl,
      trackLabel,
    }).catch((err) => console.error('[Email Verification Send Error]', err));

    res.status(201).json({
      user,
      cohort: activeCohort
        ? {
            id: activeCohort.id,
            name: activeCohort.name,
            code: activeCohort.code,
            tuitionAmountNgn: activeCohort.tuitionAmountNgn,
          }
        : null,
    });
  } catch (err) {
    console.error('[Register Error]', err);
    res.status(500).json({ error: 'Unable to complete registration.' });
  }
});

router.post('/login', authRateLimiter, async (req: Request, res: Response) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid email or password format.' });
      return;
    }

    const email = parsed.data.email.trim().toLowerCase();
    const user = await prisma.user.findUnique({
      where: { email },
      include: {
        cohort: {
          select: { id: true, name: true, code: true, tuitionAmountNgn: true, track: true },
        },
      },
    });

    if (!user) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const valid = await verifyPassword(user.passwordHash, parsed.data.password);
    if (!valid) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    await issueSession(res, req, user);

    res.json({
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        phoneNumber: user.phoneNumber,
        whatsappNumber: user.whatsappNumber,
        role: user.role,
        track: user.track,
        enrollmentStatus: user.enrollmentStatus,
        cohortId: user.cohortId,
        emailVerifiedAt: user.emailVerifiedAt,
        accessBlockedReason: user.accessBlockedReason,
        cohort: user.cohort,
      },
    });
  } catch (err) {
    console.error('[Login Error]', err);
    res.status(500).json({ error: 'Authentication failed.' });
  }
});

/**
 * Refresh token rotation with reuse detection.
 */
router.post('/refresh', authRateLimiter, async (req: Request, res: Response) => {
  try {
    const rawRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME];
    if (!rawRefreshToken) {
      res.status(401).json({ error: 'Missing refresh token.' });
      return;
    }

    const tokenHash = sha256Hex(rawRefreshToken);
    const stored = await prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: { select: { id: true, role: true, enrollmentStatus: true } } },
    });

    if (!stored) {
      clearAuthCookies(res);
      res.status(401).json({ error: 'Invalid refresh token.' });
      return;
    }

    // Reuse detection: if an already-revoked refresh token is presented, revoke all sessions for that user
    if (stored.revokedAt) {
      await prisma.refreshToken.updateMany({
        where: { userId: stored.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      clearAuthCookies(res);
      res.status(401).json({ error: 'Session invalidated due to token reuse detection.' });
      return;
    }

    if (stored.expiresAt < new Date()) {
      clearAuthCookies(res);
      res.status(401).json({ error: 'Refresh token expired.' });
      return;
    }

    if (stored.user.enrollmentStatus === EnrollmentStatus.SUSPENDED) {
      clearAuthCookies(res);
      res.status(403).json({ error: 'Account suspended.' });
      return;
    }

    const newRawRefresh = generateSecureToken(48);
    const newHash = sha256Hex(newRawRefresh);
    const newExpiresAt = new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);

    const replacement = await prisma.refreshToken.create({
      data: {
        userId: stored.userId,
        tokenHash: newHash,
        expiresAt: newExpiresAt,
        userAgent: req.header('user-agent')?.slice(0, 500) ?? null,
        ipAddress: req.ip?.slice(0, 64) ?? null,
      },
    });

    await prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revokedAt: new Date(), replacedByTokenId: replacement.id },
    });

    const newAccessToken = signAccessToken(stored.user.id, stored.user.role);
    setAuthCookies(res, newAccessToken, newRawRefresh);

    res.json({ refreshed: true });
  } catch (err) {
    console.error('[Refresh Error]', err);
    res.status(500).json({ error: 'Unable to refresh session.' });
  }
});

router.post('/logout', async (req: Request, res: Response) => {
  try {
    const rawRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME];
    if (rawRefreshToken) {
      const tokenHash = sha256Hex(rawRefreshToken);
      await prisma.refreshToken.updateMany({
        where: { tokenHash, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    clearAuthCookies(res);
    res.json({ loggedOut: true });
  } catch {
    clearAuthCookies(res);
    res.json({ loggedOut: true });
  }
});

/**
 * Public Email Verification Endpoint (works across tabs & devices).
 */
router.get('/verify-email', async (req: Request, res: Response) => {
  const token = typeof req.query.token === 'string' ? req.query.token.trim() : '';
  if (!token) {
    res.status(400).json({ verified: false, error: 'Missing verification token.' });
    return;
  }

  const tokenHash = sha256Hex(token);
  const user = await prisma.user.findUnique({
    where: { emailVerifyTokenHash: tokenHash },
    select: { id: true, email: true, fullName: true, emailVerifyExpiresAt: true },
  });

  if (!user) {
    res.status(400).json({
      verified: false,
      error: 'Verification link is invalid or has already been used.',
    });
    return;
  }

  if (user.emailVerifyExpiresAt && user.emailVerifyExpiresAt < new Date()) {
    res.status(400).json({
      verified: false,
      error: 'Verification link has expired. Please request a new link from your checkout page.',
    });
    return;
  }

  await prisma.user.update({
    where: { id: user.id },
    data: {
      emailVerifiedAt: new Date(),
      emailVerifyTokenHash: null,
      emailVerifyExpiresAt: null,
    },
  });

  res.json({ verified: true, email: user.email, fullName: user.fullName });
});

/**
 * Resend verification email to authenticated student.
 */
router.post('/resend-verification', requireAuth, authRateLimiter, async (req: Request, res: Response) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user!.id },
    select: { id: true, email: true, fullName: true, track: true, emailVerifiedAt: true },
  });

  if (!user) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  if (user.emailVerifiedAt) {
    res.json({ alreadyVerified: true });
    return;
  }

  const rawVerifyToken = generateSecureToken(32);
  await prisma.user.update({
    where: { id: user.id },
    data: {
      emailVerifyTokenHash: sha256Hex(rawVerifyToken),
      emailVerifyExpiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    },
  });

  const verifyUrl = `${env.APP_URL}/verify-email?token=${encodeURIComponent(rawVerifyToken)}`;
  await sendEmailVerificationEmail({
    to: user.email,
    fullName: user.fullName,
    verifyUrl,
    trackLabel: user.track.replace(/_/g, ' '),
  });

  res.json({ sent: true });
});

/**
 * Silent session check for SPA hydration: always returns 200 OK so logged-out visitors
 * never trigger 401 console errors on public landing pages.
 */
router.get('/session', async (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const token = req.cookies?.[ACCESS_COOKIE_NAME];
    if (!token) {
      res.json({ authenticated: false, user: null });
      return;
    }
    const decoded = jwt.verify(token, env.JWT_SECRET, {
      issuer: 'academy.extremesolutions.com.ng',
      audience: 'academy.extremesolutions.com.ng',
    }) as { sub?: string; type?: string };

    if (decoded.type !== 'access' || !decoded.sub) {
      res.json({ authenticated: false, user: null });
      return;
    }

    const user = await prisma.user.findUnique({
      where: { id: decoded.sub },
      select: {
        id: true,
        fullName: true,
        email: true,
        phoneNumber: true,
        whatsappNumber: true,
        role: true,
        track: true,
        enrollmentStatus: true,
        cohortId: true,
        emailVerifiedAt: true,
        accessBlockedReason: true,
        lastLoginAt: true,
        createdAt: true,
        cohort: {
          select: {
            id: true,
            name: true,
            code: true,
            track: true,
            tuitionAmountNgn: true,
            startDate: true,
            endDate: true,
            slackOrDiscordUrl: true,
          },
        },
      },
    });

    const adminReturn = verifyAdminReturnCookie(req);
    const impersonating = Boolean(adminReturn && user && adminReturn.impersonatingUserId === user.id);

    res.json({ authenticated: Boolean(user), user: user ?? null, impersonating });
  } catch {
    res.json({ authenticated: false, user: null, impersonating: false });
  }
});

/**
 * Restore the original Admin session after impersonating a student.
 */
router.post('/stop-impersonation', async (req: Request, res: Response) => {
  const adminReturn = verifyAdminReturnCookie(req);
  if (!adminReturn) {
    clearAdminReturnCookie(res);
    res.status(401).json({ error: 'No active admin impersonation session found.' });
    return;
  }

  const admin = await prisma.user.findUnique({
    where: { id: adminReturn.sub },
    select: {
      id: true,
      fullName: true,
      email: true,
      phoneNumber: true,
      whatsappNumber: true,
      role: true,
      track: true,
      enrollmentStatus: true,
      cohortId: true,
      emailVerifiedAt: true,
      accessBlockedReason: true,
      lastLoginAt: true,
      createdAt: true,
    },
  });

  if (!admin || admin.role !== UserRole.ADMIN) {
    clearAuthCookies(res);
    res.status(403).json({ error: 'Admin account is no longer valid.' });
    return;
  }

  const currentRefresh = req.cookies?.[REFRESH_COOKIE_NAME];
  if (currentRefresh) {
    await prisma.refreshToken.updateMany({
      where: { tokenHash: sha256Hex(currentRefresh), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  const rawRefresh = generateSecureToken(48);
  await prisma.refreshToken.create({
    data: {
      userId: admin.id,
      tokenHash: sha256Hex(rawRefresh),
      expiresAt: new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000),
      userAgent: req.header('user-agent')?.slice(0, 500) ?? null,
      ipAddress: req.ip?.slice(0, 64) ?? null,
    },
  });

  const adminAccessToken = signAccessToken(admin.id, admin.role);
  clearAdminReturnCookie(res);
  setAuthCookies(res, adminAccessToken, rawRefresh);

  res.json({ restored: true, user: admin });
});

router.get('/me', requireAuth, async (req: Request, res: Response) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user!.id },
    select: {
      id: true,
      fullName: true,
      email: true,
      phoneNumber: true,
      whatsappNumber: true,
      role: true,
      track: true,
      enrollmentStatus: true,
      cohortId: true,
      emailVerifiedAt: true,
      accessBlockedReason: true,
      lastLoginAt: true,
      createdAt: true,
      cohort: {
        select: {
          id: true,
          name: true,
          code: true,
          track: true,
          tuitionAmountNgn: true,
          startDate: true,
          endDate: true,
          slackOrDiscordUrl: true,
        },
      },
    },
  });

  if (!user) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  const adminReturn = verifyAdminReturnCookie(req);
  const impersonating = Boolean(adminReturn && adminReturn.impersonatingUserId === user.id);

  res.json({ user, impersonating });
});

/**
 * IDOR-protected user lookup: students may only fetch their own profile; admins may fetch any.
 */
router.get('/users/:id', requireAuth, async (req: Request, res: Response) => {
  const targetId = String(req.params.id);
  if (req.user!.role !== UserRole.ADMIN && req.user!.id !== targetId) {
    res.status(403).json({ error: 'Forbidden: cannot access another user profile.' });
    return;
  }

  const user = await prisma.user.findUnique({
    where: { id: targetId },
    select: {
      id: true,
      fullName: true,
      email: true,
      phoneNumber: true,
      whatsappNumber: true,
      role: true,
      track: true,
      enrollmentStatus: true,
      cohortId: true,
      lastLoginAt: true,
      createdAt: true,
    },
  });

  if (!user) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  const adminReturn = verifyAdminReturnCookie(req);
  const impersonating = Boolean(adminReturn && adminReturn.impersonatingUserId === user.id);

  res.json({ user, impersonating });
});

const acceptTutorInviteSchema = z.object({
  token: z.string().min(16),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  phoneNumber: z.string().min(7).max(32).optional(),
});

/**
 * Verify a Tutor invitation token before rendering the password setup screen.
 */
router.get('/tutor-invite/verify', async (req: Request, res: Response) => {
  const token = typeof req.query.token === 'string' ? req.query.token.trim() : '';
  if (!token) {
    res.status(400).json({ valid: false, error: 'Missing invitation token.' });
    return;
  }

  const tokenHash = sha256Hex(token);
  const tutor = await prisma.user.findUnique({
    where: { inviteTokenHash: tokenHash },
    select: {
      id: true,
      fullName: true,
      email: true,
      role: true,
      inviteExpiresAt: true,
      tutorAssignments: {
        include: { cohort: { select: { id: true, name: true, code: true } } },
      },
    },
  });

  if (!tutor || tutor.role !== UserRole.TUTOR) {
    res.status(400).json({ valid: false, error: 'Invitation link is invalid or already used.' });
    return;
  }

  if (tutor.inviteExpiresAt && tutor.inviteExpiresAt < new Date()) {
    res.status(400).json({
      valid: false,
      error: 'This invitation link has expired. Ask the administrator to resend your invite.',
    });
    return;
  }

  res.json({
    valid: true,
    tutor: {
      fullName: tutor.fullName,
      email: tutor.email,
      cohorts: tutor.tutorAssignments.map((a) => a.cohort),
    },
  });
});

/**
 * Accept a Tutor invitation: sets password, verifies email, and signs the Tutor in.
 */
router.post('/accept-tutor-invite', authRateLimiter, async (req: Request, res: Response) => {
  try {
    const parsed = acceptTutorInviteSchema.safeParse(req.body);
    if (!parsed.success) {
      const first = Object.values(parsed.error.flatten().fieldErrors).flat().find(Boolean);
      res.status(400).json({ error: first || 'Invalid password or token.' });
      return;
    }

    const tokenHash = sha256Hex(parsed.data.token.trim());
    const tutor = await prisma.user.findUnique({
      where: { inviteTokenHash: tokenHash },
      select: {
        id: true,
        fullName: true,
        email: true,
        role: true,
        track: true,
        enrollmentStatus: true,
        inviteExpiresAt: true,
      },
    });

    if (!tutor || tutor.role !== UserRole.TUTOR) {
      res.status(400).json({ error: 'Invitation link is invalid or has already been used.' });
      return;
    }

    if (tutor.inviteExpiresAt && tutor.inviteExpiresAt < new Date()) {
      res.status(400).json({ error: 'Invitation link has expired. Ask Admin to resend.' });
      return;
    }

    const passwordHash = await hashPassword(parsed.data.password);
    const updated = await prisma.user.update({
      where: { id: tutor.id },
      data: {
        passwordHash,
        emailVerifiedAt: new Date(),
        enrollmentStatus: EnrollmentStatus.ACTIVE,
        inviteTokenHash: null,
        inviteExpiresAt: null,
        lastLoginAt: new Date(),
        ...(parsed.data.phoneNumber
          ? {
              phoneNumber: sanitizePlainText(parsed.data.phoneNumber),
              whatsappNumber: sanitizePlainText(parsed.data.phoneNumber),
            }
          : {}),
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        role: true,
        track: true,
        enrollmentStatus: true,
        emailVerifiedAt: true,
      },
    });

    const rawRefreshToken = generateSecureToken(48);
    const refreshHash = sha256Hex(rawRefreshToken);
    const refreshExpiresAt = new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);

    await prisma.refreshToken.create({
      data: {
        userId: updated.id,
        tokenHash: refreshHash,
        expiresAt: refreshExpiresAt,
        userAgent: req.header('user-agent')?.slice(0, 500) ?? null,
        ipAddress: req.ip?.slice(0, 64) ?? null,
      },
    });

    const accessToken = signAccessToken(updated.id, updated.role);
    setAuthCookies(res, accessToken, rawRefreshToken);

    res.json({ user: updated });
  } catch (err) {
    console.error('[Accept Tutor Invite Error]', err);
    res.status(500).json({ error: 'Unable to activate tutor account right now.' });
  }
});

export default router;
