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
  SOCIAL_MEDIA_MANAGEMENT: 'Social Media Management',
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
  const [cohortRow, modules, assessments, submissions, attempts, studentControls] =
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
          isLocked: true,
          isCompleted: true,
          topics: {
            where: { isPublished: true },
            select: {
              id: true,
              isLocked: true,
              isCompleted: true,
              totalSections: true,
              completedSections: true,
            },
          },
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
      prisma.studentCurriculumControl.findMany({
        where: { userId },
        select: {
          targetType: true,
          targetId: true,
          isLocked: true,
          isCompleted: true,
          completedSections: true,
        },
      }),
    ]);

  const plannedWeeks = Math.max(1, cohortRow?.plannedWeeks ?? 12);
  const totalOutlineWeeks = Math.max(plannedWeeks, modules.length);

  const modCtrl = new Map<
    string,
    { isLocked: boolean | null; isCompleted: boolean | null; completedSections: number | null }
  >();
  const topCtrl = new Map<
    string,
    { isLocked: boolean | null; isCompleted: boolean | null; completedSections: number | null }
  >();
  for (const ctrl of studentControls) {
    if (ctrl.targetType === 'MODULE') {
      modCtrl.set(ctrl.targetId, {
        isLocked: ctrl.isLocked,
        isCompleted: ctrl.isCompleted,
        completedSections: ctrl.completedSections,
      });
    } else if (ctrl.targetType === 'TOPIC') {
      topCtrl.set(ctrl.targetId, {
        isLocked: ctrl.isLocked,
        isCompleted: ctrl.isCompleted,
        completedSections: ctrl.completedSections,
      });
    }
  }

  // Strictly Admin / Tutor declared progression — zero quiz-based inflation.
  // Progress comes ONLY from sections covered & topics/weeks marked complete by Admin/Tutor.
  const completedModuleSet = new Set<string>();
  const completedTopicSet = new Set<string>();
  const lockedModuleSet = new Set<string>();
  const lockedTopicSet = new Set<string>();

  const topicProgressMap = new Map<
    string,
    { totalSections: number; completedSections: number; progressPercent: number }
  >();
  const moduleProgressMap = new Map<
    string,
    { totalSections: number; completedSections: number; progressPercent: number }
  >();

  let sumWeekRatios = 0;
  let completedWeeksCount = 0;
  let totalAllSections = 0;
  let completedAllSections = 0;

  for (const mod of modules) {
    const mc = modCtrl.get(mod.id);
    const modLocked =
      mc?.isLocked !== null && mc?.isLocked !== undefined ? mc.isLocked : mod.isLocked;
    if (modLocked) lockedModuleSet.add(mod.id);

    let weekTotalSections = 0;
    let weekDoneSections = 0;
    let allTopicsCompleted = mod.topics.length > 0;

    for (const top of mod.topics) {
      const tc = topCtrl.get(top.id);
      const topLocked =
        tc?.isLocked !== null && tc?.isLocked !== undefined
          ? tc.isLocked
          : top.isLocked || modLocked;
      if (topLocked) lockedTopicSet.add(top.id);

      const totalSec = Math.max(1, top.totalSections ?? 1);
      const rawDone =
        tc?.completedSections !== null && tc?.completedSections !== undefined
          ? tc.completedSections
          : top.completedSections ?? 0;
      const topExplicitCompleted =
        tc?.isCompleted !== null && tc?.isCompleted !== undefined
          ? tc.isCompleted
          : top.isCompleted || mod.isCompleted;
      const doneSec = topExplicitCompleted
        ? totalSec
        : Math.max(0, Math.min(totalSec, rawDone));
      const isTopicDone = topExplicitCompleted || doneSec >= totalSec;
      const topicPct = Math.round((doneSec / totalSec) * 100);

      topicProgressMap.set(top.id, {
        totalSections: totalSec,
        completedSections: doneSec,
        progressPercent: topicPct,
      });

      weekTotalSections += totalSec;
      weekDoneSections += doneSec;

      if (isTopicDone) {
        completedTopicSet.add(top.id);
      } else {
        allTopicsCompleted = false;
      }
    }

    const modExplicitCompleted =
      mc?.isCompleted !== null && mc?.isCompleted !== undefined
        ? mc.isCompleted
        : mod.topics.length > 0
          ? mod.isCompleted || allTopicsCompleted
          : mod.isCompleted;

    let weekRatio = 0;
    if (mod.topics.length > 0) {
      if (modExplicitCompleted) {
        weekDoneSections = weekTotalSections;
        weekRatio = 1;
      } else {
        weekRatio = weekTotalSections > 0 ? weekDoneSections / weekTotalSections : 0;
      }
    } else {
      weekTotalSections = 1;
      weekDoneSections = modExplicitCompleted ? 1 : 0;
      weekRatio = modExplicitCompleted ? 1 : 0;
    }

    const weekPct = Math.round(weekRatio * 100);
    moduleProgressMap.set(mod.id, {
      totalSections: weekTotalSections,
      completedSections: weekDoneSections,
      progressPercent: weekPct,
    });

    totalAllSections += weekTotalSections;
    completedAllSections += weekDoneSections;
    sumWeekRatios += weekRatio;

    if (modExplicitCompleted || (weekTotalSections > 0 && weekDoneSections >= weekTotalSections)) {
      completedModuleSet.add(mod.id);
      completedWeeksCount += 1;
    }
  }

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

  // Overall progress strictly reflects Admin/Tutor-covered sections & completed weeks vs full outline (e.g. 12 weeks)
  const overallProgressPercent = Math.min(
    100,
    Math.round((sumWeekRatios / totalOutlineWeeks) * 100)
  );

  // Published syllabus progress strictly reflects sections covered across published topics/weeks
  const publishedProgressPercent =
    totalAllSections > 0 ? Math.round((completedAllSections / totalAllSections) * 100) : 0;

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
    sectionsTotal: totalAllSections,
    sectionsCompleted: completedAllSections,
    assessmentsTotal: assessments.length,
    passedAssessmentsCount,
    assignmentsTotal: allAssignments.length,
    assignmentsApproved: approvedAssignmentsCount,
    requiredApprovedCount,
    requiredTotalCount: requiredAssignments.length,
    averageAssessmentScore,
    completedModuleIds: Array.from(completedModuleSet),
    completedTopicIds: Array.from(completedTopicSet),
    lockedModuleIds: Array.from(lockedModuleSet),
    lockedTopicIds: Array.from(lockedTopicSet),
    topicProgressMap,
    moduleProgressMap,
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
        isScholarshipSeat: true,
        assignedAdvisor: {
          select: { id: true, fullName: true, email: true, role: true },
        },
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
      isScholarshipSeat: Boolean(studentProfile?.isScholarshipSeat),
      assignedAdvisor: studentProfile?.assignedAdvisor ?? null,
      classGroup: studentProfile?.classGroup ?? null,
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
      sectionsTotal: outlineProgress.sectionsTotal,
      sectionsCompleted: outlineProgress.sectionsCompleted,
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
      const isModLocked = outlineProgress.lockedModuleIds.includes(m.id);
      const isModCompleted = outlineProgress.completedModuleIds.includes(m.id);
      const modProg = outlineProgress.moduleProgressMap.get(m.id) || {
        totalSections: 1,
        completedSections: isModCompleted ? 1 : 0,
        progressPercent: isModCompleted ? 100 : 0,
      };
      return {
        ...m,
        isLocked: isModLocked,
        isCompleted: isModCompleted,
        totalSections: modProg.totalSections,
        completedSections: modProg.completedSections,
        progressPercent: modProg.progressPercent,
        zoomJoinUrl: isModLocked ? null : m.zoomJoinUrl,
        slideResourceUrl: isModLocked ? null : m.slideResourceUrl,
        replayVideoUrl: isModLocked || expired ? null : m.replayVideoUrl,
        replayExpiresAt: isModLocked || expired ? null : m.replayExpiresAt,
        topics: m.topics.map((t) => {
          const topicExpired = Boolean(t.videoExpiresAt && new Date(t.videoExpiresAt) <= now);
          const isTopicLocked = outlineProgress.lockedTopicIds.includes(t.id);
          const isTopicCompleted = outlineProgress.completedTopicIds.includes(t.id);
          const topProg = outlineProgress.topicProgressMap.get(t.id) || {
            totalSections: Math.max(1, t.totalSections ?? 1),
            completedSections: isTopicCompleted ? Math.max(1, t.totalSections ?? 1) : 0,
            progressPercent: isTopicCompleted ? 100 : 0,
          };
          return {
            ...t,
            isLocked: isTopicLocked,
            isCompleted: isTopicCompleted,
            totalSections: topProg.totalSections,
            completedSections: topProg.completedSections,
            progressPercent: topProg.progressPercent,
            content: isTopicLocked ? '' : t.content,
            slideResourceUrl: isTopicLocked ? null : t.slideResourceUrl,
            videoUrl: isTopicLocked || topicExpired ? null : t.videoUrl,
            videoExpiresAt: isTopicLocked || topicExpired ? null : t.videoExpiresAt,
            slideImages:
              !isTopicLocked && Array.isArray(t.slideImagesJson) ? t.slideImagesJson : [],
          };
        }),
      };
    }),
    completedModuleIds: outlineProgress.completedModuleIds,
    completedTopicIds: outlineProgress.completedTopicIds,
    lockedModuleIds: outlineProgress.lockedModuleIds,
    lockedTopicIds: outlineProgress.lockedTopicIds,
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
 * Course progression is strictly Tutor / Admin controlled in the mentorship model.
 */
router.post(
  '/student/modules/:moduleId/complete',
  requireAuth,
  requireActiveEnrollment,
  async (_req: Request, res: Response) => {
    res.status(403).json({
      error:
        'Course completion and unlocking are managed directly by your Tutor / Course Advisor.',
    });
  }
);

router.post(
  '/student/topics/:topicId/complete',
  requireAuth,
  requireActiveEnrollment,
  async (_req: Request, res: Response) => {
    res.status(403).json({
      error:
        'Topic completion and unlocking are managed directly by your Tutor / Course Advisor.',
    });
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
