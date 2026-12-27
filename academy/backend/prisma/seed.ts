import 'dotenv/config';
import { PrismaClient, Track, UserRole, EnrollmentStatus } from '@prisma/client';
import argon2 from 'argon2';

const prisma = new PrismaClient();

async function main() {
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'ChangeThisAdminPass#2027!';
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
      track: Track.BACKEND_WEB_DEVELOPMENT,
      enrollmentStatus: EnrollmentStatus.ACTIVE,
      emailVerifiedAt: new Date(),
    },
  });

  const startDate = new Date('2027-01-18T09:00:00Z');
  const endDate = new Date('2027-03-29T18:00:00Z');

  // Canonical cohorts — one for each official ExtremeSolutions Academy programme
  const cohortDefs: Array<{ code: string; name: string; track: Track }> = [
    {
      code: 'ES-AI-2027-C01',
      name: 'Cohort 01 — AI Software Development',
      track: Track.AI_SOFTWARE_DEVELOPMENT,
    },
    {
      code: 'ES-AA-2027-C01',
      name: 'Cohort 01 — AI Automation',
      track: Track.AI_AUTOMATION,
    },
    {
      code: 'ES-PM-2027-C01',
      name: 'Cohort 01 — Product Management',
      track: Track.PRODUCT_MANAGEMENT,
    },
    {
      code: 'ES-NC-2027-C01',
      name: 'Cohort 01 — No-Code Web Development',
      track: Track.NO_CODE_WEB_DEVELOPMENT,
    },
    {
      code: 'ES-FE-2027-C01',
      name: 'Cohort 01 — Frontend Development',
      track: Track.FRONTEND_WEB_DEVELOPMENT,
    },
    {
      code: 'ES-BE-2027-C01',
      name: 'Cohort 01 — Backend Development',
      track: Track.BACKEND_WEB_DEVELOPMENT,
    },
    {
      code: 'ES-SM-2027-C01',
      name: 'Cohort 01 — Social Media Management',
      track: Track.SOCIAL_MEDIA_MANAGEMENT,
    },
  ];

  const canonicalByTrack = new Map<Track, string>();
  const canonicalCodes = new Set(cohortDefs.map((d) => d.code));

  for (const def of cohortDefs) {
    const cohort = await prisma.cohort.upsert({
      where: { code: def.code },
      update: { name: def.name, track: def.track, isActive: true },
      create: {
        name: def.name,
        code: def.code,
        track: def.track,
        tuitionAmountNgn: 150000,
        startDate,
        endDate,
        isActive: true,
      },
    });
    canonicalByTrack.set(def.track, cohort.id);
  }

  // Safely merge & remove any legacy/duplicate cohorts (e.g. *-2026-JAN, ES-WD-2027-C01)
  const allCohorts = await prisma.cohort.findMany();
  const removedCodes: string[] = [];

  for (const old of allCohorts) {
    if (canonicalCodes.has(old.code)) continue;
    const targetId = canonicalByTrack.get(old.track);
    if (!targetId) continue;

    await prisma.user.updateMany({
      where: { cohortId: old.id },
      data: { cohortId: targetId },
    });
    await prisma.transaction.updateMany({
      where: { cohortId: old.id },
      data: { cohortId: targetId },
    });
    await prisma.specialPaymentRequest.updateMany({
      where: { cohortId: old.id },
      data: { cohortId: targetId },
    });
    await prisma.assessment.updateMany({
      where: { cohortId: old.id },
      data: { cohortId: targetId },
    });
    await prisma.announcement.updateMany({
      where: { cohortId: old.id },
      data: { cohortId: targetId },
    });
    await prisma.certificate.updateMany({
      where: { cohortId: old.id },
      data: { cohortId: targetId },
    });

    // Migrate tutor assignments safely without duplicate constraint collision
    const oldTutorLinks = await prisma.tutorCohortAssignment.findMany({
      where: { cohortId: old.id },
    });
    for (const link of oldTutorLinks) {
      await prisma.tutorCohortAssignment.upsert({
        where: { tutorId_cohortId: { tutorId: link.tutorId, cohortId: targetId } },
        update: {},
        create: { tutorId: link.tutorId, cohortId: targetId },
      });
    }
    await prisma.tutorCohortAssignment.deleteMany({ where: { cohortId: old.id } });

    // Migrate modules that don't collide on weekNumber
    const oldModules = await prisma.module.findMany({ where: { cohortId: old.id } });
    for (const m of oldModules) {
      const collision = await prisma.module.findUnique({
        where: { cohortId_weekNumber: { cohortId: targetId, weekNumber: m.weekNumber } },
      });
      if (!collision) {
        await prisma.module.update({ where: { id: m.id }, data: { cohortId: targetId } });
      }
    }

    await prisma.cohort.delete({ where: { id: old.id } });
    removedCodes.push(old.code);
  }

  console.log('Production seed & cohort cleanup complete (6 canonical cohorts):', {
    adminEmail: admin.email,
    activeCohorts: cohortDefs.map((c) => c.code),
    removedDuplicates: removedCodes,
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
