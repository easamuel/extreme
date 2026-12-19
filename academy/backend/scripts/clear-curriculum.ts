import 'dotenv/config';
import { prisma } from '../src/config/prisma';

/**
 * Clears all existing test/demo curriculum content (Weeks/Modules, Topics, Quizzes,
 * Tests, Questions, Exam Attempts, Assignments, Submissions, Completions, and
 * Announcements) while preserving Cohorts (set to 12 plannedWeeks), Users,
 * Transactions/Payments, and Coupons.
 */
async function main() {
  const [
    topicCompletions,
    moduleCompletions,
    examAttempts,
    questions,
    assessments,
    submissions,
    assignments,
    topics,
    modules,
    announcements,
    cohortsUpdated,
  ] = await prisma.$transaction([
    prisma.topicCompletion.deleteMany(),
    prisma.moduleCompletion.deleteMany(),
    prisma.examAttempt.deleteMany(),
    prisma.question.deleteMany(),
    prisma.assessment.deleteMany(),
    prisma.submission.deleteMany(),
    prisma.assignment.deleteMany(),
    prisma.moduleTopic.deleteMany(),
    prisma.module.deleteMany(),
    prisma.announcement.deleteMany(),
    prisma.cohort.updateMany({ data: { plannedWeeks: 12 } }),
  ]);

  console.log('=== Curriculum Clean Slate Complete ===');
  console.log(`Cleared Topic Completions : ${topicCompletions.count}`);
  console.log(`Cleared Module Completions: ${moduleCompletions.count}`);
  console.log(`Cleared Exam Attempts     : ${examAttempts.count}`);
  console.log(`Cleared Questions         : ${questions.count}`);
  console.log(`Cleared Quizzes & Tests   : ${assessments.count}`);
  console.log(`Cleared Submissions       : ${submissions.count}`);
  console.log(`Cleared Assignments       : ${assignments.count}`);
  console.log(`Cleared Topics            : ${topics.count}`);
  console.log(`Cleared Weeks / Modules   : ${modules.count}`);
  console.log(`Cleared Announcements     : ${announcements.count}`);
  console.log(`Cohorts synced to 12 weeks: ${cohortsUpdated.count}`);
}

main()
  .catch((err) => {
    console.error('Curriculum reset failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
