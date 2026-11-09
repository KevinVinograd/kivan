/**
 * One Postgres for the whole run. Migrations run once into `hold_template`; every test
 * file then recreates `hold` from it (see test-db.ts) instead of starting its own
 * container and running `prisma migrate deploy` again.
 */
import { execSync } from 'node:child_process';
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import type { TestProject } from 'vitest/node';

let container: StartedPostgreSqlContainer | undefined;

export async function setup(project: TestProject): Promise<void> {
  container = await new PostgreSqlContainer('postgres:16-alpine')
    // Base descartable: sin fsync y en memoria (tests más rápidos). pg_stat_statements has to be
    // preloaded at server start for monthly-fee-scale.test.ts, which counts statements.
    .withCommand([
      'postgres',
      '-c', 'fsync=off',
      '-c', 'synchronous_commit=off',
      '-c', 'full_page_writes=off',
      '-c', 'shared_preload_libraries=pg_stat_statements',
    ])
    .withTmpFs({ '/var/lib/postgresql/data': 'rw' })
    .withDatabase('hold_template')
    .withUsername('owner')
    .withPassword('owner')
    .start();
  execSync('pnpm --filter @hold/db exec prisma migrate deploy', {
    env: { ...process.env, DATABASE_URL: container.getConnectionUri() },
    stdio: 'pipe',
  });
  project.provide('pgTemplateUrl', container.getConnectionUri());
}

export async function teardown(): Promise<void> {
  await container?.stop();
}

declare module 'vitest' {
  export interface ProvidedContext {
    pgTemplateUrl: string;
  }
}
