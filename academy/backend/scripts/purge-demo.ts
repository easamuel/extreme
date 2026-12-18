import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const demoEmails = [
    'student@extremesolutions.com.ng',
    'pending@extremesolutions.com.ng',
  ];

  const demoRefs = [
    'ES-ACAD-DEMO-PAID-001',
    'ES-ACAD-DEMO-PENDING-002',
  ];

  const demoCerts = [
    'ES-WD-2026-001',
    'ES-AI-2026-001',
  ];

  const deletedCerts = await prisma.certificate.deleteMany({
    where: { serialNumber: { in: demoCerts } },
  });

  const deletedTx = await prisma.transaction.deleteMany({
    where: { paymentReference: { in: demoRefs } },
  });

  const deletedUsers = await prisma.user.deleteMany({
    where: { email: { in: demoEmails } },
  });

  console.log('Demo purge complete:', {
    deletedUsers: deletedUsers.count,
    deletedTransactions: deletedTx.count,
    deletedCertificates: deletedCerts.count,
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
