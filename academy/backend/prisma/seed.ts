import 'dotenv/config';
import { PrismaClient, Track, UserRole, EnrollmentStatus, AnnouncementPriority } from '@prisma/client';
import argon2 from 'argon2';

const prisma = new PrismaClient();

async function main() {
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'ExtremeAdmin#2026!';
  const adminEmail = (process.env.SEED_ADMIN_EMAIL || 'admin@extremesolutions.com.ng').toLowerCase();

  const passwordHash = await argon2.hash(adminPassword, {
    type: argon2.argon2id,
    memoryCost: 65536,
    timeCost: 3,
    parallelism: 4,
  });

  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      fullName: 'Samuel Ekunyan',
      email: adminEmail,
      phoneNumber: '+2348036375292',
      whatsappNumber: '+2349052585622',
      passwordHash,
      role: UserRole.ADMIN,
      track: Track.AI_SOFTWARE_DEVELOPMENT,
      enrollmentStatus: EnrollmentStatus.ACTIVE,
    },
  });

  const startDate = new Date('2026-01-19T09:00:00Z');
  const endDate = new Date('2026-04-17T18:00:00Z');

  const cohortDefs = [
    {
      code: 'ES-AI-2026-JAN',
      name: 'AI Software Development — January Cohort',
      track: Track.AI_SOFTWARE_DEVELOPMENT,
    },
    {
      code: 'ES-PM-2026-JAN',
      name: 'Product Management — January Cohort',
      track: Track.PRODUCT_MANAGEMENT,
    },
    {
      code: 'ES-NC-2026-JAN',
      name: 'No-Code Web Development — January Cohort',
      track: Track.NO_CODE_WEB_DEVELOPMENT,
    },
    {
      code: 'ES-FE-2026-JAN',
      name: 'Frontend Web Development — January Cohort',
      track: Track.FRONTEND_WEB_DEVELOPMENT,
    },
    {
      code: 'ES-BE-2026-JAN',
      name: 'Backend Web Development — January Cohort',
      track: Track.BACKEND_WEB_DEVELOPMENT,
    },
  ];

  const cohorts = [];
  for (const def of cohortDefs) {
    const cohort = await prisma.cohort.upsert({
      where: { code: def.code },
      update: {},
      create: {
        name: def.name,
        code: def.code,
        track: def.track,
        tuitionAmountNgn: 150000,
        startDate,
        endDate,
        isActive: true,
        slackOrDiscordUrl: 'https://discord.gg/extremesolutions-academy',
      },
    });
    cohorts.push(cohort);
  }

  const aiCohort = cohorts[0];
  const pmCohort = cohorts[1];

  const mod1 = await prisma.module.upsert({
    where: { cohortId_weekNumber: { cohortId: aiCohort.id, weekNumber: 1 } },
    update: {},
    create: {
      cohortId: aiCohort.id,
      weekNumber: 1,
      title: 'Applied LLM Architecture, Structured Outputs & Production APIs',
      summary:
        'Designing reliable AI-backed software systems: model routing, tool calling, latency budgets, evaluation harnesses, and safe prompt boundaries.',
      zoomJoinUrl: 'https://zoom.us/j/98765432100',
      scheduledAt: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
      replayVideoUrl: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
      slideResourceUrl: 'https://academy.extremesolutions.com.ng/resources/week-01-ai-systems.pdf',
      isPublished: true,
    },
  });

  const existingAssignments = await prisma.assignment.count({ where: { moduleId: mod1.id } });
  if (existingAssignments === 0) {
    await prisma.assignment.create({
      data: {
        moduleId: mod1.id,
        title: 'Production Tool-Calling Service with Schema Validation',
        instructions:
          'Build a typed service that invokes an LLM with strict JSON schema validation, retry backoff, and structured logging. Submit your GitHub repository URL and deployed endpoint.',
        deadline: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000),
        maxScore: 100,
        isRequired: true,
      },
    });
  }

  const existingAnnouncements = await prisma.announcement.count({ where: { cohortId: aiCohort.id } });
  if (existingAnnouncements === 0) {
    await prisma.announcement.create({
      data: {
        cohortId: aiCohort.id,
        title: 'January Cohort Orientation & Engineering Standards',
        body: 'Welcome to the January Cohort at ExtremeSolutions Academy. Live sessions start promptly at 7:00 PM WAT. Ensure your local runtime, Git SSH keys, and workspace tools are verified ahead of Week 1.',
        priority: AnnouncementPriority.URGENT,
        createdBy: admin.id,
      },
    });
  }

  const existingAssessments = await prisma.assessment.count({ where: { cohortId: aiCohort.id } });
  if (existingAssessments === 0) {
    await prisma.assessment.create({
      data: {
        cohortId: aiCohort.id,
        title: 'Systems Architecture & Security Checkpoint Assessment',
        description:
          'Time-bound proctored assessment covering API contracts, authentication security, relational data integrity, and runtime safety.',
        durationMinutes: 30,
        passingScorePercent: 70,
        startWindow: new Date(Date.now() - 24 * 60 * 60 * 1000),
        endWindow: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
        maxTabViolations: 2,
        isPublished: true,
        questions: {
          create: [
            {
              orderIndex: 1,
              questionText:
                'Which cryptographic comparison function prevents timing side-channel attacks when verifying webhook HMAC signatures in Node.js?',
              codeSnippet:
                'const expected = crypto.createHmac("sha512", secret).update(rawBody).digest("hex");',
              optionsJson: [
                'expected === receivedHeader',
                'crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(receivedHeader))',
                'Buffer.compare(Buffer.from(expected), Buffer.from(receivedHeader)) === 0',
                'JSON.stringify(expected) === JSON.stringify(receivedHeader)',
              ],
              correctOptionIndex: 1,
              points: 5,
            },
            {
              orderIndex: 2,
              questionText:
                'How does an application prevent Insecure Direct Object Reference (IDOR) on GET /api/submissions/:id?',
              optionsJson: [
                'Use UUIDs instead of auto-incrementing integers only',
                'Hide the endpoint URL from the frontend navigation menu',
                'Verify server-side that submission.userId === authenticatedUser.id (or user is ADMIN) before returning data',
                'Encode the submission ID in Base64 in the request URL',
              ],
              correctOptionIndex: 2,
              points: 5,
            },
          ],
        },
      },
    });
  }

  const studentHash = await argon2.hash('StudentPass#2026!', {
    type: argon2.argon2id,
    memoryCost: 65536,
    timeCost: 3,
    parallelism: 4,
  });

  const activeStudent = await prisma.user.upsert({
    where: { email: 'student@extremesolutions.com.ng' },
    update: {},
    create: {
      fullName: 'Chinedu Okafor',
      email: 'student@extremesolutions.com.ng',
      phoneNumber: '+2348031112233',
      whatsappNumber: '+2348031112233',
      passwordHash: studentHash,
      role: UserRole.STUDENT,
      track: Track.AI_SOFTWARE_DEVELOPMENT,
      enrollmentStatus: EnrollmentStatus.ACTIVE,
      cohortId: aiCohort.id,
      lastLoginAt: new Date(),
    },
  });

  const pendingStudent = await prisma.user.upsert({
    where: { email: 'pending@extremesolutions.com.ng' },
    update: {},
    create: {
      fullName: 'Amina Bello',
      email: 'pending@extremesolutions.com.ng',
      phoneNumber: '+2348094445566',
      whatsappNumber: '+2348094445566',
      passwordHash: studentHash,
      role: UserRole.STUDENT,
      track: Track.PRODUCT_MANAGEMENT,
      enrollmentStatus: EnrollmentStatus.PENDING_PAYMENT,
      cohortId: pmCohort.id,
    },
  });

  await prisma.transaction.upsert({
    where: { paymentReference: 'ES-ACAD-DEMO-PAID-001' },
    update: {},
    create: {
      userId: activeStudent.id,
      cohortId: aiCohort.id,
      paymentReference: 'ES-ACAD-DEMO-PAID-001',
      monnifyTransactionRef: 'MNFY|DEMO|20260001',
      amountPaid: 150000,
      paymentMethod: 'ACCOUNT_TRANSFER',
      status: 'PAID',
      verifiedAt: new Date(),
    },
  });

  await prisma.transaction.upsert({
    where: { paymentReference: 'ES-ACAD-DEMO-PENDING-002' },
    update: {},
    create: {
      userId: pendingStudent.id,
      cohortId: pmCohort.id,
      paymentReference: 'ES-ACAD-DEMO-PENDING-002',
      amountPaid: 0,
      status: 'INITIALIZED',
    },
  });

  await prisma.certificate.upsert({
    where: { serialNumber: 'ES-AI-2026-001' },
    update: {},
    create: {
      userId: activeStudent.id,
      cohortId: aiCohort.id,
      serialNumber: 'ES-AI-2026-001',
      capstoneTitle: 'Automated Document Extraction & Compliance Verification Engine',
      capstoneLiveUrl: 'https://extremesolutions.com.ng',
    },
  });

  console.log('Seed complete:', {
    adminEmail: admin.email,
    activeStudentEmail: activeStudent.email,
    pendingStudentEmail: pendingStudent.email,
    cohorts: cohorts.map((c) => c.code),
  });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
