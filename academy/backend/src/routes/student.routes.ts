import { Router, Request, Response } from 'express';
import { z } from 'zod';
import QRCode from 'qrcode';
import { SubmissionStatus, Track, TrackChangeStatus, UserRole } from '@prisma/client';
import { prisma } from '../config/prisma';
import { env } from '../config/env';
import { requireActiveEnrollment, requireAuth } from '../middleware/auth';
import { sanitizeHttpUrl, sanitizePlainText } from '../utils/sanitize';
import { imageUploadMiddleware } from '../utils/uploads';
import { getStudentBillingSummary } from './payments.routes';
import {
  sendTrackChangeAdminAlertEmail,
  sendTrackChangeStudentAckEmail,
} from '../services/email.service';

const TRACK_LABELS_MAP: Record<Track, string> = {
  AI_SOFTWARE_DEVELOPMENT: 'AI Software Development',
  AI_AUTOMATION: 'AI Automation',
  PRODUCT_MANAGEMENT: 'Product Management',
  NO_CODE_WEB_DEVELOPMENT: 'No-Code Web Development',
  FRONTEND_WEB_DEVELOPMENT: 'Frontend Development',
  BACKEND_WEB_DEVELOPMENT: 'Backend Development',
};

export async function hasStudentStartedCoursework(userId: string): Promise<boolean> {
  const [topics, modules, submissions, attempts] = await Promise.all([
    prisma.topicCompletion.count({ where: { userId } }),
    prisma.moduleCompletion.count({ where: { userId } }),
    prisma.submission.count({ where: { userId } }),
    prisma.examAttempt.count({ where: { userId } }),
  ]);
  return topics + modules + submissions + attempts > 0;
}

const router = Router();

const submissionSchema = z.object({
  repoUrl: z.string().max(1024).optional().or(z.literal('')),
  liveUrl: z.string().max(1024).optional().or(z.literal('')),
  documentUrl: z.string().max(1024).optional().or(z.literal('')),
  screenshotUrl: z.string().max(1024).optional().or(z.literal('')),
  studentNotes: z.string().max(4000).optional().or(z.literal('')),
});

/**
 * Public Certificate Verification Endpoint — /api/verify/:serialNumber
 */
router.get('/verify/:serialNumber', async (req: Request, res: Response) => {
  const serialNumber = String(req.params.serialNumber).trim().toUpperCase();
  const cert = await prisma.certificate.findUnique({
    where: { serialNumber },
    select: {
      serialNumber: true,
      capstoneTitle: true,
      capstoneLiveUrl: true,
      issuedAt: true,
      isRevoked: true,
      revokedAt: true,
      user: {
        select: { fullName: true, track: true },
      },
      cohort: {
        select: { name: true, code: true, startDate: true, endDate: true, track: true },
      },
    },
  });

  if (!cert) {
    res.status(404).json({ valid: false, error: 'Certificate serial number not found.' });
    return;
  }

  res.json({
    valid: !cert.isRevoked,
    certificate: {
      serialNumber: cert.serialNumber,
      recipientName: cert.user.fullName,
      track: cert.user.track,
      cohortName: cert.cohort.name,
      cohortCode: cert.cohort.code,
      cohortStartDate: cert.cohort.startDate,
      cohortEndDate: cert.cohort.endDate,
      capstoneTitle: cert.capstoneTitle,
      capstoneLiveUrl: cert.capstoneLiveUrl,
      issuedAt: cert.issuedAt,
      isRevoked: cert.isRevoked,
      revokedAt: cert.revokedAt,
      issuer: 'ExtremeSolutions (Systems & Software)',
    },
  });
});

/**
 * Unified Outline-Connected Progress Calculator.
 * Reads the cohort's full Course Outline (`plannedWeeks`, e.g. 12 weeks),
 * every published Week, every Topic inside each Week, every Topic Quiz & Test,
 * and every Assignment so student progress is 100% honest and synchronized everywhere.
 */
async function computeStudentOutlineProgress(userId: string, cohortId: string) {
  const [cohortRow, modules, assessments, submissions, attempts, modCompletions, topCompletions] =
    await Promise.all([
      prisma.cohort.findUnique({
        where: { id: cohortId },
        select: { plannedWeeks: true },
      }),
      prisma.module.findMany({
        where: { cohortId, isPublished: true },
        orderBy: { weekNumber: 'asc' },
        select: {
          id: true,
          weekNumber: true,
          topics: { where: { isPublished: true }, select: { id: true } },
          assignments: { select: { id: true, isRequired: true } },
        },
      }),
      prisma.assessment.findMany({
        where: { cohortId, isPublished: true },
        select: { id: true, moduleId: true, topicId: true, kind: true },
      }),
      prisma.submission.findMany({
        where: { userId, status: SubmissionStatus.APPROVED },
        select: { assignmentId: true },
      }),
      prisma.examAttempt.findMany({
        where: { userId },
        select: { assessmentId: true, passed: true, scorePercent: true },
      }),
      prisma.moduleCompletion.findMany({
        where: { userId, module: { cohortId, isPublished: true } },
        select: { moduleId: true },
      }),
      prisma.topicCompletion.findMany({
        where: { userId, topic: { module: { cohortId, isPublished: true } } },
        select: { topicId: true },
      }),
    ]);

  const plannedWeeks = Math.max(1, cohortRow?.plannedWeeks ?? 12);
  const totalOutlineWeeks = Math.max(plannedWeeks, modules.length);

  const completedModuleSet = new Set(modCompletions.map((c) => c.moduleId));
  const completedTopicSet = new Set(topCompletions.map((c) => c.topicId));
  const approvedAssignmentSet = new Set(submissions.map((s) => s.assignmentId));
  const passedAssessmentSet = new Set(
    attempts.filter((a) => a.passed).map((a) => a.assessmentId)
  );

  const allTopics = modules.flatMap((m) => m.topics);
  const allAssignments = modules.flatMap((m) => m.assignments);
  const requiredAssignments = allAssignments.filter((a) => a.isRequired);

  const completedTopicsCount = allTopics.filter((t) => completedTopicSet.has(t.id)).length;
  const approvedAssignmentsCount = allAssignments.filter((a) =>
    approvedAssignmentSet.has(a.id)
  ).length;
  const requiredApprovedCount = requiredAssignments.filter((a) =>
    approvedAssignmentSet.has(a.id)
  ).length;
  const passedAssessmentsCount = assessments.filter((a) => passedAssessmentSet.has(a.id)).length;

  // Calculate week-by-week completion ratio across the full course outline (e.g. 12 weeks)
  let sumWeekRatios = 0;
  let completedWeeksCount = 0;

  for (const mod of modules) {
    const topicIdsInWeek = new Set(mod.topics.map((t) => t.id));
    const weekAssessments = assessments.filter(
      (a) => a.moduleId === mod.id || (a.topicId && topicIdsInWeek.has(a.topicId))
    );

    let weekTotalUnits = 0;
    let weekDoneUnits = 0;

    if (mod.topics.length > 0) {
      weekTotalUnits += mod.topics.length;
      weekDoneUnits += mod.topics.filter((t) => completedTopicSet.has(t.id)).length;
    } else {
      weekTotalUnits += 1;
      weekDoneUnits += completedModuleSet.has(mod.id) ? 1 : 0;
    }

    if (weekAssessments.length > 0) {
      weekTotalUnits += weekAssessments.length;
      weekDoneUnits += weekAssessments.filter((a) => passedAssessmentSet.has(a.id)).length;
    }

    if (mod.assignments.length > 0) {
      weekTotalUnits += mod.assignments.length;
      weekDoneUnits += mod.assignments.filter((a) => approvedAssignmentSet.has(a.id)).length;
    }

    const ratio = weekTotalUnits > 0 ? weekDoneUnits / weekTotalUnits : 0;
    sumWeekRatios += ratio;
    if (weekTotalUnits > 0 && weekDoneUnits === weekTotalUnits) {
      completedWeeksCount += 1;
    }
  }

  // Overall progress relative to the full course outline (e.g. 12 weeks)
  const overallProgressPercent = Math.min(
    100,
    Math.round((sumWeekRatios / totalOutlineWeeks) * 100)
  );

  // Published syllabus progress (topics + topic/week quizzes & tests)
  const publishedTotalItems =
    (allTopics.length > 0 ? allTopics.length : modules.length) + assessments.length;
  const publishedDoneItems =
    (allTopics.length > 0 ? completedTopicsCount : completedModuleSet.size) +
    passedAssessmentsCount;
  const publishedProgressPercent =
    publishedTotalItems > 0 ? Math.round((publishedDoneItems / publishedTotalItems) * 100) : 0;

  const scoredAttempts = attempts.filter((a) => a.scorePercent !== null);
  const averageAssessmentScore =
    scoredAttempts.length > 0
      ? Math.round(
          scoredAttempts.reduce((acc, a) => acc + (a.scorePercent ?? 0), 0) / scoredAttempts.length
        )
      : null;

  return {
    plannedWeeks: totalOutlineWeeks,
    overallProgressPercent,
    publishedProgressPercent,
    modulesTotal: totalOutlineWeeks,
    modulesPublished: modules.length,
    modulesCompleted: completedWeeksCount,
    topicsTotal: allTopics.length,
    topicsCompleted: completedTopicsCount,
    assessmentsTotal: assessments.length,
    passedAssessmentsCount,
    assignmentsTotal: allAssignments.length,
    assignmentsApproved: approvedAssignmentsCount,
    requiredApprovedCount,
    requiredTotalCount: requiredAssignments.length,
    averageAssessmentScore,
    completedModuleIds: Array.from(completedModuleSet),
    completedTopicIds: Array.from(completedTopicSet),
  };
}

/**
 * Student Portal Overview: Progress, Next Live Class, Replay Vault, Notice Board, Graduation Checklist.
 */
router.get('/student/overview', requireAuth, requireActiveEnrollment, async (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  const userId = req.user!.id;
  const cohortId = req.user!.cohortId;

  if (!cohortId) {
    res.status(404).json({ error: 'No cohort assigned to your profile.' });
    return;
  }

  const [studentProfile, cohort, modules, announcements, attempts, certificate, billing, outlineProgress] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: {
        courseStartDate: true,
        assignedAdvisor: {
          select: { id: true, fullName: true, email: true, role: true },
        },
      },
    }),
    prisma.cohort.findUnique({
      where: { id: cohortId },
      select: {
        id: true,
        name: true,
        code: true,
        track: true,
        plannedWeeks: true,
        startDate: true,
        endDate: true,
        courseOutlineUrl: true,
        slackOrDiscordUrl: true,
      },
    }),
    prisma.module.findMany({
      where: { cohortId, isPublished: true },
      orderBy: { weekNumber: 'asc' },
      include: {
        topics: {
          where: { isPublished: true },
          orderBy: { orderIndex: 'asc' },
        },
        assignments: {
          select: { id: true, title: true, deadline: true, maxScore: true, isRequired: true },
        },
      },
    }),
    prisma.announcement.findMany({
      where: { cohortId },
      orderBy: { createdAt: 'desc' },
      take: 25,
      select: {
        id: true,
        title: true,
        body: true,
        priority: true,
        createdAt: true,
        author: { select: { fullName: true } },
      },
    }),
    prisma.examAttempt.findMany({
      where: { userId },
      select: {
        id: true,
        assessmentId: true,
        status: true,
        scorePercent: true,
        passed: true,
        submittedAt: true,
        assessment: { select: { title: true, passingScorePercent: true, kind: true, topicId: true } },
      },
    }),
    prisma.certificate.findFirst({
      where: { userId, cohortId },
      select: {
        id: true,
        serialNumber: true,
        capstoneTitle: true,
        capstoneLiveUrl: true,
        issuedAt: true,
        isRevoked: true,
      },
    }),
    getStudentBillingSummary(userId),
    computeStudentOutlineProgress(userId, cohortId),
  ]);

  const now = new Date();
  const nextLiveModule =
    modules.find((m) => m.scheduledAt && new Date(m.scheduledAt) >= now) ??
    modules.find((m) => Boolean(m.zoomJoinUrl)) ??
    null;

  const startDate = studentProfile?.courseStartDate ?? null;
  const msUntilStart = startDate ? new Date(startDate).getTime() - now.getTime() : 0;

  res.json({
    cohort,
    onboarding: {
      courseStartDate: startDate,
      hasStarted: !startDate || msUntilStart <= 0,
      hoursUntilStart: startDate && msUntilStart > 0 ? Math.ceil(msUntilStart / (1000 * 60 * 60)) : 0,
      assignedAdvisor: studentProfile?.assignedAdvisor ?? null,
    },
    progress: {
      overallProgressPercent: outlineProgress.overallProgressPercent,
      publishedProgressPercent: outlineProgress.publishedProgressPercent,
      plannedWeeks: outlineProgress.plannedWeeks,
      modulesTotal: outlineProgress.modulesTotal,
      modulesPublished: outlineProgress.modulesPublished,
      modulesCompleted: outlineProgress.modulesCompleted,
      topicsTotal: outlineProgress.topicsTotal,
      topicsCompleted: outlineProgress.topicsCompleted,
      assessmentsTotal: outlineProgress.assessmentsTotal,
      passedAssessmentsCount: outlineProgress.passedAssessmentsCount,
      assignmentsTotal: outlineProgress.assignmentsTotal,
      assignmentsApproved: outlineProgress.assignmentsApproved,
      averageAssessmentScore: outlineProgress.averageAssessmentScore,
    },
    graduationChecklist: {
      tuitionFullySettled: Boolean(billing?.isFullyPaid),
      allRequiredAssignmentsApproved:
        outlineProgress.requiredTotalCount > 0 &&
        outlineProgress.requiredApprovedCount === outlineProgress.requiredTotalCount,
      requiredApprovedCount: outlineProgress.requiredApprovedCount,
      requiredTotalCount: outlineProgress.requiredTotalCount,
      finalAssessmentPassed:
        outlineProgress.assessmentsTotal > 0 &&
        outlineProgress.passedAssessmentsCount === outlineProgress.assessmentsTotal,
      certificateIssued: Boolean(certificate && !certificate.isRevoked),
    },
    billing: billing
      ? {
          netTuitionNgn: billing.netTuitionNgn,
          totalPaidNgn: billing.totalPaidNgn,
          remainingBalanceNgn: billing.remainingBalanceNgn,
          isFullyPaid: billing.isFullyPaid,
        }
      : null,
    nextLiveClass: nextLiveModule
      ? {
          moduleId: nextLiveModule.id,
          weekNumber: nextLiveModule.weekNumber,
          title: nextLiveModule.title,
          scheduledAt: nextLiveModule.scheduledAt,
          zoomJoinUrl: nextLiveModule.zoomJoinUrl,
        }
      : null,
    modules: modules.map((m) => {
      const expired = Boolean(m.replayExpiresAt && new Date(m.replayExpiresAt) <= now);
      return {
        ...m,
        replayVideoUrl: expired ? null : m.replayVideoUrl,
        replayExpiresAt: expired ? null : m.replayExpiresAt,
        topics: m.topics.map((t) => {
          const topicExpired = Boolean(t.videoExpiresAt && new Date(t.videoExpiresAt) <= now);
          return {
            ...t,
            videoUrl: topicExpired ? null : t.videoUrl,
            videoExpiresAt: topicExpired ? null : t.videoExpiresAt,
            slideImages: Array.isArray(t.slideImagesJson) ? t.slideImagesJson : [],
          };
        }),
      };
    }),
    completedModuleIds: outlineProgress.completedModuleIds,
    completedTopicIds: outlineProgress.completedTopicIds,
    topicsProgress: {
      total: outlineProgress.topicsTotal,
      completed: outlineProgress.topicsCompleted,
    },
    announcements,
    attempts,
    certificate,
  });
});

/**
 * Mark or unmark a lesson/module complete and return updated course progress percentage.
 */
router.post(
  '/student/modules/:moduleId/complete',
  requireAuth,
  requireActiveEnrollment,
  async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    try {
      const userId = req.user!.id;
      const moduleId = String(req.params.moduleId);
      const markComplete = req.body?.completed !== false;

      const mod = await prisma.module.findUnique({
        where: { id: moduleId },
        select: { id: true, cohortId: true, isPublished: true },
      });

      if (!mod || !mod.isPublished || (req.user!.role !== UserRole.ADMIN && mod.cohortId !== req.user!.cohortId)) {
        res.status(404).json({ error: 'Module not found for your cohort.' });
        return;
      }

      if (markComplete) {
        await prisma.moduleCompletion.upsert({
          where: { userId_moduleId: { userId, moduleId } },
          update: { completedAt: new Date() },
          create: { userId, moduleId },
        });
      } else {
        await prisma.moduleCompletion.deleteMany({
          where: { userId, moduleId },
        });
      }

      const prog = await computeStudentOutlineProgress(userId, mod.cohortId);

      res.json({
        completed: markComplete,
        completedModuleIds: prog.completedModuleIds,
        completedTopicIds: prog.completedTopicIds,
        lessonProgressPercent: prog.publishedProgressPercent,
        modulesCompleted: prog.modulesCompleted,
        modulesTotal: prog.modulesTotal,
        topicsCompleted: prog.topicsCompleted,
        topicsTotal: prog.topicsTotal,
        overallProgressPercent: prog.overallProgressPercent,
      });
    } catch (err) {
      console.error('[student/complete] failed:', err);
      res.status(500).json({ error: 'Unable to save lesson completion. Please try again.' });
    }
  }
);

/**
 * Mark or unmark an individual Topic complete and auto-sync parent Week (Module) completion.
 */
router.post(
  '/student/topics/:topicId/complete',
  requireAuth,
  requireActiveEnrollment,
  async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    try {
      const userId = req.user!.id;
      const topicId = String(req.params.topicId);
      const markComplete = req.body?.completed !== false;

      const topic = await prisma.moduleTopic.findUnique({
        where: { id: topicId },
        include: { module: { select: { id: true, cohortId: true, isPublished: true } } },
      });

      if (
        !topic ||
        !topic.isPublished ||
        !topic.module.isPublished ||
        (req.user!.role !== UserRole.ADMIN && topic.module.cohortId !== req.user!.cohortId)
      ) {
        res.status(404).json({ error: 'Topic not found for your cohort.' });
        return;
      }

      if (markComplete) {
        await prisma.topicCompletion.upsert({
          where: { userId_topicId: { userId, topicId } },
          update: { completedAt: new Date() },
          create: { userId, topicId },
        });
      } else {
        await prisma.topicCompletion.deleteMany({
          where: { userId, topicId },
        });
      }

      // Auto-sync parent module completion based on all published topics in that week
      const siblingTopics = await prisma.moduleTopic.findMany({
        where: { moduleId: topic.moduleId, isPublished: true },
        select: { id: true },
      });
      const completedSiblingCount = await prisma.topicCompletion.count({
        where: { userId, topicId: { in: siblingTopics.map((s) => s.id) } },
      });
      if (siblingTopics.length > 0 && completedSiblingCount === siblingTopics.length) {
        await prisma.moduleCompletion.upsert({
          where: { userId_moduleId: { userId, moduleId: topic.moduleId } },
          update: { completedAt: new Date() },
          create: { userId, moduleId: topic.moduleId },
        });
      } else {
        await prisma.moduleCompletion.deleteMany({
          where: { userId, moduleId: topic.moduleId },
        });
      }

      const prog = await computeStudentOutlineProgress(userId, topic.module.cohortId);

      res.json({
        completed: markComplete,
        completedTopicIds: prog.completedTopicIds,
        completedModuleIds: prog.completedModuleIds,
        topicsCompleted: prog.topicsCompleted,
        topicsTotal: prog.topicsTotal,
        modulesCompleted: prog.modulesCompleted,
        modulesTotal: prog.modulesTotal,
        lessonProgressPercent: prog.publishedProgressPercent,
        overallProgressPercent: prog.overallProgressPercent,
      });
    } catch (err) {
      console.error('[student/topic-complete] failed:', err);
      res.status(500).json({ error: 'Unable to save topic completion. Please try again.' });
    }
  }
);

/**
 * List all assignments for the student's cohort with their own submission details.
 */
router.get('/student/assignments', requireAuth, requireActiveEnrollment, async (req: Request, res: Response) => {
  const cohortId = req.user!.cohortId;
  if (!cohortId) {
    res.status(404).json({ error: 'No cohort assigned.' });
    return;
  }

  const assignments = await prisma.assignment.findMany({
    where: { module: { cohortId, isPublished: true } },
    orderBy: [{ module: { weekNumber: 'asc' } }, { deadline: 'asc' }],
    include: {
      module: { select: { weekNumber: true, title: true } },
      submissions: {
        where: { userId: req.user!.id },
        take: 1,
      },
    },
  });

  res.json({
    assignments: assignments.map((a) => ({
      id: a.id,
      moduleId: a.moduleId,
      type: a.type,
      weekNumber: a.module.weekNumber,
      moduleTitle: a.module.title,
      title: a.title,
      instructions: a.instructions,
      deadline: a.deadline,
      maxScore: a.maxScore,
      isRequired: a.isRequired,
      submission: a.submissions[0] ?? null,
    })),
  });
});

/**
 * Upload an assignment proof screenshot (PNG, JPG, WebP, GIF) for student submission.
 */
router.post(
  '/student/uploads/assignment-screenshot',
  requireAuth,
  requireActiveEnrollment,
  (req: Request, res: Response) => {
    imageUploadMiddleware.single('file')(req, res, (err) => {
      if (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Screenshot upload failed.' });
        return;
      }
      if (!req.file) {
        res.status(400).json({ error: 'Please select a PNG, JPG, or WebP screenshot to upload.' });
        return;
      }
      res.status(201).json({
        url: `/api/uploads/images/${req.file.filename}`,
        originalName: req.file.originalname,
        sizeBytes: req.file.size,
      });
    });
  }
);

/**
 * Submit or resubmit an assignment (strict URL validation, optional screenshot proof & XSS sanitization).
 */
router.post(
  '/student/assignments/:assignmentId/submit',
  requireAuth,
  requireActiveEnrollment,
  async (req: Request, res: Response) => {
    const parsed = submissionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid submission payload.', details: parsed.error.flatten() });
      return;
    }

    const assignmentId = String(req.params.assignmentId);
    const assignment = await prisma.assignment.findUnique({
      where: { id: assignmentId },
      include: { module: { select: { cohortId: true, isPublished: true } } },
    });

    if (!assignment || !assignment.module.isPublished || assignment.module.cohortId !== req.user!.cohortId) {
      res.status(404).json({ error: 'Assignment not found for your cohort.' });
      return;
    }

    const repoUrl = sanitizeHttpUrl(parsed.data.repoUrl);
    const liveUrl = sanitizeHttpUrl(parsed.data.liveUrl);
    const documentUrl = sanitizeHttpUrl(parsed.data.documentUrl);
    const screenshotUrl = sanitizeHttpUrl(parsed.data.screenshotUrl);
    const studentNotes = sanitizePlainText(parsed.data.studentNotes);

    if (parsed.data.repoUrl && !repoUrl) {
      res.status(400).json({ error: 'GitHub repository URL must be a valid http(s) URL.' });
      return;
    }
    if (parsed.data.liveUrl && !liveUrl) {
      res.status(400).json({ error: 'Live deployed URL must be a valid http(s) URL.' });
      return;
    }
    if (parsed.data.documentUrl && !documentUrl) {
      res.status(400).json({ error: 'Document URL must be a valid http(s) URL.' });
      return;
    }
    if (parsed.data.screenshotUrl && !screenshotUrl) {
      res.status(400).json({ error: 'Invalid screenshot URL.' });
      return;
    }
    if (!repoUrl && !liveUrl && !documentUrl && !screenshotUrl) {
      res.status(400).json({
        error: 'Provide a screenshot or at least one link (GitHub Repository, Live URL, or Document URL).',
      });
      return;
    }

    const existing = await prisma.submission.findUnique({
      where: { assignmentId_userId: { assignmentId, userId: req.user!.id } },
    });

    if (existing && existing.status === SubmissionStatus.APPROVED) {
      res.status(409).json({ error: 'This assignment has already been approved and locked.' });
      return;
    }

    const submission = await prisma.submission.upsert({
      where: { assignmentId_userId: { assignmentId, userId: req.user!.id } },
      create: {
        assignmentId,
        userId: req.user!.id,
        repoUrl,
        liveUrl,
        documentUrl,
        screenshotUrl,
        studentNotes,
        status: SubmissionStatus.SUBMITTED,
      },
      update: {
        repoUrl,
        liveUrl,
        documentUrl,
        screenshotUrl,
        studentNotes,
        status: SubmissionStatus.SUBMITTED,
      },
    });

    res.status(existing ? 200 : 201).json({ submission });
  }
);

/**
 * IDOR-protected Submission lookup: GET /api/submissions/:id
 */
router.get('/submissions/:id', requireAuth, async (req: Request, res: Response) => {
  const submission = await prisma.submission.findUnique({
    where: { id: String(req.params.id) },
    include: {
      assignment: { select: { title: true, maxScore: true, deadline: true } },
    },
  });

  if (!submission) {
    res.status(404).json({ error: 'Submission not found.' });
    return;
  }

  if (req.user!.role !== UserRole.ADMIN && submission.userId !== req.user!.id) {
    res.status(403).json({ error: 'Forbidden: cannot access another student submission.' });
    return;
  }

  res.json({ submission });
});

/**
 * Student's own certificate + QR code data URI.
 * Strictly blocks download unless the course is 100% completed AND tuition balance is 0.
 */
router.get('/certificates/my', requireAuth, requireActiveEnrollment, async (req: Request, res: Response) => {
  const userId = req.user!.id;
  const cohortId = req.user!.cohortId;

  const [cert, billing, requiredAssignments, approvedSubs, publishedAssessments, passedAttempts] =
    await Promise.all([
      prisma.certificate.findFirst({
        where: { userId },
        include: {
          user: { select: { fullName: true, track: true } },
          cohort: { select: { name: true, code: true, startDate: true, endDate: true } },
        },
      }),
      getStudentBillingSummary(userId),
      cohortId
        ? prisma.assignment.findMany({
            where: { isRequired: true, module: { cohortId, isPublished: true } },
            select: { id: true },
          })
        : Promise.resolve([]),
      prisma.submission.findMany({
        where: { userId, status: SubmissionStatus.APPROVED },
        select: { assignmentId: true },
      }),
      cohortId
        ? prisma.assessment.count({ where: { cohortId, isPublished: true } })
        : Promise.resolve(0),
      prisma.examAttempt.count({ where: { userId, passed: true } }),
    ]);

  const missingRequirements: string[] = [];
  if (!billing?.isFullyPaid) {
    missingRequirements.push('Full tuition balance must be settled before downloading your certificate.');
  }
  const approvedSet = new Set(approvedSubs.map((s) => s.assignmentId));
  const incompleteAssignments = requiredAssignments.filter((a) => !approvedSet.has(a.id)).length;
  if (requiredAssignments.length > 0 && incompleteAssignments > 0) {
    missingRequirements.push(
      `${incompleteAssignments} required course assignment(s) still pending approval.`
    );
  }
  if (publishedAssessments > 0 && passedAttempts === 0) {
    missingRequirements.push('You must pass your proctored course assessment.');
  }
  if (!cert || cert.isRevoked) {
    missingRequirements.push('Awaiting final graduation clearance and certificate issuance.');
  }

  if (missingRequirements.length > 0 || !cert) {
    res.json({
      certificate: null,
      eligibleForDownload: false,
      missingRequirements,
    });
    return;
  }

  const verifyUrl = `${env.APP_URL}/verify/${cert.serialNumber}`;
  const qrDataUrl = await QRCode.toDataURL(verifyUrl, {
    width: 180,
    margin: 1,
    color: { dark: '#0a192f', light: '#ffffff' },
  });

  res.json({
    eligibleForDownload: true,
    missingRequirements: [],
    certificate: {
      ...cert,
      verifyUrl,
      qrDataUrl,
    },
  });
});

/**
 * IDOR-protected Certificate lookup by ID: GET /api/certificates/:id
 */
router.get('/certificates/:id', requireAuth, async (req: Request, res: Response) => {
  const cert = await prisma.certificate.findUnique({
    where: { id: String(req.params.id) },
    include: {
      user: { select: { fullName: true, track: true } },
      cohort: { select: { name: true, code: true, startDate: true, endDate: true } },
    },
  });

  if (!cert) {
    res.status(404).json({ error: 'Certificate not found.' });
    return;
  }

  if (req.user!.role !== UserRole.ADMIN && cert.userId !== req.user!.id) {
    res.status(403).json({ error: 'Forbidden: cannot access another student certificate.' });
    return;
  }

  const verifyUrl = `${env.APP_URL}/verify/${cert.serialNumber}`;
  const qrDataUrl = await QRCode.toDataURL(verifyUrl, {
    width: 180,
    margin: 1,
    color: { dark: '#0a192f', light: '#ffffff' },
  });

  res.json({ certificate: { ...cert, verifyUrl, qrDataUrl } });
});

/**
 * Programme / Track Change Request (Student).
 * Strictly locked once the student has started coursework in their current programme.
 */
const trackChangeRequestSchema = z.object({
  toTrack: z.nativeEnum(Track),
  reason: z.string().min(5, 'Please briefly explain why you want to switch programmes.').max(1000),
});

router.get('/student/track-change', requireAuth, async (req: Request, res: Response) => {
  const userId = req.user!.id;
  const [user, hasStarted, requests] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: {
        track: true,
        cohortId: true,
        cohort: { select: { id: true, name: true, code: true } },
      },
    }),
    hasStudentStartedCoursework(userId),
    prisma.trackChangeRequest.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 10,
      select: {
        id: true,
        fromTrack: true,
        toTrack: true,
        reason: true,
        status: true,
        adminNote: true,
        createdAt: true,
        reviewedAt: true,
      },
    }),
  ]);

  if (!user) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }

  const hasPending = requests.some((r) => r.status === TrackChangeStatus.PENDING);
  const hasUsedChangeRequest = requests.length > 0;

  res.json({
    currentTrack: user.track,
    currentCohort: user.cohort,
    hasStarted,
    hasPendingRequest: hasPending,
    hasUsedChangeRequest,
    canRequestChange: !hasStarted && !hasUsedChangeRequest,
    requests,
  });
});

router.post('/student/track-change', requireAuth, async (req: Request, res: Response) => {
  const parsed = trackChangeRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    const first =
      Object.values(parsed.error.flatten().fieldErrors).flat().find(Boolean) ||
      'Please select a valid programme and provide a brief reason.';
    res.status(400).json({ error: first });
    return;
  }

  const userId = req.user!.id;
  const [user, hasStarted, existingRequest] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, fullName: true, email: true, track: true, cohortId: true },
    }),
    hasStudentStartedCoursework(userId),
    prisma.trackChangeRequest.findFirst({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      select: { id: true, status: true },
    }),
  ]);

  if (!user) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }

  if (existingRequest) {
    res.status(409).json({
      error:
        existingRequest.status === TrackChangeStatus.PENDING
          ? 'You already have a pending programme change request awaiting admin review.'
          : 'You have already used your one-time programme change request and cannot submit another request.',
    });
    return;
  }

  if (hasStarted) {
    res.status(409).json({
      error:
        'You have already started coursework in your current programme, so changing programmes is no longer available.',
    });
    return;
  }

  if (parsed.data.toTrack === user.track) {
    res.status(400).json({ error: 'You are already enrolled in that programme.' });
    return;
  }

  const cleanReason = sanitizePlainText(parsed.data.reason);
  const created = await prisma.trackChangeRequest.create({
    data: {
      userId: user.id,
      fromTrack: user.track,
      toTrack: parsed.data.toTrack,
      fromCohortId: user.cohortId,
      reason: cleanReason,
      status: TrackChangeStatus.PENDING,
    },
  });

  const fromLabel = TRACK_LABELS_MAP[user.track];
  const toLabel = TRACK_LABELS_MAP[parsed.data.toTrack];

  let emailSent = false;
  try {
    const ackRes = await sendTrackChangeStudentAckEmail({
      to: user.email,
      fullName: user.fullName,
      fromTrackLabel: fromLabel,
      toTrackLabel: toLabel,
    });
    emailSent = ackRes.sent;
  } catch (e) {
    console.error('[Track Change Student Ack Email Error]', e);
  }

  const admins = await prisma.user.findMany({
    where: { role: UserRole.ADMIN },
    select: { email: true },
  });
  await Promise.allSettled(
    admins.map((admin) =>
      sendTrackChangeAdminAlertEmail({
        to: admin.email,
        studentName: user.fullName,
        studentEmail: user.email,
        fromTrackLabel: fromLabel,
        toTrackLabel: toLabel,
        reason: cleanReason,
      }).catch((e) => console.error('[Track Change Admin Alert Email Error]', e))
    )
  );

  res.status(201).json({ request: created, emailSent });
});

export default router;
