// Secrets and optional settings `wrangler types` cannot see in wrangler.jsonc.
// Locally they come from .env.local; in production, `wrangler secret put`.
declare namespace Cloudflare {
	interface Env {
		OPENAI_API_KEY: string;
		OPENAI_MODEL?: string;
		OPENAI_REASONING_EFFORT?: string;
	}
}
