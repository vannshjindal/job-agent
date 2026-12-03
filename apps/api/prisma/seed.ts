import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// Creates the single empty profile. Fill it by uploading your resume in the app.
async function main() {
  await prisma.userProfile.upsert({ where: { id: 1 }, update: {}, create: { id: 1, preferences: { create: {} } } });
  await prisma.appSettings.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });
}

main().finally(() => prisma.$disconnect());
