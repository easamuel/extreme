import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { AnnouncementPriority, AssessmentKind, AssignmentType, SubmissionStatus, UserRole } from '@prisma/client';
import { prisma } from '../config/prisma';
import { requireAuth, requireRole } from '../middleware/auth';
import { sanitizeHttpUrl, sanitizePlainText } from '../utils/sanitize';
import {
  imageUploadMiddleware,
  slideUploadMiddleware,
  videoUploadMiddleware,
  VIDEO_RETENTION_HOURS,
} from '../utils/uploads';
import { brandPdfWithExtremeTemplate } from '../services/pdf-branding.service';
import { generateUniqueAssessmentSlug } from '../utils/slug';

const router = Router();

router.use(requireAuth, requireRole(UserRole.TUTOR, UserRole.ADMIN));

async function getAssignedCohortIds(userId: string, role: UserRole): Promise<string[]> {
  if (role === UserRole.ADMIN) {
    const all = await prisma.cohort.findMany({ select: { id: true } });
    return all.map((c) => c.id);
  }
  const rows = await prisma.tutorCohortAssignment.findMany({
    where: { tutorId: userId },
    select: { cohortId: true },
  });
  return rows.map((r) => r.cohortId);
}

/**
 * Tutor Dashboard Overview: assigned cohorts, students, engagement, modules, grading queue, assessments, announcements
 */
router.get('/overview', async (req: Request, res: Response) => {
  const cohortIds = await getAssignedCohortIds(req.user!.id, req.user!.role);

  if (cohortIds.length === 0) {
    res.json({
      cohorts: [],
      students: [],
      engagement: { total: 0, active7d: 0, inactive8to30d: 0, dormant30dPlus: 0 },
      modules: [],
      submissions: [],
      assessments: [],
      announcements: [],
    });
    return;
  }

  const [cohorts, students, modules, submissions, assessments, announcements] = await Promise.all([
    prisma.cohort.findMany({
      where: { id: { in: cohortIds } },
      orderBy: { startDate: 'desc' },
      include: {
        _count: { select: { students: true, modules: true, assessments: true } },
      },
    }),
    prisma.user.findMany({
      where: {
        role: UserRole.STUDENT,
        OR: [{ cohortId: { in: cohortIds } }, { assignedAdvisorId: req.user!.id }],
      },
      orderBy: { createdAt: 'desc' },
      take: 250,
      select: {
        id: true,
        fullName: true,
        email: true,
        track: true,
        enrollmentStatus: true,
        cohortId: true,
        courseStartDate: true,
        assignedAdvisorId: true,
        assignedAdvisor: { select: { id: true, fullName: true, email: true } },
        lastLoginAt: true,
        createdAt: true,
        cohort: { select: { name: true, code: true } },
      },
    }),
    prisma.module.findMany({
      where: { cohortId: { in: cohortIds } },
      orderBy: [{ cohortId: 'asc' }, { weekNumber: 'asc' }],
      include: {
        cohort: { select: { id: true, name: true, code: true } },
        topics: {
          orderBy: { orderIndex: 'asc' },
          include: {
            assessments: {
              select: { id: true, title: true, kind: true, durationMinutes: true, passingScorePercent: true },
            },
          },
        },
        assignments: {
          orderBy: { deadline: 'asc' },
          select: { id: true, type: true, title: true, deadline: true, maxScore: true, isRequired: true },
        },
        _count: { select: { assignments: true } },
      },
    }),
    prisma.submission.findMany({
      where: { assignment: { module: { cohortId: { in: cohortIds } } } },
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        user: { select: { id: true, fullName: true, email: true } },
        assignment: {
          select: {
            id: true,
            title: true,
            maxScore: true,
            deadline: true,
            module: {
              select: {
                weekNumber: true,
                title: true,
                cohort: { select: { id: true, name: true, code: true } },
              },
            },
          },
        },
      },
    }),
    prisma.assessment.findMany({
      where: { cohortId: { in: cohortIds } },
      orderBy: { createdAt: 'desc' },
      include: {
        cohort: { select: { name: true, code: true } },
        _count: { select: { questions: true, attempts: true } },
      },
    }),
    prisma.announcement.findMany({
      where: { cohortId: { in: cohortIds } },
      orderBy: { createdAt: 'desc' },
      take: 30,
      include: {
        cohort: { select: { name: true, code: true } },
        author: { select: { fullName: true } },
      },
    }),
  ]);

  const now = Date.now();
  const day7 = now - 7 * 24 * 60 * 60 * 1000;
  const day30 = now - 30 * 24 * 60 * 60 * 1000;

  let active7d = 0;
  let inactive8to30d = 0;
  let dormant30dPlus = 0;

  for (const s of students) {
    const ts = s.lastLoginAt ? new Date(s.lastLoginAt).getTime() : 0;
    if (ts >= day7) active7d += 1;
    else if (ts >= day30) inactive8to30d += 1;
    else dormant30dPlus += 1;
  }

  res.json({
    cohorts,
    students,
    engagement: {
      total: students.length,
      active7d,
      inactive8to30d,
      dormant30dPlus,
    },
    modules,
    submissions,
    assessments,
    announcements,
  });
});

const moduleUpsertSchema = z.object({
  cohortId: z.string().min(1),
  weekNumber: z.number().int().min(1).max(52),
  title: z.string().min(2).max(200),
  summary: z.string().min(5).max(3000),
  zoomJoinUrl: z.string().max(1024).optional().or(z.literal('')),
  scheduledAt: z.string().optional().or(z.literal('')),
  replayVideoUrl: z.string().max(1024).optional().or(z.literal('')),
  slideResourceUrl: z.string().max(1024).optional().or(z.literal('')),
  isPublished: z.boolean().default(true),
});

router.post('/modules', async (req: Request, res: Response) => {
  const parsed = moduleUpsertSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid module payload.' });
    return;
  }

  const cohortIds = await getAssignedCohortIds(req.user!.id, req.user!.role);
  if (!cohortIds.includes(parsed.data.cohortId)) {
    res.status(403).json({ error: 'Forbidden: cohort not assigned to your tutor account.' });
    return;
  }

  const cleanReplay = parsed.data.replayVideoUrl
    ? sanitizeHttpUrl(parsed.data.replayVideoUrl)
    : null;
  const isLocalVideo = Boolean(cleanReplay && cleanReplay.startsWith('/api/uploads/videos/'));
  const now = new Date();
  const expiryFields = isLocalVideo
    ? {
        replayUploadedAt: now,
        replayExpiresAt: new Date(now.getTime() + VIDEO_RETENTION_HOURS * 60 * 60 * 1000),
      }
    : { replayUploadedAt: null, replayExpiresAt: null };

  const mod = await prisma.module.upsert({
    where: {
      cohortId_weekNumber: {
        cohortId: parsed.data.cohortId,
        weekNumber: parsed.data.weekNumber,
      },
    },
    update: {
      title: sanitizePlainText(parsed.data.title),
      summary: sanitizePlainText(parsed.data.summary),
      zoomJoinUrl: parsed.data.zoomJoinUrl ? sanitizeHttpUrl(parsed.data.zoomJoinUrl) : null,
      scheduledAt: parsed.data.scheduledAt ? new Date(parsed.data.scheduledAt) : null,
      replayVideoUrl: cleanReplay,
      ...expiryFields,
      slideResourceUrl: parsed.data.slideResourceUrl
        ? sanitizeHttpUrl(parsed.data.slideResourceUrl)
        : null,
      isPublished: parsed.data.isPublished,
    },
    create: {
      cohortId: parsed.data.cohortId,
      weekNumber: parsed.data.weekNumber,
      title: sanitizePlainText(parsed.data.title),
      summary: sanitizePlainText(parsed.data.summary),
      zoomJoinUrl: parsed.data.zoomJoinUrl ? sanitizeHttpUrl(parsed.data.zoomJoinUrl) : null,
      scheduledAt: parsed.data.scheduledAt ? new Date(parsed.data.scheduledAt) : null,
      replayVideoUrl: cleanReplay,
      ...expiryFields,
      slideResourceUrl: parsed.data.slideResourceUrl
        ? sanitizeHttpUrl(parsed.data.slideResourceUrl)
        : null,
      isPublished: parsed.data.isPublished,
    },
  });

  res.status(201).json({ module: mod });
});

const reviewSubmissionSchema = z.object({
  status: z.enum([SubmissionStatus.APPROVED, SubmissionStatus.REVISION_REQUIRED]),
  score: z.number().int().min(0).max(1000).optional(),
  adminFeedback: z.string().max(2500).optional().or(z.literal('')),
});

router.patch('/submissions/:id/review', async (req: Request, res: Response) => {
  const parsed = reviewSubmissionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid review payload.' });
    return;
  }

  const submissionId = String(req.params.id);
  const sub = await prisma.submission.findUnique({
    where: { id: submissionId },
    include: { assignment: { include: { module: { select: { cohortId: true } } } } },
  });

  if (!sub) {
    res.status(404).json({ error: 'Submission not found.' });
    return;
  }

  const cohortIds = await getAssignedCohortIds(req.user!.id, req.user!.role);
  if (!cohortIds.includes(sub.assignment.module.cohortId)) {
    res.status(403).json({ error: 'Forbidden: submission belongs to an unassigned cohort.' });
    return;
  }

  const updated = await prisma.submission.update({
    where: { id: submissionId },
    data: {
      status: parsed.data.status,
      score: parsed.data.score ?? sub.score,
      adminFeedback: sanitizePlainText(parsed.data.adminFeedback || ''),
      reviewedAt: new Date(),
    },
  });

  res.json({ submission: updated });
});

const announcementSchema = z.object({
  cohortId: z.string().min(1),
  title: z.string().min(3).max(200),
  body: z.string().min(5).max(3000),
  priority: z.enum([AnnouncementPriority.NORMAL, AnnouncementPriority.URGENT]).default('NORMAL'),
});

router.post('/announcements', async (req: Request, res: Response) => {
  const parsed = announcementSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid announcement payload.' });
    return;
  }

  const cohortIds = await getAssignedCohortIds(req.user!.id, req.user!.role);
  if (!cohortIds.includes(parsed.data.cohortId)) {
    res.status(403).json({ error: 'Forbidden: cohort not assigned to your tutor account.' });
    return;
  }

  const ann = await prisma.announcement.create({
    data: {
      cohortId: parsed.data.cohortId,
      title: sanitizePlainText(parsed.data.title),
      body: sanitizePlainText(parsed.data.body),
      priority: parsed.data.priority,
      createdBy: req.user!.id,
    },
  });

  res.status(201).json({ announcement: ann });
});

const tutorAssignmentSchema = z.object({
  moduleId: z.string().min(1),
  type: z.nativeEnum(AssignmentType).default(AssignmentType.ASSIGNMENT),
  title: z.string().min(2).max(200),
  instructions: z.string().min(5).max(8000),
  deadline: z.string().min(4),
  maxScore: z.number().int().min(1).max(1000).default(100),
  isRequired: z.boolean().default(true),
});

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

const tutorTopicSchema = z.object({
  orderIndex: z.number().int().min(1).max(100).optional(),
  title: z.string().min(2).max(200),
  content: z.string().max(15000).optional().or(z.literal('')),
  slideResourceUrl: z.string().max(1024).optional().or(z.literal('')),
  slideImages: z
    .array(
      z.object({
        url: z.string().min(1).max(1024),
        caption: z.string().max(300).optional().or(z.literal('')),
      })
    )
    .max(20)
    .optional(),
  videoUrl: z.string().max(1024).optional().or(z.literal('')),
  totalSections: z.number().int().min(1).max(50).optional(),
  completedSections: z.number().int().min(0).max(50).optional(),
  isPublished: z.boolean().default(true),
});

function sanitizeTutorImages(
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

router.post('/modules/:moduleId/topics', async (req: Request, res: Response) => {
  const parsed = tutorTopicSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid topic payload.' });
    return;
  }

  const moduleId = String(req.params.moduleId);
  const mod = await prisma.module.findUnique({
    where: { id: moduleId },
    select: { id: true, cohortId: true },
  });
  if (!mod) {
    res.status(404).json({ error: 'Module not found.' });
    return;
  }

  const cohortIds = await getAssignedCohortIds(req.user!.id, req.user!.role);
  if (!cohortIds.includes(mod.cohortId)) {
    res.status(403).json({ error: 'Forbidden: module belongs to an unassigned cohort.' });
    return;
  }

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
      slideImagesJson: sanitizeTutorImages(parsed.data.slideImages),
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

router.patch('/topics/:topicId', async (req: Request, res: Response) => {
  const parsed = tutorTopicSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid topic update payload.' });
    return;
  }

  const topicId = String(req.params.topicId);
  const existing = await prisma.moduleTopic.findUnique({
    where: { id: topicId },
    include: { module: { select: { cohortId: true } } },
  });
  if (!existing) {
    res.status(404).json({ error: 'Topic not found.' });
    return;
  }

  const cohortIds = await getAssignedCohortIds(req.user!.id, req.user!.role);
  if (!cohortIds.includes(existing.module.cohortId)) {
    res.status(403).json({ error: 'Forbidden: topic belongs to an unassigned cohort.' });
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
      ...(parsed.data.totalSections !== undefined || parsed.data.completedSections !== undefined
        ? {
            totalSections: nextTotalSec,
            completedSections: nextDoneSec,
            isCompleted: nextDoneSec >= nextTotalSec,
          }
        : {}),
      ...(parsed.data.slideImages !== undefined
        ? { slideImagesJson: sanitizeTutorImages(parsed.data.slideImages) }
        : {}),
      ...(parsed.data.videoUrl !== undefined ? { videoUrl: cleanVideo } : {}),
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
  const topicId = String(req.params.topicId);
  const existing = await prisma.moduleTopic.findUnique({
    where: { id: topicId },
    include: { module: { select: { cohortId: true } } },
  });
  if (!existing) {
    res.status(404).json({ error: 'Topic not found.' });
    return;
  }
  const cohortIds = await getAssignedCohortIds(req.user!.id, req.user!.role);
  if (!cohortIds.includes(existing.module.cohortId)) {
    res.status(403).json({ error: 'Forbidden: topic belongs to an unassigned cohort.' });
    return;
  }
  await prisma.moduleTopic.delete({ where: { id: topicId } });
  res.json({ deleted: true });
});

router.patch('/cohorts/:id/outline', async (req: Request, res: Response) => {
  const cohortId = String(req.params.id);
  const cohortIds = await getAssignedCohortIds(req.user!.id, req.user!.role);
  if (!cohortIds.includes(cohortId)) {
    res.status(403).json({ error: 'Forbidden: cohort not assigned to your tutor account.' });
    return;
  }
  const rawUrl = typeof req.body?.courseOutlineUrl === 'string' ? req.body.courseOutlineUrl : '';
  const cleanUrl = rawUrl.trim() ? sanitizeHttpUrl(rawUrl) : null;
  if (rawUrl.trim() && !cleanUrl) {
    res.status(400).json({ error: 'Invalid course outline URL.' });
    return;
  }
  const updated = await prisma.cohort.update({
    where: { id: cohortId },
    data: { courseOutlineUrl: cleanUrl },
    select: { id: true, name: true, code: true, courseOutlineUrl: true },
  });
  res.json({ cohort: updated });
});

router.post('/assignments', async (req: Request, res: Response) => {
  const parsed = tutorAssignmentSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid assignment payload.' });
    return;
  }

  const mod = await prisma.module.findUnique({
    where: { id: parsed.data.moduleId },
    select: { cohortId: true },
  });
  if (!mod) {
    res.status(404).json({ error: 'Module not found.' });
    return;
  }

  const cohortIds = await getAssignedCohortIds(req.user!.id, req.user!.role);
  if (!cohortIds.includes(mod.cohortId)) {
    res.status(403).json({ error: 'Forbidden: module belongs to an unassigned cohort.' });
    return;
  }

  const assignment = await prisma.assignment.create({
    data: {
      moduleId: parsed.data.moduleId,
      type: parsed.data.type,
      title: sanitizePlainText(parsed.data.title),
      instructions: sanitizePlainText(parsed.data.instructions),
      deadline: new Date(parsed.data.deadline),
      maxScore: parsed.data.maxScore,
      isRequired: parsed.data.isRequired,
    },
  });

  res.status(201).json({ assignment });
});

router.delete('/assignments/:id', async (req: Request, res: Response) => {
  const asg = await prisma.assignment.findUnique({
    where: { id: String(req.params.id) },
    include: { module: { select: { cohortId: true } } },
  });
  if (!asg) {
    res.status(404).json({ error: 'Assignment not found.' });
    return;
  }
  const cohortIds = await getAssignedCohortIds(req.user!.id, req.user!.role);
  if (!cohortIds.includes(asg.module.cohortId)) {
    res.status(403).json({ error: 'Forbidden: assignment belongs to an unassigned cohort.' });
    return;
  }
  await prisma.assignment.delete({ where: { id: asg.id } });
  res.json({ deleted: true });
});

const tutorAssessmentSchema = z.object({
  cohortId: z.string().min(1),
  moduleId: z.string().optional().or(z.literal('')),
  topicId: z.string().optional().or(z.literal('')),
  kind: z.nativeEnum(AssessmentKind).default(AssessmentKind.QUIZ),
  title: z.string().min(2).max(200),
  description: z.string().min(3).max(3000),
  durationMinutes: z.number().int().min(2).max(240).default(15),
  passingScorePercent: z.number().int().min(1).max(100).default(70),
  maxTabViolations: z.number().int().min(1).max(10).default(2),
});

router.post('/assessments', async (req: Request, res: Response) => {
  const parsed = tutorAssessmentSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid quiz payload.' });
    return;
  }

  const cohortIds = await getAssignedCohortIds(req.user!.id, req.user!.role);
  if (!cohortIds.includes(parsed.data.cohortId)) {
    res.status(403).json({ error: 'Forbidden: cohort not assigned to your tutor account.' });
    return;
  }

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
      description: sanitizePlainText(parsed.data.description),
      durationMinutes: parsed.data.durationMinutes,
      passingScorePercent: parsed.data.passingScorePercent,
      startWindow: new Date(),
      endWindow: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      maxTabViolations: parsed.data.maxTabViolations,
      isPublished: true,
    },
  });

  res.status(201).json({ assessment });
});

const tutorQuestionSchema = z.object({
  questionText: z.string().min(2).max(4000),
  codeSnippet: z.string().max(4000).optional().or(z.literal('')),
  options: z.array(z.string().min(1).max(1000)).min(2).max(6),
  correctOptionIndex: z.number().int().min(0).max(5),
  points: z.number().int().min(1).max(100).default(5),
});

router.post('/assessments/:id/questions', async (req: Request, res: Response) => {
  const parsed = tutorQuestionSchema.safeParse(req.body);
  if (!parsed.success || parsed.data.correctOptionIndex >= parsed.data.options.length) {
    res.status(400).json({ error: 'Invalid question payload.' });
    return;
  }

  const assessment = await prisma.assessment.findUnique({
    where: { id: String(req.params.id) },
    select: { id: true, cohortId: true },
  });
  if (!assessment) {
    res.status(404).json({ error: 'Quiz not found.' });
    return;
  }

  const cohortIds = await getAssignedCohortIds(req.user!.id, req.user!.role);
  if (!cohortIds.includes(assessment.cohortId)) {
    res.status(403).json({ error: 'Forbidden: quiz belongs to an unassigned cohort.' });
    return;
  }

  const question = await prisma.question.create({
    data: {
      assessmentId: assessment.id,
      questionText: sanitizePlainText(parsed.data.questionText),
      codeSnippet: parsed.data.codeSnippet ? parsed.data.codeSnippet.trim() : null,
      optionsJson: parsed.data.options.map((o) => sanitizePlainText(o)),
      correctOptionIndex: parsed.data.correctOptionIndex,
      points: parsed.data.points,
    },
  });

  res.status(201).json({ question });
});

router.get('/assessments/:id/questions', async (req: Request, res: Response) => {
  const assessment = await prisma.assessment.findUnique({
    where: { id: String(req.params.id) },
    select: { id: true, cohortId: true },
  });
  if (!assessment) {
    res.status(404).json({ error: 'Quiz not found.' });
    return;
  }
  const cohortIds = await getAssignedCohortIds(req.user!.id, req.user!.role);
  if (!cohortIds.includes(assessment.cohortId)) {
    res.status(403).json({ error: 'Forbidden: quiz belongs to an unassigned cohort.' });
    return;
  }
  const questions = await prisma.question.findMany({
    where: { assessmentId: assessment.id },
    orderBy: [{ orderIndex: 'asc' }, { createdAt: 'asc' }],
  });
  res.json({ questions });
});

router.delete('/questions/:id', async (req: Request, res: Response) => {
  const q = await prisma.question.findUnique({
    where: { id: String(req.params.id) },
    include: { assessment: { select: { cohortId: true } } },
  });
  if (!q) {
    res.status(404).json({ error: 'Question not found.' });
    return;
  }
  const cohortIds = await getAssignedCohortIds(req.user!.id, req.user!.role);
  if (!cohortIds.includes(q.assessment.cohortId)) {
    res.status(403).json({ error: 'Forbidden: question belongs to an unassigned cohort.' });
    return;
  }
  await prisma.question.delete({ where: { id: q.id } });
  res.json({ deleted: true });
});

const tutorBulkQuestionsSchema = z.object({
  questions: z.array(tutorQuestionSchema).min(1).max(200),
});

router.post('/assessments/:id/questions/bulk', async (req: Request, res: Response) => {
  const parsed = tutorBulkQuestionsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid bulk question rows.' });
    return;
  }
  const assessment = await prisma.assessment.findUnique({
    where: { id: String(req.params.id) },
    select: { id: true, cohortId: true },
  });
  if (!assessment) {
    res.status(404).json({ error: 'Quiz not found.' });
    return;
  }
  const cohortIds = await getAssignedCohortIds(req.user!.id, req.user!.role);
  if (!cohortIds.includes(assessment.cohortId)) {
    res.status(403).json({ error: 'Forbidden: quiz belongs to an unassigned cohort.' });
    return;
  }
  const existingCount = await prisma.question.count({ where: { assessmentId: assessment.id } });
  const created = await prisma.$transaction(
    parsed.data.questions.map((q, idx) =>
      prisma.question.create({
        data: {
          assessmentId: assessment.id,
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

/**
 * Tutor Cohort-Wide & Individual Advisee Progression Controls (Lock/Unlock & Complete)
 */
const tutorStatusToggleSchema = z.object({
  isLocked: z.boolean().optional(),
  isCompleted: z.boolean().optional(),
  totalSections: z.number().int().min(1).max(50).optional(),
  completedSections: z.number().int().min(0).max(50).optional(),
});

router.patch('/modules/:id/status', async (req: Request, res: Response) => {
  const parsed = tutorStatusToggleSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid status update payload.' });
    return;
  }
  const moduleId = String(req.params.id);
  const mod = await prisma.module.findUnique({
    where: { id: moduleId },
    select: {
      id: true,
      cohortId: true,
      topics: { select: { id: true, totalSections: true } },
    },
  });
  if (!mod) {
    res.status(404).json({ error: 'Week module not found.' });
    return;
  }
  const cohortIds = await getAssignedCohortIds(req.user!.id, req.user!.role);
  if (!cohortIds.includes(mod.cohortId)) {
    res.status(403).json({ error: 'Forbidden: module belongs to an unassigned cohort.' });
    return;
  }
  const updated = await prisma.module.update({
    where: { id: moduleId },
    data: {
      ...(parsed.data.isLocked !== undefined ? { isLocked: parsed.data.isLocked } : {}),
      ...(parsed.data.isCompleted !== undefined ? { isCompleted: parsed.data.isCompleted } : {}),
    },
  });
  if (parsed.data.isCompleted === true && mod.topics.length > 0) {
    await prisma.$transaction(
      mod.topics.map((t) =>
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
  const parsed = tutorStatusToggleSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid status update payload.' });
    return;
  }
  const topicId = String(req.params.id);
  const topic = await prisma.moduleTopic.findUnique({
    where: { id: topicId },
    include: { module: { select: { id: true, cohortId: true } } },
  });
  if (!topic) {
    res.status(404).json({ error: 'Topic not found.' });
    return;
  }
  const cohortIds = await getAssignedCohortIds(req.user!.id, req.user!.role);
  if (!cohortIds.includes(topic.module.cohortId)) {
    res.status(403).json({ error: 'Forbidden: topic belongs to an unassigned cohort.' });
    return;
  }

  const nextTotal =
    parsed.data.totalSections !== undefined
      ? Math.max(1, parsed.data.totalSections)
      : Math.max(1, topic.totalSections ?? 1);
  let nextDone = Math.max(0, Math.min(nextTotal, topic.completedSections ?? 0));
  let nextCompleted = topic.isCompleted;

  if (parsed.data.completedSections !== undefined) {
    nextDone = Math.max(0, Math.min(nextTotal, parsed.data.completedSections));
    nextCompleted = nextDone >= nextTotal;
  } else if (parsed.data.isCompleted !== undefined) {
    nextCompleted = parsed.data.isCompleted;
    nextDone = nextCompleted ? nextTotal : 0;
  } else if (parsed.data.totalSections !== undefined) {
    nextDone = Math.max(0, Math.min(nextTotal, topic.completedSections ?? 0));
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
    where: { moduleId: topic.moduleId, isPublished: true },
    select: { isCompleted: true },
  });
  const allDone = siblings.length > 0 && siblings.every((s) => s.isCompleted);
  await prisma.module.update({
    where: { id: topic.moduleId },
    data: { isCompleted: allDone },
  });

  res.json({ topic: updated });
});

router.get('/students/:id/progression', async (req: Request, res: Response) => {
  const studentId = String(req.params.id);
  const cohortIds = await getAssignedCohortIds(req.user!.id, req.user!.role);
  const student = await prisma.user.findUnique({
    where: { id: studentId },
    select: {
      id: true,
      fullName: true,
      email: true,
      role: true,
      cohortId: true,
      assignedAdvisorId: true,
      cohort: { select: { id: true, name: true, code: true, plannedWeeks: true } },
    },
  });
  if (!student || student.role !== UserRole.STUDENT) {
    res.status(404).json({ error: 'Student not found.' });
    return;
  }
  const canManage =
    req.user!.role === UserRole.ADMIN ||
    student.assignedAdvisorId === req.user!.id ||
    (student.cohortId !== null && cohortIds.includes(student.cohortId));
  if (!canManage) {
    res.status(403).json({ error: 'Forbidden: student is not in your assigned cohorts or advisees.' });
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

const tutorStudentControlSchema = z.object({
  targetType: z.enum(['MODULE', 'TOPIC']),
  targetId: z.string().min(1),
  isLocked: z.boolean().nullable().optional(),
  isCompleted: z.boolean().nullable().optional(),
  completedSections: z.number().int().min(0).max(50).nullable().optional(),
});

router.put('/students/:id/progression', async (req: Request, res: Response) => {
  const parsed = tutorStudentControlSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid student progression payload.' });
    return;
  }
  const studentId = String(req.params.id);
  const cohortIds = await getAssignedCohortIds(req.user!.id, req.user!.role);
  const student = await prisma.user.findUnique({
    where: { id: studentId },
    select: { id: true, role: true, cohortId: true, assignedAdvisorId: true },
  });
  if (!student || student.role !== UserRole.STUDENT) {
    res.status(404).json({ error: 'Student not found.' });
    return;
  }
  const canManage =
    req.user!.role === UserRole.ADMIN ||
    student.assignedAdvisorId === req.user!.id ||
    (student.cohortId !== null && cohortIds.includes(student.cohortId));
  if (!canManage) {
    res.status(403).json({ error: 'Forbidden: student is not in your assigned cohorts or advisees.' });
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

export default router;
