import 'dotenv/config';
import { prisma } from '../lib/prisma';
import { seedDatabase } from '../services/seed.service';

async function main(): Promise<void> {
  const result = await seedDatabase(process.env);
  console.log(
    `Seed complete: admin=${result.admin.email} (${result.adminCreated ? 'created' : 'existing'}), ` +
      `eventsCreated=${result.eventsCreated}/${result.totalSampleEvents}`,
  );
}

void main()
  .catch((err: unknown) => {
    console.error('Database seed failed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
