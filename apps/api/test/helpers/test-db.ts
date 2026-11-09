import { Client } from 'pg';
import { inject } from 'vitest';

/** What a test file needs from its database: the owner URL. Stand-in for the old per-file container. */
export interface TestDb {
  getConnectionUri(): string;
  stop(): Promise<void>;
}

/**
 * A fresh, migrated `hold` database copied from the run's template (global-db.ts). Files run
 * one at a time, so each drops the previous file's `hold` and the cluster-wide `hold_app` role,
 * which the files create themselves.
 */
export async function startTestDb(): Promise<TestDb> {
  const templateUrl = inject('pgTemplateUrl');
  const admin = new Client({ connectionString: withDatabase(templateUrl, 'postgres') });
  await admin.connect();
  try {
    await admin.query('DROP DATABASE IF EXISTS hold WITH (FORCE)');
    await admin.query('DROP ROLE IF EXISTS hold_app');
    await admin.query('CREATE DATABASE hold TEMPLATE hold_template');
  } finally {
    await admin.end();
  }
  const url = withDatabase(templateUrl, 'hold');
  return { getConnectionUri: () => url, stop: async () => {} };
}

function withDatabase(url: string, database: string): string {
  const parsed = new URL(url);
  parsed.pathname = `/${database}`;
  return parsed.toString();
}
