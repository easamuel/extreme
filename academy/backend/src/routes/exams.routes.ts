import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { ExamAttemptStatus, UserRole } from '@prisma/client';
import { prisma } from '../config/prisma';
import { requireActiveEnrollment, requireAuth } from '../middleware/auth';
import { examRateLimiter } from '../middleware/security';
import { findAssessmentIdByIdOrSlug, generateUniqueAssessmentSlug } from '../utils/slug';

const router = Router();

const GRACE_BUFFER_MS = 5_000; // 5-second network grace buffer

const saveAnswerSchema = z.object({
  questionId: z.string().min(1),
  selectedOptionIndex: z.number().int().min(0).max(20),
});

const violationSchema = z.object({
  type: z.enum([
    'LEFT_TAB',
    'WINDOW_BLUR',
    'EXITED_FULLSCREEN',
    'DEVTOOLS_SHORTCUT',
    'CLIPBOARD_ATTEMPT',
  ]),
  detail: z.string().max(300).optional(),
});

/**
 * Pure server-side grading helper. Never trusts client scores.
 */
export function computeExamScore(
  questions: Array<{ id: string; correctOptionIndex: number; points: number }>,
  answers: Record<string, number>,
  passingScorePercent: number
): { scorePercent: number; passed: boolean; earnedPoints: number; totalPoints: number } {
  const totalPoints = questions.reduce((sum, q) => sum + q.points, 0);
  if (totalPoints === 0) {
    return { scorePercent: 0, passed: false, earnedPoints: 0, totalPoints: 0 };
  }

  let earnedPoints = 0;
  for (const q of questions) {
    const selected = answers[q.id];
    if (typeof selected === 'number' && selected === q.correctOptionIndex) {
      earnedPoints += q.points;
    }
  }

  const scorePercent = Math.round((earnedPoints / totalPoints) * 10000) / 100;
  return {
    scorePercent,
    passed: scorePercent >= passingScorePercent,
    earnedPoints,
    totalPoints,
  };
}

/**
 * Auto-grades and locks an expired or terminated attempt.
 */
async function finalizeAttempt(
  attemptId: string,
  assessmentId: string,
  passingScorePercent: number,
  answers: Record<string, number>,
  finalStatus: ExamAttemptStatus
) {
  const questions = await prisma.question.findMany({
    where: { assessmentId },
    select: { id: true, correctOptionIndex: true, points: true },
  });

  const graded = computeExamScore(questions, answers, passingScorePercent);

  return prisma.examAttempt.update({
    where: { id: attemptId },
    data: {
      status: finalStatus,
      submittedAt: new Date(),
      scorePercent: graded.scorePercent,
      passed: graded.passed,
    },
  });
}

/**
 * List published assessments for the student's cohort (never includes answer keys).
 */
router.get('/', requireAuth, requireActiveEnrollment, async (req: Request, res: Response) => {
  const cohortId = req.user!.cohortId;
  if (!cohortId) {
    res.status(404).json({ error: 'No cohort assigned.' });
    return;
  }

  const assessments = await prisma.assessment.findMany({
    where: { cohortId, isPublished: true },
    orderBy: { startWindow: 'asc' },
    select: {
      id: true,
      slug: true,
      title: true,
      description: true,
      durationMinutes: true,
      passingScorePercent: true,
      startWindow: true,
      endWindow: true,
      moduleId: true,
      topicId: true,
      kind: true,
      maxTabViolations: true,
      _count: { select: { questions: true } },
      attempts: {
        where: { userId: req.user!.id },
        take: 1,
        select: {
          id: true,
          startedAt: true,
          expiresAt: true,
          submittedAt: true,
          status: true,
          tabViolationCount: true,
          scorePercent: true,
          passed: true,
        },
      },
    },
  });

  // Lazily ensure every assessment has a clean human-readable URL slug
  const resolvedAssessments = await Promise.all(
    assessments.map(async (a) => {
      let slug = a.slug;
      if (!slug) {
        try {
          slug = await generateUniqueAssessmentSlug(prisma, a.title, a.id);
          await prisma.assessment.update({ where: { id: a.id }, data: { slug } });
        } catch {
          slug = a.id;
        }
      }
      return { ...a, slug };
    })
  );

  res.json({
    serverNow: new Date().toISOString(),
    assessments: resolvedAssessments.map((a) => ({
      id: a.id,
      slug: a.slug,
      moduleId: a.moduleId,
      topicId: a.topicId,
      kind: a.kind,
      title: a.title,
      description: a.description,
      durationMinutes: a.durationMinutes,
      passingScorePercent: a.passingScorePercent,
      startWindow: a.startWindow,
      endWindow: a.endWindow,
      maxTabViolations: a.maxTabViolations,
      questionCount: a._count.questions,
      attempt: a.attempts[0] ?? null,
    })),
  });
});

/**
 * Start or resume an assessment with a server-authoritative timer.
 * NEVER returns `correctOptionIndex`.
 */
router.post(
  '/:id/start',
  requireAuth,
  requireActiveEnrollment,
  examRateLimiter,
  async (req: Request, res: Response) => {
    const rawParam = String(req.params.id);
    const assessmentId = await findAssessmentIdByIdOrSlug(prisma, rawParam);
    if (!assessmentId) {
      res.status(404).json({ error: 'Assessment not found.' });
      return;
    }
    const assessment = await prisma.assessment.findUnique({
      where: { id: assessmentId },
      include: {
        questions: {
          orderBy: { orderIndex: 'asc' },
          select: {
            id: true,
            questionText: true,
            codeSnippet: true,
            optionsJson: true,
            points: true,
            orderIndex: true,
            // Explicitly omitted: correctOptionIndex
          },
        },
      },
    });

    if (!assessment || !assessment.isPublished) {
      res.status(404).json({ error: 'Assessment not found.' });
      return;
    }

    if (assessment.questions.length === 0) {
      res.status(400).json({
        error: 'This quiz has no questions uploaded yet. Ask your instructor to add questions before starting.',
      });
      return;
    }

    if (req.user!.role !== UserRole.ADMIN && assessment.cohortId !== req.user!.cohortId) {
      res.status(403).json({ error: 'Forbidden: assessment does not belong to your cohort.' });
      return;
    }

    const now = new Date();
    if (now < assessment.startWindow || now > assessment.endWindow) {
      res.status(403).json({ error: 'This assessment is outside its scheduled availability window.' });
      return;
    }

    let attempt = await prisma.examAttempt.findUnique({
      where: { assessmentId_userId: { assessmentId, userId: req.user!.id } },
    });

    if (attempt) {
      if (attempt.status !== ExamAttemptStatus.IN_PROGRESS) {
        res.status(409).json({
          error: 'This assessment attempt has already ended and cannot be re-entered.',
          status: attempt.status,
          scorePercent: attempt.scorePercent,
          passed: attempt.passed,
        });
        return;
      }

      // Check if server-side deadline already passed
      if (now.getTime() > attempt.expiresAt.getTime() + GRACE_BUFFER_MS) {
        const closed = await finalizeAttempt(
          attempt.id,
          assessment.id,
          assessment.passingScorePercent,
          (attempt.answersJson as Record<string, number>) || {},
          ExamAttemptStatus.AUTO_SUBMITTED_TIMEOUT
        );
        res.status(409).json({
          error: 'Exam time has expired. Your saved answers were automatically graded.',
          status: closed.status,
          scorePercent: closed.scorePercent,
          passed: closed.passed,
        });
        return;
      }
    } else {
      const expiresAt = new Date(now.getTime() + assessment.durationMinutes * 60_000);
      attempt = await prisma.examAttempt.create({
        data: {
          assessmentId,
          userId: req.user!.id,
          startedAt: now,
          expiresAt,
          status: ExamAttemptStatus.IN_PROGRESS,
          answersJson: {},
          violationLogsJson: [],
        },
      });
    }

    res.json({
      serverNow: now.toISOString(),
      assessment: {
        id: assessment.id,
        slug: assessment.slug,
        kind: assessment.kind,
        title: assessment.title,
        description: assessment.description,
        durationMinutes: assessment.durationMinutes,
        passingScorePercent: assessment.passingScorePercent,
        maxTabViolations: assessment.maxTabViolations,
      },
      attempt: {
        id: attempt.id,
        startedAt: attempt.startedAt,
        expiresAt: attempt.expiresAt,
        status: attempt.status,
        tabViolationCount: attempt.tabViolationCount,
        answers: attempt.answersJson,
      },
      questions: assessment.questions,
    });
  }
);

async function buildAttemptReview(assessmentId: string, answers: Record<string, number>) {
  const questions = await prisma.question.findMany({
    where: { assessmentId },
    orderBy: [{ orderIndex: 'asc' }, { createdAt: 'asc' }],
    select: {
      id: true,
      questionText: true,
      codeSnippet: true,
      optionsJson: true,
      correctOptionIndex: true,
      points: true,
    },
  });

  return questions.map((q) => {
    const selected = typeof answers[q.id] === 'number' ? answers[q.id] : null;
    const isCorrect = selected !== null && selected === q.correctOptionIndex;
    return {
      questionId: q.id,
      questionText: q.questionText,
      codeSnippet: q.codeSnippet,
      options: Array.isArray(q.optionsJson) ? (q.optionsJson as string[]) : [],
      selectedOptionIndex: selected,
      correctOptionIndex: q.correctOptionIndex,
      isCorrect,
      points: q.points,
      earnedPoints: isCorrect ? q.points : 0,
    };
  });
}

/**
 * IDOR-protected fetch for a specific assessment attempt (never exposes correctOptionIndex while IN_PROGRESS).
 */
router.get('/:id', requireAuth, requireActiveEnrollment, async (req: Request, res: Response) => {
  const rawParam = String(req.params.id);
  const assessmentId = await findAssessmentIdByIdOrSlug(prisma, rawParam);
  if (!assessmentId) {
    res.status(404).json({ error: 'Assessment not found.' });
    return;
  }
  const assessment = await prisma.assessment.findUnique({
    where: { id: assessmentId },
    select: {
      id: true,
      slug: true,
      cohortId: true,
      title: true,
      description: true,
      durationMinutes: true,
      passingScorePercent: true,
      startWindow: true,
      endWindow: true,
      moduleId: true,
      topicId: true,
      kind: true,
      maxTabViolations: true,
      isPublished: true,
      questions: {
        orderBy: { orderIndex: 'asc' },
        select: {
          id: true,
          questionText: true,
          codeSnippet: true,
          optionsJson: true,
          points: true,
          orderIndex: true,
        },
      },
    },
  });

  if (!assessment || !assessment.isPublished) {
    res.status(404).json({ error: 'Assessment not found.' });
    return;
  }

  if (req.user!.role !== UserRole.ADMIN && assessment.cohortId !== req.user!.cohortId) {
    res.status(403).json({ error: 'Forbidden: cannot access assessment outside your cohort.' });
    return;
  }

  const attempt = await prisma.examAttempt.findUnique({
    where: { assessmentId_userId: { assessmentId, userId: req.user!.id } },
  });

  const review =
    attempt && attempt.status !== ExamAttemptStatus.IN_PROGRESS
      ? await buildAttemptReview(assessmentId, (attempt.answersJson as Record<string, number>) || {})
      : [];

  res.json({
    serverNow: new Date().toISOString(),
    assessment: {
      id: assessment.id,
      slug: assessment.slug,
      kind: assessment.kind,
      title: assessment.title,
      description: assessment.description,
      durationMinutes: assessment.durationMinutes,
      passingScorePercent: assessment.passingScorePercent,
      maxTabViolations: assessment.maxTabViolations,
    },
    attempt,
    questions: attempt && attempt.status === ExamAttemptStatus.IN_PROGRESS ? assessment.questions : [],
    review,
  });
});

/**
 * Auto-save answer asynchronously on every question selection.
 * Strictly rejects submissions after expiresAt + 5s grace buffer.
 */
router.put(
  '/:id/answer',
  requireAuth,
  requireActiveEnrollment,
  examRateLimiter,
  async (req: Request, res: Response) => {
    const parsed = saveAnswerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid answer payload.' });
      return;
    }

    const assessmentId = await findAssessmentIdByIdOrSlug(prisma, String(req.params.id));
    if (!assessmentId) {
      res.status(404).json({ error: 'Assessment not found.' });
      return;
    }
    const attempt = await prisma.examAttempt.findUnique({
      where: { assessmentId_userId: { assessmentId, userId: req.user!.id } },
      include: { assessment: { select: { passingScorePercent: true } } },
    });

    if (!attempt) {
      res.status(404).json({ error: 'Active exam attempt not found.' });
      return;
    }

    if (attempt.status !== ExamAttemptStatus.IN_PROGRESS) {
      res.status(409).json({ error: 'Exam attempt is already closed.', status: attempt.status });
      return;
    }

    const now = Date.now();
    const currentAnswers = (attempt.answersJson as Record<string, number>) || {};

    if (now > attempt.expiresAt.getTime() + GRACE_BUFFER_MS) {
      const closed = await finalizeAttempt(
        attempt.id,
        assessmentId,
        attempt.assessment.passingScorePercent,
        currentAnswers,
        ExamAttemptStatus.AUTO_SUBMITTED_TIMEOUT
      );
      res.status(410).json({
        error: 'Time limit exceeded. Saved answers have been automatically submitted and graded.',
        status: closed.status,
        scorePercent: closed.scorePercent,
        passed: closed.passed,
      });
      return;
    }

    const updatedAnswers: Record<string, number> = {
      ...currentAnswers,
      [parsed.data.questionId]: parsed.data.selectedOptionIndex,
    };

    await prisma.examAttempt.update({
      where: { id: attempt.id },
      data: { answersJson: updatedAnswers },
    });

    res.json({
      saved: true,
      serverNow: new Date(now).toISOString(),
      expiresAt: attempt.expiresAt.toISOString(),
    });
  }
);

/**
 * Proctoring violation endpoint: logs violation, increments counter, and auto-terminates at threshold.
 */
router.post(
  '/:id/violation',
  requireAuth,
  requireActiveEnrollment,
  examRateLimiter,
  async (req: Request, res: Response) => {
    const parsed = violationSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid violation report.' });
      return;
    }

    const assessmentId = await findAssessmentIdByIdOrSlug(prisma, String(req.params.id));
    if (!assessmentId) {
      res.status(404).json({ error: 'Assessment not found.' });
      return;
    }
    const attempt = await prisma.examAttempt.findUnique({
      where: { assessmentId_userId: { assessmentId, userId: req.user!.id } },
      include: {
        assessment: { select: { maxTabViolations: true, passingScorePercent: true } },
      },
    });

    if (!attempt) {
      res.status(404).json({ error: 'Exam attempt not found.' });
      return;
    }

    if (attempt.status !== ExamAttemptStatus.IN_PROGRESS) {
      res.json({
        terminated: attempt.status === ExamAttemptStatus.TERMINATED_VIOLATION,
        status: attempt.status,
        tabViolationCount: attempt.tabViolationCount,
      });
      return;
    }

    const existingLogs = Array.isArray(attempt.violationLogsJson)
      ? (attempt.violationLogsJson as Array<Record<string, unknown>>)
      : [];

    const newCount = attempt.tabViolationCount + 1;
    const newLogs = [
      ...existingLogs,
      {
        violationNumber: newCount,
        type: parsed.data.type,
        detail: parsed.data.detail || null,
        timestamp: new Date().toISOString(),
      },
    ];

    const maxViolations = attempt.assessment.maxTabViolations || 2;

    if (newCount >= maxViolations) {
      await prisma.examAttempt.update({
        where: { id: attempt.id },
        data: {
          tabViolationCount: newCount,
          violationLogsJson: newLogs as unknown as object,
        },
      });

      const terminated = await finalizeAttempt(
        attempt.id,
        assessmentId,
        attempt.assessment.passingScorePercent,
        (attempt.answersJson as Record<string, number>) || {},
        ExamAttemptStatus.TERMINATED_VIOLATION
      );

      res.json({
        terminated: true,
        tabViolationCount: newCount,
        maxTabViolations: maxViolations,
        status: terminated.status,
        scorePercent: terminated.scorePercent,
        passed: terminated.passed,
      });
      return;
    }

    await prisma.examAttempt.update({
      where: { id: attempt.id },
      data: {
        tabViolationCount: newCount,
        violationLogsJson: newLogs as unknown as object,
      },
    });

    res.json({
      terminated: false,
      tabViolationCount: newCount,
      maxTabViolations: maxViolations,
      warning: `Security Violation Recorded (${newCount}/${maxViolations}): Leaving the exam window or switching browser tabs is prohibited. One additional violation will immediately terminate and submit your test.`,
    });
  }
);

/**
 * Manual student submission (or timer expiry submission).
 */
router.post(
  '/:id/submit',
  requireAuth,
  requireActiveEnrollment,
  examRateLimiter,
  async (req: Request, res: Response) => {
    const assessmentId = await findAssessmentIdByIdOrSlug(prisma, String(req.params.id));
    if (!assessmentId) {
      res.status(404).json({ error: 'Assessment not found.' });
      return;
    }
    const attempt = await prisma.examAttempt.findUnique({
      where: { assessmentId_userId: { assessmentId, userId: req.user!.id } },
      include: { assessment: { select: { passingScorePercent: true } } },
    });

    if (!attempt) {
      res.status(404).json({ error: 'Exam attempt not found.' });
      return;
    }

    if (attempt.status !== ExamAttemptStatus.IN_PROGRESS) {
      const review = await buildAttemptReview(
        assessmentId,
        (attempt.answersJson as Record<string, number>) || {}
      );
      res.json({
        status: attempt.status,
        scorePercent: attempt.scorePercent,
        passed: attempt.passed,
        submittedAt: attempt.submittedAt,
        review,
      });
      return;
    }

    const now = Date.now();
    const isLate = now > attempt.expiresAt.getTime() + GRACE_BUFFER_MS;
    const finalStatus = isLate
      ? ExamAttemptStatus.AUTO_SUBMITTED_TIMEOUT
      : ExamAttemptStatus.SUBMITTED;

    const answersMap = (attempt.answersJson as Record<string, number>) || {};
    const finalAttempt = await finalizeAttempt(
      attempt.id,
      assessmentId,
      attempt.assessment.passingScorePercent,
      answersMap,
      finalStatus
    );

    const review = await buildAttemptReview(assessmentId, answersMap);

    res.json({
      status: finalAttempt.status,
      scorePercent: finalAttempt.scorePercent,
      passed: finalAttempt.passed,
      submittedAt: finalAttempt.submittedAt,
      review,
    });
  }
);

export default router;
