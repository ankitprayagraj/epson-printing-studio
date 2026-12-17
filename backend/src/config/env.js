import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  EPSON_CLIENT_ID: z.string().trim().min(1, 'EPSON_CLIENT_ID is required'),
  EPSON_CLIENT_SECRET: z.string().trim().min(1, 'EPSON_CLIENT_SECRET is required'),
  EPSON_API_KEY: z.string().trim().min(1, 'EPSON_API_KEY is required'),
  EPSON_API_BASE_URL: z
    .string()
    .trim()
    .url()
    .default('https://api.epsonconnect.com/api/2')
    .transform((url) => url.replace(/\/+$/, '')),
  EPSON_AUTH_BASE_URL: z
    .string()
    .trim()
    .url()
    .default('https://auth.epsonconnect.com/auth')
    .transform((url) => url.replace(/\/+$/, '')),
  EPSON_REDIRECT_URI: z
    .string()
    .trim()
    .url()
    .optional(),
  EPSON_TOKEN_STORE_PATH: z.string().trim().default('.tokens.json'),
  EPSON_REQUEST_TIMEOUT_MS: z.coerce.number().int().min(1000).max(120000).default(30000),
  FRONTEND_URL: z.string().trim().url().optional()
});

/**
 * Parse and validate runtime environment configuration.
 * @param {Record<string, string | undefined>} rawEnv
 */
export function parseEnvConfig(rawEnv = process.env) {
  const parsed = envSchema.safeParse(rawEnv);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${issues}`);
  }

  return Object.freeze({
    port: parsed.data.PORT,
    nodeEnv: parsed.data.NODE_ENV,
    epsonClientId: parsed.data.EPSON_CLIENT_ID,
    epsonClientSecret: parsed.data.EPSON_CLIENT_SECRET,
    epsonApiKey: parsed.data.EPSON_API_KEY,
    epsonApiBaseUrl: parsed.data.EPSON_API_BASE_URL,
    epsonAuthBaseUrl: parsed.data.EPSON_AUTH_BASE_URL,
    epsonRedirectUri:
      parsed.data.EPSON_REDIRECT_URI ||
      (parsed.data.NODE_ENV === 'production'
        ? 'https://epson-printing-studio.onrender.com/api/auth/callback'
        : 'http://localhost:3000/api/auth/callback'),
    epsonTokenStorePath: parsed.data.EPSON_TOKEN_STORE_PATH,
    epsonRequestTimeoutMs: parsed.data.EPSON_REQUEST_TIMEOUT_MS,
    frontendUrl:
      parsed.data.FRONTEND_URL ||
      (parsed.data.NODE_ENV === 'production'
        ? 'https://epson-printing-studio-1.onrender.com'
        : 'http://localhost:3001')
  });
}

let cachedEnvConfig = null;

/**
 * Return validated configuration singleton (lazy-evaluated for testability).
 */
export function getEnvConfig() {
  if (!cachedEnvConfig) {
    cachedEnvConfig = parseEnvConfig(process.env);
  }
  return cachedEnvConfig;
}

/**
 * Override or clear cached config (primarily for isolated tests).
 * @param {ReturnType<typeof parseEnvConfig> | null} nextConfig
 */
export function resetEnvConfigCache(nextConfig = null) {
  cachedEnvConfig = nextConfig;
}
