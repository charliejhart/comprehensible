import { defineConfig } from "drizzle-kit";

// Generates the SQL migrations in drizzle/, which wrangler applies to D1.
export default defineConfig({
	out: "./drizzle",
	schema: "./src/db/schema.ts",
	dialect: "sqlite",
});
