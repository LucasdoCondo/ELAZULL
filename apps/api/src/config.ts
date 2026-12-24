import { z } from 'zod';

/**
 * Configuration validated at boot (rule: the app must not start with missing
 * required variables). Never log any of these values.
 */
const envSchema = z.object({
  DATABASE_URL: z.string().url().or(z.string().startsWith('postgresql://')),
  API_PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  API_HOST: z.string().default('0.0.0.0'),
  CORS_ORIGINS: z.string().default('http://localhost:5173'),
  JWT_SECRET: z.string().min(32),
  ZKOOL_GRAPHQL_URL: z.string().url(),
  ZKOOL_WS_URL: z.string().startsWith('ws'),
  ZKOOL_ALLOW_UNAUTHENTICATED: z.enum(['true', 'false']).default('true'),
  ZKOOL_MERCHANT_ACCOUNT_ID: z.coerce.number().int().positive(),
  NEAR_INTENTS_BASE_URL: z.string().url().default('https://1click.chaindefuser.com'),
  NEAR_INTENTS_API_KEY: z.string().optional(),
  NEAR_INTENTS_DRY_RUN: z.coerce.boolean().default(false),
});

export type AppConfig = z.infer<typeof envSchema>;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const parsed = envSchema.safeParse(env);
  if (!parsed.success) {
    const missing = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`invalid configuration — refusing to start: ${missing}`);
  }
  return parsed.data;
}
