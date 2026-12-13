import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';

import { BcryptPasswordHasher } from '../../adapters/security/bcrypt-password-hasher';
import { PrismaUserRepository } from '../../adapters/persistence/prisma-user-repository';
import { SeedAdminUseCase } from '../../application/use-cases/seed-admin.use-case';
import { pgPoolOptions } from '../prisma/pg-pool-options';
import { readAdminSeedEnv } from './admin-seed-env';

/**
 * Composition root of `prisma db seed` (`npm run db:seed`): creates the
 * first admin from `ADMIN_USERNAME` and `ADMIN_PASSWORD` (decision 14) in
 * the database of `DATABASE_URL`.
 * The Prisma CLI loads `.env` (prisma.config.ts) and passes its variables
 * to this process. It prints what it did, never the password, and exits
 * with code 1 when it fails.
 */
async function seed(): Promise<void> {
  const { databaseUrl, databaseConnectTimeoutMs, credentials } =
    readAdminSeedEnv(process.env);
  const client = new PrismaClient({
    adapter: new PrismaPg(pgPoolOptions(databaseUrl, databaseConnectTimeoutMs)),
  });
  try {
    const useCase = new SeedAdminUseCase(
      new PrismaUserRepository(client),
      new BcryptPasswordHasher(),
    );
    const outcome = await useCase.execute(credentials);
    console.log(
      outcome === 'created'
        ? 'The first admin was created.'
        : 'The admin already exists; nothing changed.',
    );
  } finally {
    await client.$disconnect();
  }
}

seed().catch((error: unknown) => {
  console.error(
    `Seeding the first admin failed: ${error instanceof Error ? error.message : String(error)}`,
  );
  process.exitCode = 1;
});
