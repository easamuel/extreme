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
    },
  });

  const startDate = new Date('2027-01-18T09:00:00Z');
  const endDate = new Date('2027-03-29T18:00:00Z');

  const cohortDefs = [
    {
      code: 'ES-WD-2027-C01',
      name: 'Cohort 01 — Full-Stack Web Engineering',
      track: Track.BACKEND_WEB_DEVELOPMENT,
    },
    {
      code: 'ES-FE-2027-C01',
      name: 'Cohort 01 — Frontend Web Development',
      track: Track.FRONTEND_WEB_DEVELOPMENT,
    },
    {
      code: 'ES-PM-2027-C01',
      name: 'Cohort 01 — Commercial Product Management',
      track: Track.PRODUCT_MANAGEMENT,
    },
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
      code: 'ES-NC-2027-C01',
      name: 'Cohort 01 — No-Code Web Development',
      track: Track.NO_CODE_WEB_DEVELOPMENT,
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
      },
    });
    cohorts.push(cohort);
  }

  console.log('Production seed complete (zero demo accounts):', {
    adminEmail: admin.email,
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
