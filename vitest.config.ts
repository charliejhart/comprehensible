import { defineConfig } from "vitest/config";

// Kept apart from vite.config.ts so tests do not boot the app's plugins.
export default defineConfig({
	resolve: { tsconfigPaths: true },
	test: { include: ["src/**/*.test.ts", "scripts/**/*.test.ts"] },
});
