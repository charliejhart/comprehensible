import type { BatchItem } from "drizzle-orm/batch";
import { drizzle } from "drizzle-orm/d1";
import * as schema from "./schema";

export type Statement = BatchItem<"sqlite">;

export function createDb(d1: D1Database) {
	return drizzle(d1, { schema });
}

export type Db = ReturnType<typeof createDb>;

/** Runs statements atomically; D1 has batches rather than transactions. */
export async function runBatch(db: Db, statements: Statement[]) {
	const [first, ...rest] = statements;
	if (first) await db.batch([first, ...rest]);
}

/** D1 binds at most 100 parameters, so long `IN` lists are split. */
export async function inChunks<T, R>(
	items: readonly T[],
	query: (chunk: T[]) => Promise<R[]>,
	size = 90,
): Promise<R[]> {
	const results: R[] = [];
	for (let i = 0; i < items.length; i += size) {
		results.push(...(await query(items.slice(i, i + size))));
	}
	return results;
}
