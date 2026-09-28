import Database from "better-sqlite3";
import {
	type BetterSQLite3Database,
	drizzle,
} from "drizzle-orm/better-sqlite3";
import * as schema from "./schema";

export type Db = BetterSQLite3Database<typeof schema>;
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
/** Either the database or an open transaction. */
export type Queryable = Db | Tx;

export function createDb(url: string): Db {
	const sqlite = new Database(url);
	sqlite.pragma("journal_mode = WAL");
	sqlite.pragma("foreign_keys = ON");
	return drizzle(sqlite, { schema });
}

let shared: Db | undefined;

/** The app's database, opened on first use so env is read at request time. */
export function db(): Db {
	shared ??= createDb(process.env.DATABASE_URL ?? "dev.db");
	return shared;
}
