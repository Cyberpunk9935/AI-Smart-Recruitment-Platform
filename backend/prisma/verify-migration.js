const { PrismaClient } = require('@prisma/client');
const path = require('path');

const prisma = new PrismaClient({
  datasources: {
    db: {
      url: 'file:C:/Users/ASUS/AppData/Local/Claude/scratchpad/task0-migration-work/dev.db.temp'
    }
  }
});

async function main() {
  console.log('Verifying migrated database...');
  const userCount = await prisma.user.count();
  const candidateCount = await prisma.candidate.count();
  const jobCount = await prisma.job.count();
  const recruiterCount = await prisma.recruiter.count();
  const auditLogCount = await prisma.auditLog.count();

  console.log('Users count:', userCount);
  console.log('Candidates count:', candidateCount);
  console.log('Jobs count:', jobCount);
  console.log('Recruiters count:', recruiterCount);
  console.log('AuditLogs count:', auditLogCount);

  // Test creating a recruiter linked to a user
  const sampleUser = await prisma.user.findFirst();
  if (sampleUser) {
    console.log('Sample user found:', sampleUser.email, sampleUser.role);
    try {
      const recruiter = await prisma.recruiter.create({
        data: {
          userId: sampleUser.id
        }
      });
      console.log('Successfully created recruiter for user:', recruiter.id);
    } catch (e) {
      console.log('Recruiter creation note (might already exist):', e.message);
    }
  }

  await prisma.$disconnect();
}

main().catch(async (e) => {
  console.error(e);
  await prisma.$disconnect();
  process.exit(1);
});
