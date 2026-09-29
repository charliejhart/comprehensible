import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { drizzle } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";
import type { Db } from "./client.server";
import * as schema from "./schema";

/**
 * A throwaway SQLite database for tests, migrated like D1. libsql speaks the
 * same SQL and has the same async and batch API, so it stands in for D1.
 */
export async function createTestDb(): Promise<Db> {
	const file = join(mkdtempSync(join(tmpdir(), "leer-")), "test.db");
	const db = drizzle({ connection: { url: `file:${file}` }, schema });
	await migrate(db, { migrationsFolder: "drizzle" });
	return db as unknown as Db;
}
