import { Router, Request, Response } from 'express';
import { z } from 'zod';
import {
  AnnouncementPriority,
  AssessmentKind,
  AssignmentType,
  ChatSenderType,
  ChatSessionStatus,
  CommunicationChannel,
  DiscountType,
  EnrollmentStatus,
  PaymentGateway,
  ScholarshipApplicationStatus,
  SpecialRequestStatus,
  SubmissionStatus,
  Track,
  TrackChangeStatus,
  TransactionStatus,
  UserRole,
} from '@prisma/client';
import { prisma } from '../config/prisma';
import { env } from '../config/env';
import {
  requireAuth,
  requireRole,
  setAdminReturnCookie,
  setAuthCookies,
  signAccessToken,
  signAdminReturnToken,
} from '../middleware/auth';
import { generatePaymentReference, generateSecureToken, hashPassword, sha256Hex } from '../utils/crypto';
import { sanitizeHttpUrl, sanitizePlainText } from '../utils/sanitize';
import { generateUniqueAssessmentSlug } from '../utils/slug';
import {
  imageUploadMiddleware,
  slideUploadMiddleware,
  videoUploadMiddleware,
  VIDEO_RETENTION_HOURS,
} from '../utils/uploads';
import { brandPdfWithExtremeTemplate } from '../services/pdf-branding.service';
import {
  EMAIL_TEMPLATES,
  sendAcademyEmail,
  sendAccessStatusEmail,
  sendEnrollmentActivationEmail,
  sendNextCohortScholarshipDecisionEmail,
  sendOnboardingScheduleUpdateEmail,
  sendSpecialRequestDecisionEmail,
  sendTrackChangeDecisionEmail,
  sendTutorInviteEmail,
} from '../services/email.service';
import { dispatchWhatsAppMessage } from '../services/whatsapp.service';
import { getStudentBillingSummary } from './payments.routes';
import { clearMonnifyTokenCache } from '../services/monnify.service';
import {
  getAdminPaymentGatewayView,
  getRuntimePaymentConfig,
  updatePaymentGatewayConfig,
} from '../services/payment-config.service';

const router = Router();

// Strict ADMIN-only guard across every route in this router
router.use(requireAuth, requireRole(UserRole.ADMIN));

/**
 * Executive KPI Metrics
 */
router.get('/metrics', async (_req: Request, res: Response) => {
  const [
    activeStudents,
    graduatedStudents,
    pendingSignups,
    revenueAgg,
    pendingSubmissions,
    gradedAttempts,
    passedAttempts,
  ] = await Promise.all([
    prisma.user.count({ where: { role: UserRole.STUDENT, enrollmentStatus: EnrollmentStatus.ACTIVE } }),
    prisma.user.count({ where: { role: UserRole.STUDENT, enrollmentStatus: EnrollmentStatus.GRADUATED } }),
    prisma.user.count({ where: { role: UserRole.STUDENT, enrollmentStatus: EnrollmentStatus.PENDING_PAYMENT } }),
    prisma.transaction.aggregate({
      where: { status: TransactionStatus.PAID },
      _sum: { amountPaid: true },
    }),
    prisma.submission.count({ where: { status: SubmissionStatus.SUBMITTED } }),
    prisma.examAttempt.count({ where: { scorePercent: { not: null } } }),
    prisma.examAttempt.count({ where: { passed: true } }),
  ]);

  const cohortPassRate =
    gradedAttempts > 0 ? Math.round((passedAttempts / gradedAttempts) * 100) : 0;

  res.json({
    metrics: {
      totalActiveStudents: activeStudents + graduatedStudents,
      activeEnrolled: activeStudents,
      graduatedStudents,
      totalRevenueNgn: revenueAgg._sum.amountPaid ?? 0,
      pendingSignups,
      assignmentReviewBacklog: pendingSubmissions,
      cohortPassRatePercent: cohortPassRate,
    },
  });
});

/**
 * Financial Ledger & Manual Bank-Transfer Override
 */
router.get('/transactions', async (req: Request, res: Response) => {
  const statusFilter = typeof req.query.status === 'string' ? req.query.status : undefined;
  const search = typeof req.query.q === 'string' ? req.query.q.trim() : '';

  const transactions = await prisma.transaction.findMany({
    where: {
      ...(statusFilter && Object.values(TransactionStatus).includes(statusFilter as TransactionStatus)
        ? { status: statusFilter as TransactionStatus }
        : {}),
      ...(search
        ? {
            OR: [
              { paymentReference: { contains: search, mode: 'insensitive' } },
              { user: { fullName: { contains: search, mode: 'insensitive' } } },
              { user: { email: { contains: search, mode: 'insensitive' } } },
            ],
          }
        : {}),
    },
    orderBy: { createdAt: 'desc' },
    take: 150,
    include: {
      user: { select: { id: true, fullName: true, email: true, enrollmentStatus: true } },
      cohort: { select: { name: true, code: true, tuitionAmountNgn: true } },
    },
  });

  res.json({ transactions });
});

const manualApproveSchema = z.object({
  amountPaid: z.number().int().positive().optional(),
  adminAuditNote: z.string().min(5, 'Audit note is required (minimum 5 characters)').max(1000),
});

router.post('/transactions/:id/manual-approve', async (req: Request, res: Response) => {
  const parsed = manualApproveSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Valid admin audit note is required.', details: parsed.error.flatten() });
    return;
  }

  const tx = await prisma.transaction.findUnique({
    where: { id: String(req.params.id) },
    include: { user: true, cohort: true },
  });

  if (!tx) {
    res.status(404).json({ error: 'Transaction not found.' });
    return;
  }

  if (tx.status === TransactionStatus.PAID) {
    res.status(409).json({ error: 'Transaction is already marked PAID.' });
    return;
  }

  const verifiedAmount = parsed.data.amountPaid ?? tx.cohort.tuitionAmountNgn;
  const cleanAuditNote = sanitizePlainText(parsed.data.adminAuditNote);

  const [updatedTx] = await prisma.$transaction([
    prisma.transaction.update({
      where: { id: tx.id },
      data: {
        status: TransactionStatus.PAID,
        amountPaid: verifiedAmount,
        paymentMethod: 'MANUAL_BANK_TRANSFER',
        adminAuditNote: `[Approved by ${req.user!.email}] ${cleanAuditNote}`,
        verifiedAt: new Date(),
      },
    }),
    prisma.user.update({
      where: { id: tx.userId },
      data: { enrollmentStatus: EnrollmentStatus.ACTIVE },
    }),
  ]);

  sendEnrollmentActivationEmail({
    to: tx.user.email,
    fullName: tx.user.fullName,
    cohortName: tx.cohort.name,
    paymentReference: tx.paymentReference,
    amountPaidNgn: verifiedAmount,
  }).catch((e) => console.error('[Manual Approval Email Error]', e));

  res.json({ transaction: updatedTx, activated: true });
});

/**
 * Cohort & Module (Zoom + Replay) Manager
 */
router.get('/cohorts', async (_req: Request, res: Response) => {
  const [cohorts, paidScholarshipCounts] = await Promise.all([
    prisma.cohort.findMany({
      orderBy: { startDate: 'desc' },
      include: {
        classGroups: {
          orderBy: { createdAt: 'asc' },
          include: {
            tutor: { select: { id: true, fullName: true, email: true } },
            _count: { select: { students: true } },
          },
        },
        modules: {
          orderBy: { weekNumber: 'asc' },
          include: {
            assignments: true,
            topics: {
              orderBy: { orderIndex: 'asc' },
              include: {
                assessments: {
                  select: { id: true, title: true, kind: true, durationMinutes: true, passingScorePercent: true },
                },
              },
            },
          },
        },
        _count: { select: { students: true, assessments: true } },
      },
    }),
    prisma.user.groupBy({
      by: ['cohortId'],
      where: {
        isScholarshipSeat: true,
        enrollmentStatus: { in: [EnrollmentStatus.ACTIVE, EnrollmentStatus.GRADUATED] },
        cohortId: { not: null },
      },
      _count: { _all: true },
    }),
  ]);
  const paidMap = new Map(paidScholarshipCounts.map((r) => [r.cohortId, r._count._all]));
  res.json({
    cohorts: cohorts.map((c) => ({
      ...c,
      paidScholarshipSeats: paidMap.get(c.id) ?? 0,
    })),
  });
});

const cohortSchema = z.object({
  name: z.string().min(3).max(160),
  code: z.string().min(3).max(32),
  track: z.nativeEnum(Track),
  tuitionAmountNgn: z.number().int().positive().default(150000),
  startDate: z.string().datetime(),
  endDate: z.string().datetime(),
  isActive: z.boolean().default(true),
  slackOrDiscordUrl: z.string().max(512).optional().or(z.literal('')),
});

router.post('/cohorts', async (req: Request, res: Response) => {
  const parsed = cohortSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid cohort data.', details: parsed.error.flatten() });
    return;
  }

  const cohort = await prisma.cohort.create({
    data: {
      name: sanitizePlainText(parsed.data.name),
      code: sanitizePlainText(parsed.data.code).toUpperCase(),
      track: parsed.data.track,
      tuitionAmountNgn: parsed.data.tuitionAmountNgn,
      startDate: new Date(parsed.data.startDate),
      endDate: new Date(parsed.data.endDate),
      isActive: parsed.data.isActive,
      slackOrDiscordUrl: sanitizeHttpUrl(parsed.data.slackOrDiscordUrl),
    },
  });

  res.status(201).json({ cohort });
});

router.patch('/cohorts/:id/outline', async (req: Request, res: Response) => {
  const rawUrl = typeof req.body?.courseOutlineUrl === 'string' ? req.body.courseOutlineUrl : undefined;
  const rawWeeks = req.body?.plannedWeeks;
  const data: { courseOutlineUrl?: string | null; plannedWeeks?: number } = {};

  if (rawUrl !== undefined) {
    const cleanUrl = rawUrl.trim() ? sanitizeHttpUrl(rawUrl) : null;
    if (rawUrl.trim() && !cleanUrl) {
      res.status(400).json({ error: 'Invalid course outline URL.' });
      return;
    }
    data.courseOutlineUrl = cleanUrl;
  }

  if (rawWeeks !== undefined) {
    const weeksNum = Number(rawWeeks);
    if (!Number.isInteger(weeksNum) || weeksNum < 1 || weeksNum > 52) {
      res.status(400).json({ error: 'Planned weeks must be a whole number between 1 and 52.' });
      return;
    }
    data.plannedWeeks = weeksNum;
  }

  const updated = await prisma.cohort.update({
    where: { id: String(req.params.id) },
    data,
    select: { id: true, name: true, code: true, courseOutlineUrl: true, plannedWeeks: true },
  });
  res.json({ cohort: updated });
});

const moduleSchema = z.object({
  cohortId: z.string().min(1),
  weekNumber: z.number().int().min(1).max(52),
  title: z.string().min(2).max(200),
  summary: z.string().min(2).max(4000),
  zoomJoinUrl: z.string().max(1024).optional().or(z.literal('')),
  scheduledAt: z.string().optional().or(z.literal('')),
  replayVideoUrl: z.string().max(1024).optional().or(z.literal('')),
  slideResourceUrl: z.string().max(1024).optional().or(z.literal('')),
  isPublished: z.boolean().default(true),
});

router.post('/modules', async (req: Request, res: Response) => {
  const parsed = moduleSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid module payload.', details: parsed.error.flatten() });
    return;
  }

  const cleanReplay = parsed.data.replayVideoUrl
    ? sanitizeHttpUrl(parsed.data.replayVideoUrl)
    : null;
  const isLocalVideo = Boolean(cleanReplay && cleanReplay.startsWith('/api/uploads/videos/'));
  const now = new Date();
  const dataPayload = {
    title: sanitizePlainText(parsed.data.title),
    summary: sanitizePlainText(parsed.data.summary),
    zoomJoinUrl: parsed.data.zoomJoinUrl ? sanitizeHttpUrl(parsed.data.zoomJoinUrl) : null,
    scheduledAt: parsed.data.scheduledAt ? new Date(parsed.data.scheduledAt) : null,
    replayVideoUrl: cleanReplay,
    ...(isLocalVideo
      ? {
          replayUploadedAt: now,
          replayExpiresAt: new Date(now.getTime() + VIDEO_RETENTION_HOURS * 60 * 60 * 1000),
        }
      : { replayUploadedAt: null, replayExpiresAt: null }),
    slideResourceUrl: parsed.data.slideResourceUrl
      ? sanitizeHttpUrl(parsed.data.slideResourceUrl)
      : null,
    isPublished: parsed.data.isPublished,
  };

  const mod = await prisma.module.upsert({
    where: {
      cohortId_weekNumber: {
        cohortId: parsed.data.cohortId,
        weekNumber: parsed.data.weekNumber,
      },
    },
    update: dataPayload,
    create: {
      cohortId: parsed.data.cohortId,
      weekNumber: parsed.data.weekNumber,
      ...dataPayload,
    },
  });

  res.status(201).json({ module: mod });
});

router.delete('/modules/:id', async (req: Request, res: Response) => {
  await prisma.module.delete({ where: { id: String(req.params.id) } });
  res.json({ deleted: true });
});

const topicImageSchema = z.object({
  url: z.string().min(1).max(1024),
  caption: z.string().max(300).optional().or(z.literal('')),
});

const topicPayloadSchema = z.object({
  orderIndex: z.number().int().min(1).max(100).optional(),
  title: z.string().min(2).max(200),
  content: z.string().max(15000).optional().or(z.literal('')),
  slideResourceUrl: z.string().max(1024).optional().or(z.literal('')),
  slideImages: z.array(topicImageSchema).max(20).optional(),
  videoUrl: z.string().max(1024).optional().or(z.literal('')),
  totalSections: z.number().int().min(1).max(50).optional(),
  completedSections: z.number().int().min(0).max(50).optional(),
  isPublished: z.boolean().default(true),
});

function sanitizeSlideImages(
  images?: Array<{ url: string; caption?: string }>
): Array<{ url: string; caption: string }> {
  if (!images || !Array.isArray(images)) return [];
  const cleaned: Array<{ url: string; caption: string }> = [];
  for (const img of images) {
    const cleanUrl = sanitizeHttpUrl(img.url);
    if (cleanUrl) {
      cleaned.push({ url: cleanUrl, caption: sanitizePlainText(img.caption || '') });
    }
  }
  return cleaned;
}

/**
 * Create a Topic under a Week (Module)
 */
router.post('/modules/:moduleId/topics', async (req: Request, res: Response) => {
  const parsed = topicPayloadSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid topic data.', details: parsed.error.flatten() });
    return;
  }

  const moduleId = String(req.params.moduleId);
  const existingCount = await prisma.moduleTopic.count({ where: { moduleId } });
  const cleanVideo = parsed.data.videoUrl ? sanitizeHttpUrl(parsed.data.videoUrl) : null;
  const isLocalVideo = Boolean(cleanVideo && cleanVideo.startsWith('/api/uploads/videos/'));
  const totalSec = Math.max(1, parsed.data.totalSections ?? 1);
  const doneSec = Math.max(0, Math.min(totalSec, parsed.data.completedSections ?? 0));
  const now = new Date();

  const topic = await prisma.moduleTopic.create({
    data: {
      moduleId,
      orderIndex: parsed.data.orderIndex ?? existingCount + 1,
      title: sanitizePlainText(parsed.data.title),
      content: sanitizePlainText(parsed.data.content || ''),
      slideResourceUrl: parsed.data.slideResourceUrl
        ? sanitizeHttpUrl(parsed.data.slideResourceUrl)
        : null,
      slideImagesJson: sanitizeSlideImages(parsed.data.slideImages),
      videoUrl: cleanVideo,
      ...(isLocalVideo
        ? {
            videoUploadedAt: now,
            videoExpiresAt: new Date(now.getTime() + VIDEO_RETENTION_HOURS * 60 * 60 * 1000),
          }
        : {}),
      totalSections: totalSec,
      completedSections: doneSec,
      isCompleted: doneSec >= totalSec,
      isPublished: parsed.data.isPublished,
    },
  });

  res.status(201).json({ topic });
});

/**
 * Update a Topic under a Week (Module)
 */
router.patch('/topics/:topicId', async (req: Request, res: Response) => {
  const parsed = topicPayloadSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid topic update payload.', details: parsed.error.flatten() });
    return;
  }

  const topicId = String(req.params.topicId);
  const existing = await prisma.moduleTopic.findUnique({ where: { id: topicId } });
  if (!existing) {
    res.status(404).json({ error: 'Topic not found.' });
    return;
  }

  const cleanVideo =
    parsed.data.videoUrl !== undefined
      ? parsed.data.videoUrl
        ? sanitizeHttpUrl(parsed.data.videoUrl)
        : null
      : existing.videoUrl;
  const videoChanged = parsed.data.videoUrl !== undefined && cleanVideo !== existing.videoUrl;
  const isLocalVideo = Boolean(cleanVideo && cleanVideo.startsWith('/api/uploads/videos/'));
  const now = new Date();

  const nextTotalSec =
    parsed.data.totalSections !== undefined
      ? Math.max(1, parsed.data.totalSections)
      : Math.max(1, existing.totalSections ?? 1);
  const nextDoneSec =
    parsed.data.completedSections !== undefined
      ? Math.max(0, Math.min(nextTotalSec, parsed.data.completedSections))
      : Math.max(0, Math.min(nextTotalSec, existing.completedSections ?? 0));

  const topic = await prisma.moduleTopic.update({
    where: { id: topicId },
    data: {
      ...(parsed.data.orderIndex !== undefined ? { orderIndex: parsed.data.orderIndex } : {}),
      ...(parsed.data.title !== undefined ? { title: sanitizePlainText(parsed.data.title) } : {}),
      ...(parsed.data.content !== undefined
        ? { content: sanitizePlainText(parsed.data.content || '') }
        : {}),
      ...(parsed.data.slideResourceUrl !== undefined
        ? {
            slideResourceUrl: parsed.data.slideResourceUrl
              ? sanitizeHttpUrl(parsed.data.slideResourceUrl)
              : null,
          }
        : {}),
      ...(parsed.data.slideImages !== undefined
        ? { slideImagesJson: sanitizeSlideImages(parsed.data.slideImages) }
        : {}),
      ...(parsed.data.videoUrl !== undefined ? { videoUrl: cleanVideo } : {}),
      ...(parsed.data.totalSections !== undefined || parsed.data.completedSections !== undefined
        ? {
            totalSections: nextTotalSec,
            completedSections: nextDoneSec,
            isCompleted: nextDoneSec >= nextTotalSec,
          }
        : {}),
      ...(videoChanged
        ? isLocalVideo
          ? {
              videoUploadedAt: now,
              videoExpiresAt: new Date(now.getTime() + VIDEO_RETENTION_HOURS * 60 * 60 * 1000),
            }
          : { videoUploadedAt: null, videoExpiresAt: null }
        : {}),
      ...(parsed.data.isPublished !== undefined ? { isPublished: parsed.data.isPublished } : {}),
    },
  });

  res.json({ topic });
});

router.delete('/topics/:topicId', async (req: Request, res: Response) => {
  await prisma.moduleTopic.delete({ where: { id: String(req.params.topicId) } });
  res.json({ deleted: true });
});

/**
 * Direct Image Upload for Topic Slides (PNG, JPG, WebP, GIF)
 */
router.post('/uploads/image', (req: Request, res: Response) => {
  imageUploadMiddleware.single('file')(req, res, (err) => {
    if (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Image upload failed.' });
      return;
    }
    if (!req.file) {
      res.status(400).json({ error: 'Please select a PNG, JPG, or WebP image file to upload.' });
      return;
    }
    res.status(201).json({
      url: `/api/uploads/images/${req.file.filename}`,
      originalName: req.file.originalname,
      sizeBytes: req.file.size,
    });
  });
});

/**
 * Direct PDF / PPTX Slide Upload for Class Modules (Auto-branded with ExtremeSolutions Template & Watermark)
 */
router.post('/uploads/slide', (req: Request, res: Response) => {
  slideUploadMiddleware.single('file')(req, res, async (err) => {
    if (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Slide upload failed.' });
      return;
    }
    if (!req.file) {
      res.status(400).json({ error: 'Please select a PDF, PPT, or PPTX file to upload.' });
      return;
    }
    const branded = await brandPdfWithExtremeTemplate(req.file.path, {
      originalName: req.file.originalname,
      customTitle: typeof req.body?.title === 'string' ? req.body.title : undefined,
      subtitle: typeof req.body?.subtitle === 'string' ? req.body.subtitle : undefined,
    });
    res.status(201).json({
      url: `/api/uploads/slides/${req.file.filename}`,
      originalName: req.file.originalname,
      sizeBytes: req.file.size,
      branded,
    });
  });
});

/**
 * Direct Class Replay Video Upload (MP4/WebM/MOV) — auto-deletes after 48 hours to protect VPS disk.
 */
router.post('/uploads/video', (req: Request, res: Response) => {
  videoUploadMiddleware.single('file')(req, res, (err) => {
    if (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Video upload failed.' });
      return;
    }
    if (!req.file) {
      res.status(400).json({ error: 'Please select an MP4, WebM, or MOV video file to upload.' });
      return;
    }
    const expiresAt = new Date(Date.now() + VIDEO_RETENTION_HOURS * 60 * 60 * 1000).toISOString();
    res.status(201).json({
      url: `/api/uploads/videos/${req.file.filename}`,
      originalName: req.file.originalname,
      sizeBytes: req.file.size,
      expiresAt,
      retentionHours: VIDEO_RETENTION_HOURS,
    });
  });
});

router.patch('/modules/:id', async (req: Request, res: Response) => {
  const parsed = moduleSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid module update.', details: parsed.error.flatten() });
    return;
  }

  const cleanPatchReplay =
    parsed.data.replayVideoUrl !== undefined
      ? parsed.data.replayVideoUrl
        ? sanitizeHttpUrl(parsed.data.replayVideoUrl)
        : null
      : undefined;
  const patchIsLocalVideo = Boolean(
    cleanPatchReplay && cleanPatchReplay.startsWith('/api/uploads/videos/')
  );
  const patchNow = new Date();

  const updated = await prisma.module.update({
    where: { id: String(req.params.id) },
    data: {
      ...(parsed.data.title ? { title: sanitizePlainText(parsed.data.title) } : {}),
      ...(parsed.data.summary ? { summary: sanitizePlainText(parsed.data.summary) } : {}),
      ...(parsed.data.weekNumber !== undefined ? { weekNumber: parsed.data.weekNumber } : {}),
      ...(parsed.data.zoomJoinUrl !== undefined
        ? { zoomJoinUrl: sanitizeHttpUrl(parsed.data.zoomJoinUrl) }
        : {}),
      ...(parsed.data.scheduledAt !== undefined
        ? { scheduledAt: parsed.data.scheduledAt ? new Date(parsed.data.scheduledAt) : null }
        : {}),
      ...(cleanPatchReplay !== undefined
        ? {
            replayVideoUrl: cleanPatchReplay,
            replayUploadedAt: patchIsLocalVideo ? patchNow : null,
            replayExpiresAt: patchIsLocalVideo
              ? new Date(patchNow.getTime() + VIDEO_RETENTION_HOURS * 60 * 60 * 1000)
              : null,
          }
        : {}),
      ...(parsed.data.slideResourceUrl !== undefined
        ? { slideResourceUrl: sanitizeHttpUrl(parsed.data.slideResourceUrl) }
        : {}),
      ...(parsed.data.isPublished !== undefined ? { isPublished: parsed.data.isPublished } : {}),
    },
  });

  res.json({ module: updated });
});

/**
 * Assignment Creation & Unified Review Queue
 */
const assignmentCreateSchema = z.object({
  moduleId: z.string().min(1),
  type: z.nativeEnum(AssignmentType).default(AssignmentType.ASSIGNMENT),
  title: z.string().min(2).max(200),
  instructions: z.string().min(5).max(8000),
  deadline: z.string().min(4),
  maxScore: z.number().int().min(1).max(1000).default(100),
  isRequired: z.boolean().default(true),
});

router.post('/assignments', async (req: Request, res: Response) => {
  const parsed = assignmentCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid assignment payload.', details: parsed.error.flatten() });
    return;
  }

  const deadlineDate = new Date(parsed.data.deadline);
  if (Number.isNaN(deadlineDate.getTime())) {
    res.status(400).json({ error: 'Please select a valid deadline date and time.' });
    return;
  }

  const assignment = await prisma.assignment.create({
    data: {
      moduleId: parsed.data.moduleId,
      type: parsed.data.type,
      title: sanitizePlainText(parsed.data.title),
      instructions: sanitizePlainText(parsed.data.instructions),
      deadline: deadlineDate,
      maxScore: parsed.data.maxScore,
      isRequired: parsed.data.isRequired,
    },
  });

  res.status(201).json({ assignment });
});

router.delete('/assignments/:id', async (req: Request, res: Response) => {
  await prisma.assignment.delete({ where: { id: String(req.params.id) } });
  res.json({ deleted: true });
});

router.get('/submissions', async (req: Request, res: Response) => {
  const statusFilter = typeof req.query.status === 'string' ? req.query.status : undefined;

  const submissions = await prisma.submission.findMany({
    where:
      statusFilter && Object.values(SubmissionStatus).includes(statusFilter as SubmissionStatus)
        ? { status: statusFilter as SubmissionStatus }
        : undefined,
    orderBy: { updatedAt: 'desc' },
    include: {
      user: { select: { id: true, fullName: true, email: true, track: true } },
      assignment: {
        select: {
          id: true,
          title: true,
          maxScore: true,
          deadline: true,
          module: { select: { weekNumber: true, title: true } },
        },
      },
    },
  });

  res.json({ submissions });
});

const reviewSubmissionSchema = z.object({
  status: z.enum([SubmissionStatus.APPROVED, SubmissionStatus.REVISION_REQUIRED]),
  score: z.number().int().min(0).max(1000),
  adminFeedback: z.string().max(4000).default(''),
});

router.patch('/submissions/:id/review', async (req: Request, res: Response) => {
  const parsed = reviewSubmissionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid review data.', details: parsed.error.flatten() });
    return;
  }

  const updated = await prisma.submission.update({
    where: { id: String(req.params.id) },
    data: {
      status: parsed.data.status,
      score: parsed.data.score,
      adminFeedback: sanitizePlainText(parsed.data.adminFeedback),
      reviewedAt: new Date(),
    },
    include: {
      user: { select: { email: true, fullName: true } },
      assignment: { select: { title: true, maxScore: true } },
    },
  });

  // Notify student via email whenever Admin reviews & writes feedback
  sendAcademyEmail({
    to: updated.user.email,
    subject: `Assignment Reviewed (${updated.status.replace('_', ' ')}): ${updated.assignment.title}`,
    title: `Your Submission Has Been Reviewed`,
    bodyText: [
      `Hello ${updated.user.fullName},`,
      `Your submission for "${updated.assignment.title}" has been marked ${updated.status.replace('_', ' ')} with a score of ${updated.score}/${updated.assignment.maxScore}.`,
      ...(updated.adminFeedback ? [`Mentor Feedback: ${updated.adminFeedback}`] : []),
    ].join('\n\n'),
  }).catch((e) => console.error('[Submission Review Email Error]', e));

  res.json({ submission: updated });
});

/**
 * Exam Builder, Proctoring Audit & Attempt Reset
 */
router.get('/assessments', async (_req: Request, res: Response) => {
  const assessments = await prisma.assessment.findMany({
    orderBy: { createdAt: 'desc' },
    include: {
      cohort: { select: { name: true, code: true } },
      _count: { select: { questions: true, attempts: true } },
    },
  });
  res.json({ assessments });
});

const assessmentCreateSchema = z.object({
  cohortId: z.string().min(1),
  moduleId: z.string().optional().or(z.literal('')),
  topicId: z.string().optional().or(z.literal('')),
  kind: z.nativeEnum(AssessmentKind).default(AssessmentKind.QUIZ),
  title: z.string().min(2).max(200),
  description: z.string().max(3000).optional().or(z.literal('')),
  durationMinutes: z.number().int().min(2).max(240),
  passingScorePercent: z.number().int().min(1).max(100).default(70),
  startWindow: z.string().optional().or(z.literal('')),
  endWindow: z.string().optional().or(z.literal('')),
  maxTabViolations: z.number().int().min(1).max(10).default(2),
  isPublished: z.boolean().default(true),
});

router.post('/assessments', async (req: Request, res: Response) => {
  const parsed = assessmentCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid assessment payload.', details: parsed.error.flatten() });
    return;
  }

  const startDate = parsed.data.startWindow ? new Date(parsed.data.startWindow) : new Date();
  const endDate = parsed.data.endWindow
    ? new Date(parsed.data.endWindow)
    : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

  let resolvedModuleId = parsed.data.moduleId || null;
  const resolvedTopicId = parsed.data.topicId || null;
  if (resolvedTopicId && !resolvedModuleId) {
    const topicRow = await prisma.moduleTopic.findUnique({
      where: { id: resolvedTopicId },
      select: { moduleId: true },
    });
    if (topicRow) resolvedModuleId = topicRow.moduleId;
  }

  const cleanTitle = sanitizePlainText(parsed.data.title);
  const slug = await generateUniqueAssessmentSlug(prisma, cleanTitle);

  const assessment = await prisma.assessment.create({
    data: {
      cohortId: parsed.data.cohortId,
      moduleId: resolvedModuleId,
      topicId: resolvedTopicId,
      kind: parsed.data.kind,
      slug,
      title: cleanTitle,
      description:
        sanitizePlainText(parsed.data.description || '') ||
        'Complete all questions carefully within the allotted time.',
      durationMinutes: parsed.data.durationMinutes,
      passingScorePercent: parsed.data.passingScorePercent,
      startWindow: startDate,
      endWindow: endDate,
      maxTabViolations: parsed.data.maxTabViolations,
      isPublished: parsed.data.isPublished,
    },
  });

  res.status(201).json({ assessment });
});

router.get('/assessments/:id/questions', async (req: Request, res: Response) => {
  const questions = await prisma.question.findMany({
    where: { assessmentId: String(req.params.id) },
    orderBy: [{ orderIndex: 'asc' }, { createdAt: 'asc' }],
  });
  res.json({ questions });
});

router.delete('/questions/:id', async (req: Request, res: Response) => {
  await prisma.question.delete({ where: { id: String(req.params.id) } });
  res.json({ deleted: true });
});

router.delete('/assessments/:id', async (req: Request, res: Response) => {
  await prisma.assessment.delete({ where: { id: String(req.params.id) } });
  res.json({ deleted: true });
});

const questionCreateSchema = z.object({
  questionText: z.string().min(2).max(4000),
  codeSnippet: z.string().max(4000).optional().or(z.literal('')),
  options: z.array(z.string().min(1).max(1000)).min(2).max(6),
  correctOptionIndex: z.number().int().min(0).max(5),
  points: z.number().int().min(1).max(100).default(5),
  orderIndex: z.number().int().min(0).default(0),
});

router.post('/assessments/:id/questions', async (req: Request, res: Response) => {
  const parsed = questionCreateSchema.safeParse(req.body);
  if (!parsed.success || parsed.data.correctOptionIndex >= parsed.data.options.length) {
    res.status(400).json({ error: 'Invalid question payload or correctOptionIndex out of range.' });
    return;
  }

  const question = await prisma.question.create({
    data: {
      assessmentId: String(req.params.id),
      questionText: sanitizePlainText(parsed.data.questionText),
      codeSnippet: parsed.data.codeSnippet ? parsed.data.codeSnippet.trim() : null,
      optionsJson: parsed.data.options.map((o) => sanitizePlainText(o)),
      correctOptionIndex: parsed.data.correctOptionIndex,
      points: parsed.data.points,
      orderIndex: parsed.data.orderIndex,
    },
  });

  res.status(201).json({ question });
});

const bulkQuestionsSchema = z.object({
  questions: z.array(questionCreateSchema).min(1).max(200),
});

router.post('/assessments/:id/questions/bulk', async (req: Request, res: Response) => {
  const parsed = bulkQuestionsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Invalid bulk question rows. Ensure every row has question text, at least 2 options, and a valid correct option.',
    });
    return;
  }

  const assessmentId = String(req.params.id);
  const existingCount = await prisma.question.count({ where: { assessmentId } });

  const created = await prisma.$transaction(
    parsed.data.questions.map((q, idx) =>
      prisma.question.create({
        data: {
          assessmentId,
          questionText: sanitizePlainText(q.questionText),
          codeSnippet: q.codeSnippet ? q.codeSnippet.trim() : null,
          optionsJson: q.options.map((o) => sanitizePlainText(o)),
          correctOptionIndex: Math.min(q.correctOptionIndex, q.options.length - 1),
          points: q.points ?? 10,
          orderIndex: existingCount + idx,
        },
      })
    )
  );

  res.status(201).json({ importedCount: created.length, questions: created });
});

router.get('/assessments/:id/attempts', async (req: Request, res: Response) => {
  const attempts = await prisma.examAttempt.findMany({
    where: { assessmentId: String(req.params.id) },
    orderBy: { startedAt: 'desc' },
    include: {
      user: { select: { id: true, fullName: true, email: true, track: true } },
    },
  });
  res.json({ attempts });
});

router.post('/attempts/:attemptId/reset', async (req: Request, res: Response) => {
  const deleted = await prisma.examAttempt.delete({
    where: { id: String(req.params.attemptId) },
  });
  res.json({ reset: true, deletedAttemptId: deleted.id });
});

/**
 * Announcements
 */
const announcementSchema = z.object({
  cohortId: z.string().min(1),
  title: z.string().min(3).max(200),
  body: z.string().min(5).max(6000),
  priority: z.nativeEnum(AnnouncementPriority).default(AnnouncementPriority.NORMAL),
});

router.post('/announcements', async (req: Request, res: Response) => {
  const parsed = announcementSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid announcement.' });
    return;
  }

  const announcement = await prisma.announcement.create({
    data: {
      cohortId: parsed.data.cohortId,
      title: sanitizePlainText(parsed.data.title),
      body: sanitizePlainText(parsed.data.body),
      priority: parsed.data.priority,
      createdBy: req.user!.id,
    },
  });

  res.status(201).json({ announcement });
});

/**
 * Certificates: One-Click Issue & Revoke
 */
router.get('/certificates', async (_req: Request, res: Response) => {
  const certificates = await prisma.certificate.findMany({
    orderBy: { issuedAt: 'desc' },
    include: {
      user: { select: { id: true, fullName: true, email: true, track: true } },
      cohort: { select: { name: true, code: true } },
    },
  });
  res.json({ certificates });
});

const issueCertSchema = z.object({
  userId: z.string().min(1),
  cohortId: z.string().min(1),
  capstoneTitle: z.string().min(3).max(240),
  capstoneLiveUrl: z.string().max(1024).optional().or(z.literal('')),
});

router.post('/certificates/issue', async (req: Request, res: Response) => {
  const parsed = issueCertSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid certificate payload.' });
    return;
  }

  const student = await prisma.user.findUnique({ where: { id: parsed.data.userId } });
  if (!student) {
    res.status(404).json({ error: 'Student not found.' });
    return;
  }

  const trackPrefixMap: Record<Track, string> = {
    AI_SOFTWARE_DEVELOPMENT: 'AI',
    AI_AUTOMATION: 'AA',
    PRODUCT_MANAGEMENT: 'PM',
    NO_CODE_WEB_DEVELOPMENT: 'NC',
    FRONTEND_WEB_DEVELOPMENT: 'FE',
    BACKEND_WEB_DEVELOPMENT: 'BE',
    SOCIAL_MEDIA_MANAGEMENT: 'SM',
  };
  const trackPrefix = trackPrefixMap[student.track] || 'ES';
  const year = new Date().getFullYear();
  const existingCount = await prisma.certificate.count();
  const serialNumber = `ES-${trackPrefix}-${year}-${String(existingCount + 1).padStart(3, '0')}`;

  const [certificate] = await prisma.$transaction([
    prisma.certificate.create({
      data: {
        userId: parsed.data.userId,
        cohortId: parsed.data.cohortId,
        serialNumber,
        capstoneTitle: sanitizePlainText(parsed.data.capstoneTitle),
        capstoneLiveUrl: sanitizeHttpUrl(parsed.data.capstoneLiveUrl),
      },
    }),
    prisma.user.update({
      where: { id: parsed.data.userId },
      data: { enrollmentStatus: EnrollmentStatus.GRADUATED },
    }),
  ]);

  res.status(201).json({ certificate });
});

router.post('/certificates/:id/revoke', async (req: Request, res: Response) => {
  const reason = sanitizePlainText(typeof req.body?.reason === 'string' ? req.body.reason : 'Administrative revocation');
  const cert = await prisma.certificate.update({
    where: { id: String(req.params.id) },
    data: {
      isRevoked: true,
      revokedAt: new Date(),
      revokeReason: reason,
    },
  });
  res.json({ certificate: cert });
});

/**
 * Student Roster & Follow-Up Filtering
 * Filter modes: ALL_ACTIVE | UNPAID | INACTIVE_5D | OVERDUE_ASSIGNMENTS | ALL
 */
router.get('/students', async (req: Request, res: Response) => {
  const filter = typeof req.query.filter === 'string' ? req.query.filter : 'ALL';
  const search = typeof req.query.q === 'string' ? req.query.q.trim() : '';

  const fiveDaysAgo = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000);
  const now = new Date();

  const whereBase: Record<string, unknown> = {
    role: UserRole.STUDENT,
    ...(search
      ? {
          OR: [
            { fullName: { contains: search, mode: 'insensitive' } },
            { email: { contains: search, mode: 'insensitive' } },
            { phoneNumber: { contains: search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  if (filter === 'UNPAID') {
    whereBase.enrollmentStatus = EnrollmentStatus.PENDING_PAYMENT;
  } else if (filter === 'ALL_ACTIVE') {
    whereBase.enrollmentStatus = { in: [EnrollmentStatus.ACTIVE, EnrollmentStatus.GRADUATED] };
  } else if (filter === 'INACTIVE_5D') {
    whereBase.enrollmentStatus = EnrollmentStatus.ACTIVE;
    whereBase.OR = [{ lastLoginAt: null }, { lastLoginAt: { lt: fiveDaysAgo } }];
  }

  const [students, advisors] = await Promise.all([
    prisma.user.findMany({
      where: whereBase,
      orderBy: { createdAt: 'desc' },
      take: 250,
      select: {
        id: true,
        fullName: true,
        email: true,
        phoneNumber: true,
        whatsappNumber: true,
        track: true,
        enrollmentStatus: true,
        accessBlockedReason: true,
        emailVerifiedAt: true,
        cohortId: true,
        classGroupId: true,
        isScholarshipSeat: true,
        scholarshipFeeNgn: true,
        courseStartDate: true,
        assignedAdvisorId: true,
        lastLoginAt: true,
        createdAt: true,
        cohort: { select: { name: true, code: true } },
        classGroup: {
          select: {
            id: true,
            name: true,
            scheduleDays: true,
            scheduleTime: true,
            zoomJoinUrl: true,
            tutor: { select: { id: true, fullName: true, email: true } },
          },
        },
        assignedAdvisor: { select: { id: true, fullName: true, email: true, role: true } },
        submissions: { select: { assignmentId: true, status: true } },
        _count: { select: { communicationsRecv: true } },
      },
    }),
    prisma.user.findMany({
      where: { role: { in: [UserRole.TUTOR, UserRole.ADMIN] } },
      orderBy: { fullName: 'asc' },
      select: { id: true, fullName: true, email: true, role: true },
    }),
  ]);

  if (filter === 'OVERDUE_ASSIGNMENTS') {
    const overdueAssignments = await prisma.assignment.findMany({
      where: { deadline: { lt: now }, isRequired: true, module: { isPublished: true } },
      select: { id: true, module: { select: { cohortId: true } } },
    });

    const filtered = students.filter((student) => {
      if (student.enrollmentStatus !== EnrollmentStatus.ACTIVE || !student.cohortId) return false;
      const cohortOverdue = overdueAssignments.filter((a) => a.module.cohortId === student.cohortId);
      const submittedIds = new Set(student.submissions.map((s) => s.assignmentId));
      return cohortOverdue.some((a) => !submittedIds.has(a.id));
    });

    res.json({
      students: filtered,
      advisors,
      templates: Object.values(EMAIL_TEMPLATES).map(({ id, label, subject }) => ({ id, label, subject })),
    });
    return;
  }

  res.json({
    students,
    advisors,
    templates: Object.values(EMAIL_TEMPLATES).map(({ id, label, subject }) => ({ id, label, subject })),
  });
});

router.get('/students/:id/communications', async (req: Request, res: Response) => {
  const logs = await prisma.communicationLog.findMany({
    where: { studentId: String(req.params.id) },
    orderBy: { sentAt: 'desc' },
    include: {
      admin: { select: { fullName: true, email: true } },
    },
  });
  res.json({ logs });
});

const emailFollowupSchema = z.object({
  studentIds: z.array(z.string().min(1)).min(1).max(100),
  templateId: z.enum(['TUITION_REMINDER', 'MISSING_ASSIGNMENT', 'CAPSTONE_REVIEW', 'CUSTOM']).default('CUSTOM'),
  subject: z.string().min(3).max(255).optional(),
  messageBody: z.string().min(5).max(6000).optional(),
});

router.post('/followup/email', async (req: Request, res: Response) => {
  const parsed = emailFollowupSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid email follow-up request.' });
    return;
  }

  const students = await prisma.user.findMany({
    where: { id: { in: parsed.data.studentIds }, role: UserRole.STUDENT },
    select: { id: true, fullName: true, email: true },
  });

  const results = [];
  for (const student of students) {
    let subject = parsed.data.subject ? sanitizePlainText(parsed.data.subject) : '';
    let body = parsed.data.messageBody ? sanitizePlainText(parsed.data.messageBody) : '';

    if (parsed.data.templateId !== 'CUSTOM') {
      const tpl = EMAIL_TEMPLATES[parsed.data.templateId];
      subject = subject || tpl.subject;
      body = body || tpl.body(student.fullName);
    }

    if (!subject || !body) {
      continue;
    }

    const emailRes = await sendAcademyEmail({
      to: student.email,
      subject,
      title: subject,
      bodyText: body,
    });

    const log = await prisma.communicationLog.create({
      data: {
        studentId: student.id,
        adminId: req.user!.id,
        channel: CommunicationChannel.EMAIL,
        subject,
        messageBody: body,
        deliveryStatus: emailRes.mode === 'SMTP' ? 'SENT_SMTP' : 'LOGGED_NO_SMTP',
        externalRef: emailRes.messageId ?? null,
      },
    });

    results.push({ studentId: student.id, email: student.email, logId: log.id, mode: emailRes.mode });
  }

  res.json({ dispatchedCount: results.length, results });
});

const whatsappFollowupSchema = z.object({
  studentIds: z.array(z.string().min(1)).min(1).max(50),
  messageBody: z.string().min(5).max(4000),
});

router.post('/followup/whatsapp', async (req: Request, res: Response) => {
  const parsed = whatsappFollowupSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid WhatsApp follow-up request.' });
    return;
  }

  const cleanTemplate = sanitizePlainText(parsed.data.messageBody);
  const students = await prisma.user.findMany({
    where: { id: { in: parsed.data.studentIds }, role: UserRole.STUDENT },
    select: { id: true, fullName: true, whatsappNumber: true, phoneNumber: true },
  });

  const results = [];
  for (const student of students) {
    const personalized = cleanTemplate.replace(/\{\{name\}\}/gi, student.fullName);
    const dispatch = await dispatchWhatsAppMessage({
      recipientPhone: student.whatsappNumber || student.phoneNumber,
      messageBody: personalized,
    });

    const log = await prisma.communicationLog.create({
      data: {
        studentId: student.id,
        adminId: req.user!.id,
        channel: CommunicationChannel.WHATSAPP,
        subject: 'Direct WhatsApp Outreach',
        messageBody: personalized,
        deliveryStatus: dispatch.deliveryStatus,
        externalRef: dispatch.externalRef ?? dispatch.deepLinkUrl,
      },
    });

    results.push({
      studentId: student.id,
      fullName: student.fullName,
      recipient: dispatch.formattedRecipient,
      mode: dispatch.mode,
      deepLinkUrl: dispatch.deepLinkUrl,
      logId: log.id,
    });
  }

  res.json({ dispatchedCount: results.length, results });
});

/**
 * Coupons & Scholarships Manager (Admin)
 */
router.get('/coupons', async (_req: Request, res: Response) => {
  const coupons = await prisma.coupon.findMany({
    orderBy: { createdAt: 'desc' },
    include: {
      author: { select: { fullName: true, email: true } },
    },
  });
  res.json({ coupons });
});

const couponCreateSchema = z.object({
  code: z
    .string()
    .min(3)
    .max(64)
    .regex(/^[A-Za-z0-9_-]+$/, 'Coupon code may only contain letters, numbers, hyphens, and underscores'),
  description: z.string().max(255).optional().or(z.literal('')),
  discountType: z.nativeEnum(DiscountType),
  discountValue: z.number().int().positive(),
  maxUses: z.number().int().min(1).max(10000).default(50),
  track: z.nativeEnum(Track).optional().nullable(),
  expiresAt: z.string().datetime().optional().or(z.literal('')),
});

router.post('/coupons', async (req: Request, res: Response) => {
  const parsed = couponCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid coupon parameters.', details: parsed.error.flatten() });
    return;
  }

  if (parsed.data.discountType === DiscountType.PERCENTAGE && parsed.data.discountValue > 100) {
    res.status(400).json({ error: 'Percentage discount cannot exceed 100%.' });
    return;
  }

  const code = parsed.data.code.trim().toUpperCase();
  const existing = await prisma.coupon.findUnique({ where: { code }, select: { id: true } });
  if (existing) {
    res.status(409).json({ error: `Coupon code "${code}" already exists.` });
    return;
  }

  const coupon = await prisma.coupon.create({
    data: {
      code,
      description: parsed.data.description ? sanitizePlainText(parsed.data.description) : null,
      discountType: parsed.data.discountType,
      discountValue: parsed.data.discountValue,
      maxUses: parsed.data.maxUses,
      track: parsed.data.track ?? null,
      expiresAt: parsed.data.expiresAt ? new Date(parsed.data.expiresAt) : null,
      createdBy: req.user!.id,
    },
  });

  res.status(201).json({ coupon });
});

router.patch('/coupons/:id/toggle', async (req: Request, res: Response) => {
  const existing = await prisma.coupon.findUnique({ where: { id: String(req.params.id) } });
  if (!existing) {
    res.status(404).json({ error: 'Coupon not found.' });
    return;
  }

  const coupon = await prisma.coupon.update({
    where: { id: existing.id },
    data: { isActive: !existing.isActive },
  });

  res.json({ coupon });
});

/**
 * Special Initial Payment Requests (< NGN 50,000) — Review & Auto-Generate Payment
 */
router.get('/special-requests', async (_req: Request, res: Response) => {
  const requests = await prisma.specialPaymentRequest.findMany({
    orderBy: { createdAt: 'desc' },
    include: {
      student: { select: { id: true, fullName: true, email: true, phoneNumber: true, track: true } },
      cohort: { select: { name: true, code: true, tuitionAmountNgn: true } },
      generatedTransaction: {
        select: { id: true, paymentReference: true, expectedAmountNgn: true, status: true },
      },
    },
  });
  res.json({ requests });
});

const reviewSpecialRequestSchema = z.object({
  decision: z.enum(['APPROVED', 'REJECTED']),
  adminNote: z.string().max(1500).default(''),
});

router.post('/special-requests/:id/review', async (req: Request, res: Response) => {
  const parsed = reviewSpecialRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid review decision.' });
    return;
  }

  const specialReq = await prisma.specialPaymentRequest.findUnique({
    where: { id: String(req.params.id) },
    include: { student: true, cohort: true },
  });

  if (!specialReq) {
    res.status(404).json({ error: 'Special payment request not found.' });
    return;
  }

  if (specialReq.status !== SpecialRequestStatus.PENDING) {
    res.status(409).json({ error: 'This request has already been reviewed.' });
    return;
  }

  const cleanNote = sanitizePlainText(parsed.data.adminNote);

  if (parsed.data.decision === 'APPROVED') {
    const paymentReference = generatePaymentReference();
    const generatedTx = await prisma.transaction.create({
      data: {
        userId: specialReq.userId,
        cohortId: specialReq.cohortId,
        paymentReference,
        expectedAmountNgn: specialReq.requestedAmountNgn,
        discountAmountNgn: 0,
        amountPaid: 0,
        status: TransactionStatus.INITIALIZED,
        adminAuditNote: `Auto-generated from approved special payment request by ${req.user!.email}${cleanNote ? `: ${cleanNote}` : ''}`,
      },
    });

    const updated = await prisma.specialPaymentRequest.update({
      where: { id: specialReq.id },
      data: {
        status: SpecialRequestStatus.APPROVED,
        adminNote: cleanNote || null,
        reviewedBy: req.user!.id,
        reviewedAt: new Date(),
        generatedTransactionId: generatedTx.id,
      },
      include: { generatedTransaction: true },
    });

    sendSpecialRequestDecisionEmail({
      to: specialReq.student.email,
      fullName: specialReq.student.fullName,
      approved: true,
      requestedAmountNgn: specialReq.requestedAmountNgn,
      cohortName: specialReq.cohort.name,
      adminNote: cleanNote,
    }).catch((e) => console.error('[Special Request Approve Email Error]', e));

    res.json({ request: updated });
    return;
  }

  const rejected = await prisma.specialPaymentRequest.update({
    where: { id: specialReq.id },
    data: {
      status: SpecialRequestStatus.REJECTED,
      adminNote: cleanNote || null,
      reviewedBy: req.user!.id,
      reviewedAt: new Date(),
    },
  });

  sendSpecialRequestDecisionEmail({
    to: specialReq.student.email,
    fullName: specialReq.student.fullName,
    approved: false,
    requestedAmountNgn: specialReq.requestedAmountNgn,
    cohortName: specialReq.cohort.name,
    adminNote: cleanNote,
  }).catch((e) => console.error('[Special Request Reject Email Error]', e));

  res.json({ request: rejected });
});

/**
 * Admin Access Control: Block (e.g. overdue tuition balance) or Unblock Student Portal Access
 */
const blockStudentSchema = z.object({
  reason: z.string().min(5, 'Provide a clear reason/note for the student').max(1000),
});

router.post('/students/:id/block', async (req: Request, res: Response) => {
  const parsed = blockStudentSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please enter a clear reason for restricting access.' });
    return;
  }

  const studentId = String(req.params.id);
  const cleanReason = sanitizePlainText(parsed.data.reason);
  const billing = await getStudentBillingSummary(studentId);
  if (!billing) {
    res.status(404).json({ error: 'Student not found.' });
    return;
  }

  const updated = await prisma.user.update({
    where: { id: studentId },
    data: {
      enrollmentStatus: EnrollmentStatus.SUSPENDED,
      accessBlockedReason: cleanReason,
    },
    select: { id: true, fullName: true, email: true, enrollmentStatus: true, accessBlockedReason: true },
  });

  sendAccessStatusEmail({
    to: updated.email,
    fullName: updated.fullName,
    blocked: true,
    reason: cleanReason,
    remainingBalanceNgn: billing.remainingBalanceNgn,
  }).catch((e) => console.error('[Access Blocked Email Error]', e));

  res.json({ student: updated });
});

router.post('/students/:id/unblock', async (req: Request, res: Response) => {
  const studentId = String(req.params.id);
  const note = sanitizePlainText(typeof req.body?.note === 'string' ? req.body.note : '');
  const billing = await getStudentBillingSummary(studentId);
  if (!billing) {
    res.status(404).json({ error: 'Student not found.' });
    return;
  }

  const updated = await prisma.user.update({
    where: { id: studentId },
    data: {
      enrollmentStatus: EnrollmentStatus.ACTIVE,
      accessBlockedReason: null,
    },
    select: { id: true, fullName: true, email: true, enrollmentStatus: true, accessBlockedReason: true },
  });

  sendAccessStatusEmail({
    to: updated.email,
    fullName: updated.fullName,
    blocked: false,
    reason: note,
    remainingBalanceNgn: billing.remainingBalanceNgn,
  }).catch((e) => console.error('[Access Unblocked Email Error]', e));

  res.json({ student: updated });
});

const studentOnboardingSchema = z.object({
  courseStartDate: z.string().datetime().nullable().optional(),
  assignedAdvisorId: z.string().min(1).max(64).nullable().optional(),
  classGroupId: z.string().min(1).max(64).nullable().optional(),
  note: z.string().max(1000).optional(),
  notifyStudent: z.boolean().optional(),
});

/**
 * Update a student's custom course start date, Class Group / Stream, and/or dedicated 1-on-1 Tutor / Course Advisor.
 * Automatically notifies the student via email when notifyStudent !== false.
 */
router.patch('/students/:id/onboarding', async (req: Request, res: Response) => {
  const parsed = studentOnboardingSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid onboarding schedule or advisor payload.' });
    return;
  }

  const studentId = String(req.params.id);
  const existing = await prisma.user.findUnique({
    where: { id: studentId },
    select: {
      id: true,
      role: true,
      fullName: true,
      email: true,
      courseStartDate: true,
      assignedAdvisorId: true,
      classGroupId: true,
      cohort: { select: { name: true } },
    },
  });

  if (!existing || existing.role !== UserRole.STUDENT) {
    res.status(404).json({ error: 'Student not found.' });
    return;
  }

  let advisorRecord: { id: string; fullName: string; email: string; role: UserRole } | null = null;
  if (parsed.data.assignedAdvisorId) {
    advisorRecord = await prisma.user.findFirst({
      where: {
        id: parsed.data.assignedAdvisorId,
        role: { in: [UserRole.TUTOR, UserRole.ADMIN] },
      },
      select: { id: true, fullName: true, email: true, role: true },
    });
    if (!advisorRecord) {
      res.status(404).json({ error: 'Selected tutor or course advisor not found.' });
      return;
    }
  }

  let groupRecord: {
    id: string;
    name: string;
    scheduleDays: string;
    scheduleTime: string;
    tutorId: string | null;
  } | null = null;
  if (parsed.data.classGroupId) {
    groupRecord = await prisma.classGroup.findUnique({
      where: { id: parsed.data.classGroupId },
      select: { id: true, name: true, scheduleDays: true, scheduleTime: true, tutorId: true },
    });
    if (!groupRecord) {
      res.status(404).json({ error: 'Selected class group not found.' });
      return;
    }
  }

  const updateData: {
    courseStartDate?: Date | null;
    assignedAdvisorId?: string | null;
    classGroupId?: string | null;
  } = {};

  if (parsed.data.courseStartDate !== undefined) {
    updateData.courseStartDate = parsed.data.courseStartDate ? new Date(parsed.data.courseStartDate) : null;
  }
  if (parsed.data.classGroupId !== undefined) {
    updateData.classGroupId = parsed.data.classGroupId || null;
  }
  if (parsed.data.assignedAdvisorId !== undefined) {
    updateData.assignedAdvisorId = parsed.data.assignedAdvisorId || null;
  } else if (groupRecord?.tutorId && !existing.assignedAdvisorId) {
    updateData.assignedAdvisorId = groupRecord.tutorId;
  }

  const updated = await prisma.user.update({
    where: { id: studentId },
    data: updateData,
    select: {
      id: true,
      fullName: true,
      email: true,
      courseStartDate: true,
      assignedAdvisorId: true,
      classGroupId: true,
      classGroup: {
        select: {
          id: true,
          name: true,
          scheduleDays: true,
          scheduleTime: true,
          zoomJoinUrl: true,
          tutor: { select: { id: true, fullName: true, email: true } },
        },
      },
      assignedAdvisor: { select: { id: true, fullName: true, email: true, role: true } },
      cohort: { select: { name: true, code: true } },
    },
  });

  const shouldNotify = parsed.data.notifyStudent !== false;
  const rawNote = sanitizePlainText(parsed.data.note || '');
  const groupScheduleLine = updated.classGroup
    ? `Assigned Class Stream: ${updated.classGroup.name} (${updated.classGroup.scheduleDays} · ${updated.classGroup.scheduleTime}).`
    : '';
  const cleanNote = [groupScheduleLine, rawNote].filter(Boolean).join(' ');
  if (shouldNotify && (updated.courseStartDate || updated.assignedAdvisor || updated.classGroup)) {
    sendOnboardingScheduleUpdateEmail({
      to: updated.email,
      fullName: updated.fullName,
      cohortName: updated.cohort?.name || 'ExtremeSolutions Academy',
      courseStartDate: updated.courseStartDate,
      advisorName: updated.assignedAdvisor?.fullName ?? updated.classGroup?.tutor?.fullName ?? null,
      advisorEmail: updated.assignedAdvisor?.email ?? updated.classGroup?.tutor?.email ?? null,
      note: cleanNote || null,
    }).catch((e) => console.error('[Onboarding Update Email Error]', e));

    prisma.communicationLog
      .create({
        data: {
          studentId: updated.id,
          adminId: req.user!.id,
          channel: CommunicationChannel.EMAIL,
          subject: 'Onboarding Schedule & Advisor Updated',
          messageBody: [
            updated.courseStartDate ? `Start: ${updated.courseStartDate.toISOString()}` : null,
            updated.assignedAdvisor ? `Advisor: ${updated.assignedAdvisor.fullName}` : null,
            cleanNote || null,
          ]
            .filter(Boolean)
            .join(' | ')
            .slice(0, 500),
          deliveryStatus: 'DISPATCHED',
        },
      })
      .catch((e) => console.error('[Onboarding Comm Log Error]', e));
  }

  res.json({ student: updated });
});

/**
 * Live Support Chat Monitor & Admin Takeover (Admin can view all live chats and join anytime)
 */
router.get('/chats', async (_req: Request, res: Response) => {
  const sessions = await prisma.chatSession.findMany({
    orderBy: [{ lastMessageAt: 'desc' }],
    take: 80,
    include: {
      user: { select: { id: true, fullName: true, email: true, enrollmentStatus: true } },
      messages: {
        orderBy: { createdAt: 'desc' },
        take: 1,
      },
      _count: { select: { messages: true } },
    },
  });

  // Sort ADMIN_REQUESTED to the top so admin sees urgent requests immediately
  sessions.sort((a, b) => {
    if (a.status === ChatSessionStatus.ADMIN_REQUESTED && b.status !== ChatSessionStatus.ADMIN_REQUESTED) {
      return -1;
    }
    if (b.status === ChatSessionStatus.ADMIN_REQUESTED && a.status !== ChatSessionStatus.ADMIN_REQUESTED) {
      return 1;
    }
    return b.lastMessageAt.getTime() - a.lastMessageAt.getTime();
  });

  res.json({ sessions });
});

router.get('/chats/:sessionId', async (req: Request, res: Response) => {
  const session = await prisma.chatSession.findUnique({
    where: { id: String(req.params.sessionId) },
    include: {
      user: { select: { id: true, fullName: true, email: true, phoneNumber: true, enrollmentStatus: true } },
      messages: { orderBy: { createdAt: 'asc' }, take: 200 },
    },
  });

  if (!session) {
    res.status(404).json({ error: 'Chat session not found.' });
    return;
  }

  res.json({ session });
});

router.post('/chats/:sessionId/join', async (req: Request, res: Response) => {
  const sessionId = String(req.params.sessionId);
  const existing = await prisma.chatSession.findUnique({ where: { id: sessionId } });
  if (!existing) {
    res.status(404).json({ error: 'Chat session not found.' });
    return;
  }

  if (existing.status !== ChatSessionStatus.ADMIN_JOINED) {
    await prisma.$transaction([
      prisma.chatSession.update({
        where: { id: sessionId },
        data: {
          status: ChatSessionStatus.ADMIN_JOINED,
          adminJoinedBy: req.user!.id,
          lastMessageAt: new Date(),
        },
      }),
      prisma.chatMessage.create({
        data: {
          sessionId,
          senderType: ChatSenderType.SYSTEM,
          senderName: 'System',
          body: `${req.user!.fullName} (ExtremeSolutions Admin) has joined the conversation.`,
        },
      }),
    ]);
  }

  const updated = await prisma.chatSession.findUnique({
    where: { id: sessionId },
    include: { messages: { orderBy: { createdAt: 'asc' }, take: 200 } },
  });

  res.json({ session: updated });
});

const adminChatMessageSchema = z.object({
  body: z.string().min(1).max(2000),
});

router.post('/chats/:sessionId/message', async (req: Request, res: Response) => {
  const parsed = adminChatMessageSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Reply cannot be empty.' });
    return;
  }

  const sessionId = String(req.params.sessionId);
  const existing = await prisma.chatSession.findUnique({ where: { id: sessionId } });
  if (!existing) {
    res.status(404).json({ error: 'Chat session not found.' });
    return;
  }

  const cleanBody = sanitizePlainText(parsed.data.body);

  // Auto-join if admin replies directly without clicking Join first
  const ops = [];
  if (existing.status !== ChatSessionStatus.ADMIN_JOINED) {
    ops.push(
      prisma.chatMessage.create({
        data: {
          sessionId,
          senderType: ChatSenderType.SYSTEM,
          senderName: 'System',
          body: `${req.user!.fullName} (ExtremeSolutions Admin) has joined the conversation.`,
        },
      })
    );
  }

  ops.push(
    prisma.chatSession.update({
      where: { id: sessionId },
      data: {
        status: ChatSessionStatus.ADMIN_JOINED,
        adminJoinedBy: req.user!.id,
        lastMessageAt: new Date(),
      },
    }),
    prisma.chatMessage.create({
      data: {
        sessionId,
        senderType: ChatSenderType.ADMIN,
        senderName: `${req.user!.fullName} (Admin)`,
        body: cleanBody,
      },
    })
  );

  await prisma.$transaction(ops);

  const updated = await prisma.chatSession.findUnique({
    where: { id: sessionId },
    include: { messages: { orderBy: { createdAt: 'asc' }, take: 200 } },
  });

  res.status(201).json({ session: updated });
});

router.post('/chats/:sessionId/handback-ai', async (req: Request, res: Response) => {
  const sessionId = String(req.params.sessionId);
  await prisma.$transaction([
    prisma.chatSession.update({
      where: { id: sessionId },
      data: { status: ChatSessionStatus.AI_ACTIVE, lastMessageAt: new Date() },
    }),
    prisma.chatMessage.create({
      data: {
        sessionId,
        senderType: ChatSenderType.SYSTEM,
        senderName: 'System',
        body: 'The Academy Assistant has resumed support for this conversation.',
      },
    }),
  ]);

  const updated = await prisma.chatSession.findUnique({
    where: { id: sessionId },
    include: { messages: { orderBy: { createdAt: 'asc' }, take: 200 } },
  });
  res.json({ session: updated });
});

/**
 * Admin-Only Tutor Invitation & Course/Cohort Assignment System
 */
const inviteTutorSchema = z.object({
  fullName: z.string().min(2).max(160),
  email: z.string().email().max(255),
  phoneNumber: z.string().min(7).max(32).optional().or(z.literal('')),
  cohortIds: z.array(z.string().min(1)).default([]),
});

const updateTutorCohortsSchema = z.object({
  cohortIds: z.array(z.string().min(1)),
});

router.get('/tutors', async (_req: Request, res: Response) => {
  const tutors = await prisma.user.findMany({
    where: { role: UserRole.TUTOR },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      fullName: true,
      email: true,
      phoneNumber: true,
      enrollmentStatus: true,
      emailVerifiedAt: true,
      inviteTokenHash: true,
      inviteExpiresAt: true,
      lastLoginAt: true,
      createdAt: true,
      tutorAssignments: {
        include: {
          cohort: {
            select: {
              id: true,
              name: true,
              code: true,
              track: true,
              _count: { select: { students: true, modules: true } },
            },
          },
        },
      },
    },
  });

  res.json({
    tutors: tutors.map((t) => ({
      id: t.id,
      fullName: t.fullName,
      email: t.email,
      phoneNumber: t.phoneNumber,
      status: t.inviteTokenHash ? 'INVITE_PENDING' : t.enrollmentStatus,
      lastLoginAt: t.lastLoginAt,
      createdAt: t.createdAt,
      cohorts: t.tutorAssignments.map((a) => ({
        id: a.cohort.id,
        name: a.cohort.name,
        code: a.cohort.code,
        track: a.cohort.track,
        studentCount: a.cohort._count.students,
        moduleCount: a.cohort._count.modules,
      })),
    })),
  });
});

router.post('/tutors/invite', async (req: Request, res: Response) => {
  const parsed = inviteTutorSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Provide tutor name and a valid email address.' });
    return;
  }

  const email = parsed.data.email.trim().toLowerCase();
  const fullName = sanitizePlainText(parsed.data.fullName);
  const phone = sanitizePlainText(parsed.data.phoneNumber || 'Not provided');

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const rawInviteToken = generateSecureToken(32);
  const inviteTokenHash = sha256Hex(rawInviteToken);
  const inviteExpiresAt = new Date(Date.now() + 72 * 60 * 60 * 1000);
  const placeholderPasswordHash = await hashPassword(generateSecureToken(24));

  const validCohorts = parsed.data.cohortIds.length
    ? await prisma.cohort.findMany({
        where: { id: { in: parsed.data.cohortIds } },
        select: { id: true, name: true },
      })
    : [];

  const tutor = await prisma.user.create({
    data: {
      fullName,
      email,
      phoneNumber: phone,
      whatsappNumber: phone,
      passwordHash: placeholderPasswordHash,
      role: UserRole.TUTOR,
      enrollmentStatus: EnrollmentStatus.ACTIVE,
      inviteTokenHash,
      inviteExpiresAt,
      tutorAssignments: {
        create: validCohorts.map((c) => ({ cohortId: c.id })),
      },
    },
    select: { id: true, fullName: true, email: true },
  });

  const inviteUrl = `${env.APP_URL}/tutor-invite?token=${encodeURIComponent(rawInviteToken)}`;
  const emailResult = await sendTutorInviteEmail({
    to: tutor.email,
    fullName: tutor.fullName,
    cohortNames: validCohorts.map((c) => c.name),
    inviteUrl,
  });

  res.status(201).json({
    tutor,
    inviteSent: emailResult.sent,
    inviteUrl: emailResult.sent ? undefined : inviteUrl,
  });
});

router.patch('/tutors/:id/cohorts', async (req: Request, res: Response) => {
  const parsed = updateTutorCohortsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Provide a valid list of cohort IDs.' });
    return;
  }

  const tutorId = String(req.params.id);
  const tutor = await prisma.user.findFirst({ where: { id: tutorId, role: UserRole.TUTOR } });
  if (!tutor) {
    res.status(404).json({ error: 'Tutor not found.' });
    return;
  }

  await prisma.$transaction([
    prisma.tutorCohortAssignment.deleteMany({ where: { tutorId } }),
    ...parsed.data.cohortIds.map((cohortId) =>
      prisma.tutorCohortAssignment.create({ data: { tutorId, cohortId } })
    ),
  ]);

  res.json({ updated: true });
});

router.post('/tutors/:id/resend-invite', async (req: Request, res: Response) => {
  const tutorId = String(req.params.id);
  const tutor = await prisma.user.findFirst({
    where: { id: tutorId, role: UserRole.TUTOR },
    include: { tutorAssignments: { include: { cohort: { select: { name: true } } } } },
  });
  if (!tutor) {
    res.status(404).json({ error: 'Tutor not found.' });
    return;
  }

  const rawInviteToken = generateSecureToken(32);
  const inviteTokenHash = sha256Hex(rawInviteToken);
  const inviteExpiresAt = new Date(Date.now() + 72 * 60 * 60 * 1000);

  await prisma.user.update({
    where: { id: tutor.id },
    data: { inviteTokenHash, inviteExpiresAt },
  });

  const inviteUrl = `${env.APP_URL}/tutor-invite?token=${encodeURIComponent(rawInviteToken)}`;
  const emailResult = await sendTutorInviteEmail({
    to: tutor.email,
    fullName: tutor.fullName,
    cohortNames: tutor.tutorAssignments.map((a) => a.cohort.name),
    inviteUrl,
  });

  res.json({ resent: true, inviteSent: emailResult.sent });
});

const ADMIN_TRACK_LABELS: Record<Track, string> = {
  AI_SOFTWARE_DEVELOPMENT: 'AI Software Development',
  AI_AUTOMATION: 'AI Automation',
  PRODUCT_MANAGEMENT: 'Product Management',
  NO_CODE_WEB_DEVELOPMENT: 'No-Code Web Development',
  FRONTEND_WEB_DEVELOPMENT: 'Frontend Development',
  BACKEND_WEB_DEVELOPMENT: 'Backend Development',
  SOCIAL_MEDIA_MANAGEMENT: 'Social Media Management',
};

async function checkStudentStarted(userId: string): Promise<boolean> {
  const [topics, modules, submissions, attempts] = await Promise.all([
    prisma.topicCompletion.count({ where: { userId } }),
    prisma.moduleCompletion.count({ where: { userId } }),
    prisma.submission.count({ where: { userId } }),
    prisma.examAttempt.count({ where: { userId } }),
  ]);
  return topics + modules + submissions + attempts > 0;
}

/**
 * List Programme / Track Change Requests for Admin review
 */
router.get('/track-change-requests', async (_req: Request, res: Response) => {
  const rows = await prisma.trackChangeRequest.findMany({
    orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
    take: 100,
    include: {
      user: {
        select: {
          id: true,
          fullName: true,
          email: true,
          track: true,
          enrollmentStatus: true,
          cohort: { select: { id: true, name: true, code: true } },
        },
      },
    },
  });

  const enriched = await Promise.all(
    rows.map(async (r) => ({
      ...r,
      studentHasStarted: await checkStudentStarted(r.userId),
    }))
  );

  res.json({ requests: enriched });
});

const reviewTrackChangeSchema = z.object({
  decision: z.enum(['APPROVED', 'REJECTED']),
  adminNote: z.string().max(1000).optional(),
});

/**
 * Approve or Reject a Student Programme Change Request.
 * Enforces the rule: if the student has already started coursework, approval is blocked.
 */
router.post('/track-change-requests/:id/review', async (req: Request, res: Response) => {
  const parsed = reviewTrackChangeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid review decision payload.' });
    return;
  }

  const requestId = String(req.params.id);
  const existing = await prisma.trackChangeRequest.findUnique({
    where: { id: requestId },
    include: {
      user: { select: { id: true, fullName: true, email: true, track: true, cohortId: true } },
    },
  });

  if (!existing) {
    res.status(404).json({ error: 'Programme change request not found.' });
    return;
  }

  if (existing.status !== TrackChangeStatus.PENDING) {
    res.status(409).json({ error: 'This request has already been reviewed.' });
    return;
  }

  const cleanNote = sanitizePlainText(parsed.data.adminNote || '');

  if (parsed.data.decision === 'REJECTED') {
    const updated = await prisma.trackChangeRequest.update({
      where: { id: existing.id },
      data: {
        status: TrackChangeStatus.REJECTED,
        adminNote: cleanNote || null,
        reviewedById: req.user!.id,
        reviewedAt: new Date(),
      },
    });

    let emailSent = false;
    try {
      const mailRes = await sendTrackChangeDecisionEmail({
        to: existing.user.email,
        fullName: existing.user.fullName,
        approved: false,
        fromTrackLabel: ADMIN_TRACK_LABELS[existing.fromTrack],
        toTrackLabel: ADMIN_TRACK_LABELS[existing.toTrack],
        adminNote: cleanNote || null,
      });
      emailSent = mailRes.sent;
    } catch (e) {
      console.error('[Track Change Reject Email Error]', e);
    }

    res.json({ request: updated, emailSent });
    return;
  }

  // Approval path: strictly verify student has NOT started coursework yet
  const hasStarted = await checkStudentStarted(existing.userId);
  if (hasStarted) {
    res.status(409).json({
      error:
        'Cannot approve: this student has already started coursework in their current programme.',
    });
    return;
  }

  const targetCohort = await prisma.cohort.findFirst({
    where: { track: existing.toTrack, isActive: true },
    orderBy: { startDate: 'desc' },
  });

  if (!targetCohort) {
    res.status(400).json({
      error: `No active cohort found for ${ADMIN_TRACK_LABELS[existing.toTrack]}.`,
    });
    return;
  }

  const updated = await prisma.$transaction(async (db) => {
    const claim = await db.trackChangeRequest.updateMany({
      where: { id: existing.id, status: TrackChangeStatus.PENDING },
      data: {
        status: TrackChangeStatus.APPROVED,
        toCohortId: targetCohort.id,
        adminNote: cleanNote || null,
        reviewedById: req.user!.id,
        reviewedAt: new Date(),
      },
    });
    if (claim.count === 0) return null;

    await db.user.update({
      where: { id: existing.userId },
      data: {
        track: existing.toTrack,
        cohortId: targetCohort.id,
      },
    });

    return db.trackChangeRequest.findUnique({ where: { id: existing.id } });
  });

  if (!updated) {
    res.status(409).json({ error: 'This request was already processed.' });
    return;
  }

  let emailSent = false;
  try {
    const mailRes = await sendTrackChangeDecisionEmail({
      to: existing.user.email,
      fullName: existing.user.fullName,
      approved: true,
      fromTrackLabel: ADMIN_TRACK_LABELS[existing.fromTrack],
      toTrackLabel: ADMIN_TRACK_LABELS[existing.toTrack],
      newCohortName: targetCohort.name,
      adminNote: cleanNote || null,
    });
    emailSent = mailRes.sent;
  } catch (e) {
    console.error('[Track Change Approve Email Error]', e);
  }

  res.json({ request: updated, newCohort: targetCohort, emailSent });
});

const directTrackSwitchSchema = z.object({
  toTrack: z.nativeEnum(Track),
  note: z.string().max(1000).optional(),
  notifyStudent: z.boolean().optional(),
});

/**
 * Direct Admin Programme Switch (for students who have NOT started coursework yet).
 */
router.patch('/students/:id/track', async (req: Request, res: Response) => {
  const parsed = directTrackSwitchSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please select a valid target programme.' });
    return;
  }

  const studentId = String(req.params.id);
  const student = await prisma.user.findUnique({
    where: { id: studentId },
    select: { id: true, role: true, fullName: true, email: true, track: true, cohortId: true },
  });

  if (!student || student.role !== UserRole.STUDENT) {
    res.status(404).json({ error: 'Student not found.' });
    return;
  }

  if (student.track === parsed.data.toTrack) {
    res.status(400).json({ error: 'Student is already in that programme.' });
    return;
  }

  const hasStarted = await checkStudentStarted(student.id);
  if (hasStarted) {
    res.status(409).json({
      error:
        'Cannot change programme: this student has already started coursework in their current programme.',
    });
    return;
  }

  const targetCohort = await prisma.cohort.findFirst({
    where: { track: parsed.data.toTrack, isActive: true },
    orderBy: { startDate: 'desc' },
  });

  if (!targetCohort) {
    res.status(400).json({
      error: `No active cohort found for ${ADMIN_TRACK_LABELS[parsed.data.toTrack]}.`,
    });
    return;
  }

  const cleanNote = sanitizePlainText(parsed.data.note || '');

  await prisma.$transaction(async (db) => {
    await db.user.update({
      where: { id: student.id },
      data: {
        track: parsed.data.toTrack,
        cohortId: targetCohort.id,
      },
    });
    await db.trackChangeRequest.updateMany({
      where: { userId: student.id, status: TrackChangeStatus.PENDING },
      data: {
        status: TrackChangeStatus.APPROVED,
        toTrack: parsed.data.toTrack,
        toCohortId: targetCohort.id,
        adminNote: cleanNote || 'Switched directly by Admin',
        reviewedById: req.user!.id,
        reviewedAt: new Date(),
      },
    });
    await db.trackChangeRequest.create({
      data: {
        userId: student.id,
        fromTrack: student.track,
        toTrack: parsed.data.toTrack,
        fromCohortId: student.cohortId,
        toCohortId: targetCohort.id,
        reason: cleanNote || 'Admin-approved programme switch prior to starting coursework',
        status: TrackChangeStatus.APPROVED,
        adminNote: cleanNote || null,
        reviewedById: req.user!.id,
        reviewedAt: new Date(),
      },
    });
  });

  if (parsed.data.notifyStudent !== false) {
    sendTrackChangeDecisionEmail({
      to: student.email,
      fullName: student.fullName,
      approved: true,
      fromTrackLabel: ADMIN_TRACK_LABELS[student.track],
      toTrackLabel: ADMIN_TRACK_LABELS[parsed.data.toTrack],
      newCohortName: targetCohort.name,
      adminNote: cleanNote || null,
    }).catch((e) => console.error('[Direct Track Switch Email Error]', e));
  }

  res.json({
    switched: true,
    fromTrack: student.track,
    toTrack: parsed.data.toTrack,
    cohort: targetCohort,
  });
});

/**
 * Admin Impersonation ("Login as Student"):
 * Allows an ADMIN to sign into a student's account to test or verify their exact experience,
 * while preserving a signed HTTP-only admin-return cookie for 1-click restoration.
 */
router.post('/students/:id/impersonate', async (req: Request, res: Response) => {
  const studentId = String(req.params.id);
  const student = await prisma.user.findUnique({
    where: { id: studentId },
    select: {
      id: true,
      fullName: true,
      email: true,
      role: true,
      track: true,
      enrollmentStatus: true,
      cohortId: true,
    },
  });

  if (!student || student.role !== UserRole.STUDENT) {
    res.status(404).json({ error: 'Student account not found.' });
    return;
  }

  const adminReturnToken = signAdminReturnToken(req.user!.id, student.id);
  const studentAccessToken = signAccessToken(student.id, student.role);
  const rawRefresh = generateSecureToken(48);

  await prisma.refreshToken.create({
    data: {
      userId: student.id,
      tokenHash: sha256Hex(rawRefresh),
      expiresAt: new Date(Date.now() + 2 * 60 * 60 * 1000),
      userAgent: `[Admin Impersonation by ${req.user!.email}] ${req.header('user-agent') || ''}`.slice(0, 500),
      ipAddress: req.ip?.slice(0, 64) ?? null,
    },
  });

  setAdminReturnCookie(res, adminReturnToken);
  setAuthCookies(res, studentAccessToken, rawRefresh);

  res.json({
    impersonating: true,
    student,
  });
});

/**
 * Cohort-Wide Progression Controls (Lock / Unlock & Mark Complete / In Progress)
 */
const statusToggleSchema = z.object({
  isLocked: z.boolean().optional(),
  isCompleted: z.boolean().optional(),
  totalSections: z.number().int().min(1).max(50).optional(),
  completedSections: z.number().int().min(0).max(50).optional(),
});

router.patch('/modules/:id/status', async (req: Request, res: Response) => {
  const parsed = statusToggleSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid status update payload.' });
    return;
  }
  const moduleId = String(req.params.id);
  const existing = await prisma.module.findUnique({
    where: { id: moduleId },
    include: { topics: { select: { id: true, totalSections: true } } },
  });
  if (!existing) {
    res.status(404).json({ error: 'Week module not found.' });
    return;
  }
  const updated = await prisma.module.update({
    where: { id: moduleId },
    data: {
      ...(parsed.data.isLocked !== undefined ? { isLocked: parsed.data.isLocked } : {}),
      ...(parsed.data.isCompleted !== undefined ? { isCompleted: parsed.data.isCompleted } : {}),
    },
  });

  if (parsed.data.isCompleted === true && existing.topics.length > 0) {
    await prisma.$transaction(
      existing.topics.map((t) =>
        prisma.moduleTopic.update({
          where: { id: t.id },
          data: { isCompleted: true, completedSections: Math.max(1, t.totalSections ?? 1) },
        })
      )
    );
  }

  res.json({ module: updated });
});

router.patch('/topics/:id/status', async (req: Request, res: Response) => {
  const parsed = statusToggleSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid status update payload.' });
    return;
  }
  const topicId = String(req.params.id);
  const existing = await prisma.moduleTopic.findUnique({
    where: { id: topicId },
    select: {
      id: true,
      moduleId: true,
      isCompleted: true,
      totalSections: true,
      completedSections: true,
    },
  });
  if (!existing) {
    res.status(404).json({ error: 'Topic not found.' });
    return;
  }

  const nextTotal =
    parsed.data.totalSections !== undefined
      ? Math.max(1, parsed.data.totalSections)
      : Math.max(1, existing.totalSections ?? 1);
  let nextDone = Math.max(0, Math.min(nextTotal, existing.completedSections ?? 0));
  let nextCompleted = existing.isCompleted;

  if (parsed.data.completedSections !== undefined) {
    nextDone = Math.max(0, Math.min(nextTotal, parsed.data.completedSections));
    nextCompleted = nextDone >= nextTotal;
  } else if (parsed.data.isCompleted !== undefined) {
    nextCompleted = parsed.data.isCompleted;
    nextDone = nextCompleted ? nextTotal : 0;
  } else if (parsed.data.totalSections !== undefined) {
    nextDone = Math.max(0, Math.min(nextTotal, existing.completedSections ?? 0));
    nextCompleted = nextDone >= nextTotal;
  }

  const updated = await prisma.moduleTopic.update({
    where: { id: topicId },
    data: {
      ...(parsed.data.isLocked !== undefined ? { isLocked: parsed.data.isLocked } : {}),
      totalSections: nextTotal,
      completedSections: nextDone,
      isCompleted: nextCompleted,
    },
  });

  const siblings = await prisma.moduleTopic.findMany({
    where: { moduleId: existing.moduleId, isPublished: true },
    select: { isCompleted: true },
  });
  const allDone = siblings.length > 0 && siblings.every((s) => s.isCompleted);
  await prisma.module.update({
    where: { id: existing.moduleId },
    data: { isCompleted: allDone },
  });

  res.json({ topic: updated });
});

/**
 * Individual Student Progression Overrides (1-on-1 Pacing / Late Joiners)
 */
router.get('/students/:id/progression', async (req: Request, res: Response) => {
  const studentId = String(req.params.id);
  const student = await prisma.user.findUnique({
    where: { id: studentId },
    select: {
      id: true,
      fullName: true,
      email: true,
      role: true,
      cohortId: true,
      cohort: { select: { id: true, name: true, code: true, plannedWeeks: true } },
    },
  });
  if (!student || student.role !== UserRole.STUDENT) {
    res.status(404).json({ error: 'Student not found.' });
    return;
  }
  if (!student.cohortId) {
    res.json({ student, modules: [] });
    return;
  }
  const [modules, controls] = await Promise.all([
    prisma.module.findMany({
      where: { cohortId: student.cohortId, isPublished: true },
      orderBy: { weekNumber: 'asc' },
      select: {
        id: true,
        weekNumber: true,
        title: true,
        isLocked: true,
        isCompleted: true,
        topics: {
          where: { isPublished: true },
          orderBy: { orderIndex: 'asc' },
          select: {
            id: true,
            orderIndex: true,
            title: true,
            isLocked: true,
            isCompleted: true,
            totalSections: true,
            completedSections: true,
          },
        },
      },
    }),
    prisma.studentCurriculumControl.findMany({
      where: { userId: student.id },
      select: {
        targetType: true,
        targetId: true,
        isLocked: true,
        isCompleted: true,
        completedSections: true,
      },
    }),
  ]);

  const modMap = new Map(
    controls.filter((c) => c.targetType === 'MODULE').map((c) => [c.targetId, c])
  );
  const topMap = new Map(
    controls.filter((c) => c.targetType === 'TOPIC').map((c) => [c.targetId, c])
  );

  const enriched = modules.map((m) => {
    const mc = modMap.get(m.id);
    const effectiveLocked = mc?.isLocked ?? m.isLocked;
    const effectiveCompleted = mc?.isCompleted ?? m.isCompleted;
    let weekTotalSec = 0;
    let weekDoneSec = 0;
    const enrichedTopics = m.topics.map((t) => {
      const tc = topMap.get(t.id);
      const totalSec = Math.max(1, t.totalSections ?? 1);
      const rawDone = tc?.completedSections ?? t.completedSections ?? 0;
      const topDoneFlag = tc?.isCompleted ?? t.isCompleted;
      const effDone = topDoneFlag ? totalSec : Math.max(0, Math.min(totalSec, rawDone));
      weekTotalSec += totalSec;
      weekDoneSec += effDone;
      return {
        id: t.id,
        orderIndex: t.orderIndex,
        title: t.title,
        totalSections: totalSec,
        cohortCompletedSections: Math.max(0, Math.min(totalSec, t.completedSections ?? 0)),
        overrideCompletedSections: tc?.completedSections ?? null,
        effectiveCompletedSections: effDone,
        progressPercent: Math.round((effDone / totalSec) * 100),
        cohortLocked: t.isLocked,
        cohortCompleted: t.isCompleted,
        overrideLocked: tc?.isLocked ?? null,
        overrideCompleted: tc?.isCompleted ?? null,
        effectiveLocked: tc?.isLocked ?? (t.isLocked || effectiveLocked),
        effectiveCompleted: topDoneFlag || effDone >= totalSec,
      };
    });
    const weekProgressPercent =
      m.topics.length > 0
        ? effectiveCompleted
          ? 100
          : weekTotalSec > 0
            ? Math.round((weekDoneSec / weekTotalSec) * 100)
            : 0
        : effectiveCompleted
          ? 100
          : 0;
    return {
      id: m.id,
      weekNumber: m.weekNumber,
      title: m.title,
      cohortLocked: m.isLocked,
      cohortCompleted: m.isCompleted,
      overrideLocked: mc?.isLocked ?? null,
      overrideCompleted: mc?.isCompleted ?? null,
      effectiveLocked,
      effectiveCompleted,
      weekProgressPercent,
      topics: enrichedTopics,
    };
  });

  res.json({ student, modules: enriched });
});

const studentControlOverrideSchema = z.object({
  targetType: z.enum(['MODULE', 'TOPIC']),
  targetId: z.string().min(1),
  isLocked: z.boolean().nullable().optional(),
  isCompleted: z.boolean().nullable().optional(),
  completedSections: z.number().int().min(0).max(50).nullable().optional(),
});

router.put('/students/:id/progression', async (req: Request, res: Response) => {
  const parsed = studentControlOverrideSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid student progression payload.' });
    return;
  }
  const studentId = String(req.params.id);
  const student = await prisma.user.findUnique({
    where: { id: studentId },
    select: { id: true, role: true },
  });
  if (!student || student.role !== UserRole.STUDENT) {
    res.status(404).json({ error: 'Student not found.' });
    return;
  }

  const existing = await prisma.studentCurriculumControl.findUnique({
    where: {
      userId_targetType_targetId: {
        userId: studentId,
        targetType: parsed.data.targetType,
        targetId: parsed.data.targetId,
      },
    },
  });

  const nextLocked =
    parsed.data.isLocked !== undefined ? parsed.data.isLocked : (existing?.isLocked ?? null);
  let nextCompleted =
    parsed.data.isCompleted !== undefined
      ? parsed.data.isCompleted
      : (existing?.isCompleted ?? null);
  let nextDoneSections =
    parsed.data.completedSections !== undefined
      ? parsed.data.completedSections
      : (existing?.completedSections ?? null);

  if (parsed.data.targetType === 'TOPIC' && parsed.data.completedSections !== undefined) {
    if (parsed.data.completedSections === null) {
      nextDoneSections = null;
      nextCompleted = null;
    } else {
      const topicRow = await prisma.moduleTopic.findUnique({
        where: { id: parsed.data.targetId },
        select: { totalSections: true },
      });
      const maxSec = Math.max(1, topicRow?.totalSections ?? 1);
      nextDoneSections = Math.max(0, Math.min(maxSec, parsed.data.completedSections));
      nextCompleted = nextDoneSections >= maxSec;
    }
  } else if (parsed.data.targetType === 'TOPIC' && parsed.data.isCompleted !== undefined) {
    if (parsed.data.isCompleted === null) {
      nextDoneSections = null;
    } else {
      const topicRow = await prisma.moduleTopic.findUnique({
        where: { id: parsed.data.targetId },
        select: { totalSections: true },
      });
      const maxSec = Math.max(1, topicRow?.totalSections ?? 1);
      nextDoneSections = parsed.data.isCompleted ? maxSec : 0;
    }
  }

  if (nextLocked === null && nextCompleted === null && nextDoneSections === null) {
    await prisma.studentCurriculumControl.deleteMany({
      where: {
        userId: studentId,
        targetType: parsed.data.targetType,
        targetId: parsed.data.targetId,
      },
    });
    res.json({ updated: true, inherited: true });
    return;
  }

  const saved = await prisma.studentCurriculumControl.upsert({
    where: {
      userId_targetType_targetId: {
        userId: studentId,
        targetType: parsed.data.targetType,
        targetId: parsed.data.targetId,
      },
    },
    update: {
      isLocked: nextLocked,
      isCompleted: nextCompleted,
      completedSections: nextDoneSections,
      updatedById: req.user!.id,
    },
    create: {
      userId: studentId,
      targetType: parsed.data.targetType,
      targetId: parsed.data.targetId,
      isLocked: nextLocked,
      isCompleted: nextCompleted,
      completedSections: nextDoneSections,
      updatedById: req.user!.id,
    },
  });

  res.json({ updated: true, control: saved });
});

/**
 * Class Groups / Tutor Streams & Scholarship Seat Settings
 */
const classGroupSchema = z.object({
  name: z.string().min(2).max(120),
  scheduleDays: z.string().min(2).max(120),
  scheduleTime: z.string().min(2).max(80),
  zoomJoinUrl: z.string().max(1024).optional().or(z.literal('')),
  maxStudents: z.number().int().min(1).max(200).default(15),
  tutorId: z.string().min(1).max(64).nullable().optional(),
});

router.post('/cohorts/:cohortId/groups', async (req: Request, res: Response) => {
  const parsed = classGroupSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide valid stream name, days, and time.' });
    return;
  }
  const cohortId = String(req.params.cohortId);
  const cohort = await prisma.cohort.findUnique({ where: { id: cohortId }, select: { id: true } });
  if (!cohort) {
    res.status(404).json({ error: 'Cohort not found.' });
    return;
  }
  const group = await prisma.classGroup.create({
    data: {
      cohortId,
      name: sanitizePlainText(parsed.data.name),
      scheduleDays: sanitizePlainText(parsed.data.scheduleDays),
      scheduleTime: sanitizePlainText(parsed.data.scheduleTime),
      zoomJoinUrl: parsed.data.zoomJoinUrl ? sanitizeHttpUrl(parsed.data.zoomJoinUrl) : null,
      maxStudents: parsed.data.maxStudents,
      tutorId: parsed.data.tutorId || null,
    },
    include: {
      tutor: { select: { id: true, fullName: true, email: true } },
      _count: { select: { students: true } },
    },
  });
  res.status(201).json({ group });
});

router.patch('/groups/:id', async (req: Request, res: Response) => {
  const parsed = classGroupSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid class group update payload.' });
    return;
  }
  const id = String(req.params.id);
  const updated = await prisma.classGroup.update({
    where: { id },
    data: {
      ...(parsed.data.name !== undefined ? { name: sanitizePlainText(parsed.data.name) } : {}),
      ...(parsed.data.scheduleDays !== undefined
        ? { scheduleDays: sanitizePlainText(parsed.data.scheduleDays) }
        : {}),
      ...(parsed.data.scheduleTime !== undefined
        ? { scheduleTime: sanitizePlainText(parsed.data.scheduleTime) }
        : {}),
      ...(parsed.data.zoomJoinUrl !== undefined
        ? { zoomJoinUrl: parsed.data.zoomJoinUrl ? sanitizeHttpUrl(parsed.data.zoomJoinUrl) : null }
        : {}),
      ...(parsed.data.maxStudents !== undefined ? { maxStudents: parsed.data.maxStudents } : {}),
      ...(parsed.data.tutorId !== undefined ? { tutorId: parsed.data.tutorId || null } : {}),
    },
    include: {
      tutor: { select: { id: true, fullName: true, email: true } },
      _count: { select: { students: true } },
    },
  });
  res.json({ group: updated });
});

router.delete('/groups/:id', async (req: Request, res: Response) => {
  await prisma.classGroup.delete({ where: { id: String(req.params.id) } });
  res.json({ deleted: true });
});

const cohortScholarshipSchema = z.object({
  scholarshipSeatLimit: z.number().int().min(1).max(5000).optional(),
  scholarshipFeeNgn: z.number().int().min(1000).max(500000).optional(),
  scholarshipOpen: z.boolean().optional(),
});

router.patch('/cohorts/:id/scholarship', async (req: Request, res: Response) => {
  const parsed = cohortScholarshipSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid scholarship settings.' });
    return;
  }
  const updated = await prisma.cohort.update({
    where: { id: String(req.params.id) },
    data: {
      ...(parsed.data.scholarshipSeatLimit !== undefined
        ? { scholarshipSeatLimit: parsed.data.scholarshipSeatLimit }
        : {}),
      ...(parsed.data.scholarshipFeeNgn !== undefined
        ? { scholarshipFeeNgn: parsed.data.scholarshipFeeNgn }
        : {}),
      ...(parsed.data.scholarshipOpen !== undefined
        ? { scholarshipOpen: parsed.data.scholarshipOpen }
        : {}),
    },
    select: {
      id: true,
      code: true,
      scholarshipSeatLimit: true,
      scholarshipFeeNgn: true,
      scholarshipOpen: true,
    },
  });
  res.json({ cohort: updated });
});

/**
 * List next-cohort scholarship applications + global 50-seat counter for the current intake.
 */
router.get('/scholarship-applications', async (_req: Request, res: Response) => {
  const [applications, activeCohorts, paidScholarshipUsers] = await Promise.all([
    prisma.scholarshipApplication.findMany({
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
      select: {
        id: true,
        fullName: true,
        email: true,
        phoneNumber: true,
        whatsappNumber: true,
        track: true,
        motivation: true,
        status: true,
        adminNote: true,
        assignedCohortId: true,
        approvedUserId: true,
        reviewedAt: true,
        createdAt: true,
      },
    }),
    prisma.cohort.findMany({
      where: { isActive: true },
      orderBy: [{ startDate: 'asc' }, { name: 'asc' }],
      select: {
        id: true,
        name: true,
        code: true,
        track: true,
        scholarshipSeatLimit: true,
        scholarshipFeeNgn: true,
        scholarshipOpen: true,
        startDate: true,
      },
    }),
    prisma.user.findMany({
      where: {
        isScholarshipSeat: true,
        enrollmentStatus: { in: [EnrollmentStatus.ACTIVE, EnrollmentStatus.GRADUATED] },
        cohortId: { not: null },
      },
      select: { cohortId: true },
    }),
  ]);

  const waveKeyOf = (c: { code: string; startDate: Date }) => {
    const match = c.code.match(/(C\d{2}|JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)$/i);
    return match ? match[1].toUpperCase() : c.startDate.toISOString().slice(0, 7);
  };
  const currentWave = activeCohorts.length > 0 ? waveKeyOf(activeCohorts[0]) : null;
  const currentWaveIds = new Set(
    currentWave
      ? activeCohorts.filter((c) => waveKeyOf(c) === currentWave).map((c) => c.id)
      : activeCohorts.map((c) => c.id)
  );
  const globalSeatLimit = Math.max(1, activeCohorts[0]?.scholarshipSeatLimit || 50);
  const globalPaidSeats = paidScholarshipUsers.filter(
    (u) => u.cohortId && currentWaveIds.has(u.cohortId)
  ).length;

  res.json({
    globalSeatLimit,
    globalPaidSeats,
    globalRemainingSeats: Math.max(0, globalSeatLimit - globalPaidSeats),
    applications,
    cohorts: activeCohorts,
  });
});

const reviewScholarshipAppSchema = z.object({
  decision: z.enum(['APPROVED', 'DECLINED']),
  cohortId: z.string().min(1).optional(),
  adminNote: z.string().max(1000).optional(),
});

/**
 * Approve or decline a Next Cohort Scholarship application.
 * On APPROVED: creates the student account (verified, ready for one-time scholarship checkout) and emails admission approval.
 */
router.post('/scholarship-applications/:id/review', async (req: Request, res: Response) => {
  const parsed = reviewScholarshipAppSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid review payload.' });
    return;
  }

  const app = await prisma.scholarshipApplication.findUnique({
    where: { id: String(req.params.id) },
  });
  if (!app) {
    res.status(404).json({ error: 'Scholarship application not found.' });
    return;
  }
  if (app.status !== ScholarshipApplicationStatus.PENDING) {
    res.status(409).json({ error: `This application has already been ${app.status.toLowerCase()}.` });
    return;
  }

  const cleanNote = parsed.data.adminNote ? sanitizePlainText(parsed.data.adminNote) : null;
  const trackLabel = ADMIN_TRACK_LABELS[app.track] || app.track;

  if (parsed.data.decision === 'DECLINED') {
    const updated = await prisma.scholarshipApplication.update({
      where: { id: app.id },
      data: {
        status: ScholarshipApplicationStatus.DECLINED,
        adminNote: cleanNote,
        reviewedByAdminId: req.user?.id ?? null,
        reviewedAt: new Date(),
      },
    });

    await sendNextCohortScholarshipDecisionEmail({
      to: app.email,
      fullName: app.fullName,
      approved: false,
      trackLabel,
      scholarshipFeeNgn: 30000,
      adminNote: cleanNote,
    }).catch((err) => console.error('[Scholarship Decline Email]', err));

    res.json({ application: updated });
    return;
  }

  // APPROVED: Resolve target cohort (explicitly selected by admin or latest active cohort for track)
  let targetCohort = parsed.data.cohortId
    ? await prisma.cohort.findUnique({ where: { id: parsed.data.cohortId } })
    : null;
  if (!targetCohort) {
    targetCohort = await prisma.cohort.findFirst({
      where: { track: app.track, isActive: true },
      orderBy: { startDate: 'desc' },
    });
  }

  const feeNgn = targetCohort?.scholarshipFeeNgn ?? 30000;
  let existingUser = await prisma.user.findUnique({ where: { email: app.email } });
  let approvedUserId = existingUser?.id ?? null;

  if (!existingUser) {
    const createdUser = await prisma.user.create({
      data: {
        fullName: app.fullName,
        email: app.email,
        phoneNumber: app.phoneNumber,
        whatsappNumber: app.whatsappNumber || app.phoneNumber,
        passwordHash: app.passwordHash,
        role: UserRole.STUDENT,
        track: targetCohort?.track ?? app.track,
        cohortId: targetCohort?.id ?? null,
        enrollmentStatus: EnrollmentStatus.PENDING_PAYMENT,
        isScholarshipSeat: true,
        scholarshipFeeNgn: feeNgn,
        emailVerifiedAt: new Date(),
      },
      select: { id: true },
    });
    approvedUserId = createdUser.id;
  } else {
    await prisma.user.update({
      where: { id: existingUser.id },
      data: {
        isScholarshipSeat: true,
        scholarshipFeeNgn: feeNgn,
        ...(targetCohort ? { cohortId: targetCohort.id, track: targetCohort.track } : {}),
        ...(existingUser.emailVerifiedAt ? {} : { emailVerifiedAt: new Date() }),
      },
    });
  }

  const updated = await prisma.scholarshipApplication.update({
    where: { id: app.id },
    data: {
      status: ScholarshipApplicationStatus.APPROVED,
      adminNote: cleanNote,
      assignedCohortId: targetCohort?.id ?? null,
      approvedUserId,
      reviewedByAdminId: req.user?.id ?? null,
      reviewedAt: new Date(),
    },
  });

  await sendNextCohortScholarshipDecisionEmail({
    to: app.email,
    fullName: app.fullName,
    approved: true,
    trackLabel,
    cohortName: targetCohort?.name ?? null,
    scholarshipFeeNgn: feeNgn,
    adminNote: cleanNote,
  }).catch((err) => console.error('[Scholarship Approval Email]', err));

  res.json({ application: updated, approvedUserId });
});

/**
 * Payment Gateways (Flutterwave & Monnify) Admin Configuration + Live Switch
 */
const paymentGatewayUpdateSchema = z.object({
  activeGateway: z.nativeEnum(PaymentGateway).optional(),
  flutterwavePublicKey: z.string().max(300).optional(),
  flutterwaveSecretKey: z.string().max(300).optional(),
  flutterwaveWebhookHash: z.string().max(300).optional(),
  monnifyApiKey: z.string().max(300).optional(),
  monnifySecretKey: z.string().max(300).optional(),
  monnifyContractCode: z.string().max(120).optional(),
  monnifyBaseUrl: z.string().url().max(240).optional().or(z.literal('')),
});

router.get('/payment-gateways', async (_req: Request, res: Response) => {
  const gateway = await getAdminPaymentGatewayView();
  res.json({ gateway });
});

router.put('/payment-gateways', async (req: Request, res: Response) => {
  const parsed = paymentGatewayUpdateSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    const fieldErrors = parsed.error.flatten().fieldErrors;
    const first = Object.values(fieldErrors).flat().find(Boolean) || 'Invalid payment gateway settings.';
    res.status(400).json({ error: first });
    return;
  }

  const payload = parsed.data;
  const current = await getRuntimePaymentConfig();

  const nextActive = payload.activeGateway ?? current.activeGateway;
  const nextFlwSecret = (payload.flutterwaveSecretKey || '').trim() || current.flutterwave.secretKey;
  const nextMonApi = (payload.monnifyApiKey || '').trim() || current.monnify.apiKey;
  const nextMonSecret = (payload.monnifySecretKey || '').trim() || current.monnify.secretKey;
  const nextMonContract = (payload.monnifyContractCode || '').trim() || current.monnify.contractCode;

  if (nextActive === PaymentGateway.FLUTTERWAVE && !nextFlwSecret) {
    res.status(400).json({
      error: 'Enter your Flutterwave Secret Key before switching the live gateway to Flutterwave.',
    });
    return;
  }

  if (nextActive === PaymentGateway.MONNIFY && (!nextMonApi || !nextMonSecret || !nextMonContract)) {
    res.status(400).json({
      error: 'Monnify API Key, Secret Key, and Contract Code are required before switching to Monnify.',
    });
    return;
  }

  const gateway = await updatePaymentGatewayConfig({
    activeGateway: payload.activeGateway,
    flutterwavePublicKey: payload.flutterwavePublicKey,
    flutterwaveSecretKey: payload.flutterwaveSecretKey,
    flutterwaveWebhookHash: payload.flutterwaveWebhookHash,
    monnifyApiKey: payload.monnifyApiKey,
    monnifySecretKey: payload.monnifySecretKey,
    monnifyContractCode: payload.monnifyContractCode,
    monnifyBaseUrl: payload.monnifyBaseUrl || undefined,
    adminId: req.user!.id,
  });

  if (
    payload.monnifyApiKey ||
    payload.monnifySecretKey ||
    payload.monnifyContractCode ||
    payload.monnifyBaseUrl
  ) {
    clearMonnifyTokenCache();
  }

  res.json({
    message: 'Payment gateway settings saved successfully.',
    gateway,
  });
});

export default router;
