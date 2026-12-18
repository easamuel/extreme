import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { AnnouncementPriority, SubmissionStatus, UserRole } from '@prisma/client';
import { prisma } from '../config/prisma';
import { requireAuth, requireRole } from '../middleware/auth';
import { sanitizeHttpUrl, sanitizePlainText } from '../utils/sanitize';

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
      where: { role: UserRole.STUDENT, cohortId: { in: cohortIds } },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        fullName: true,
        email: true,
        track: true,
        enrollmentStatus: true,
        cohortId: true,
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
      replayVideoUrl: parsed.data.replayVideoUrl ? sanitizeHttpUrl(parsed.data.replayVideoUrl) : null,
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
      replayVideoUrl: parsed.data.replayVideoUrl ? sanitizeHttpUrl(parsed.data.replayVideoUrl) : null,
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

export default router;
