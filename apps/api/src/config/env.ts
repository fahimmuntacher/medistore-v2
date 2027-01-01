import { z } from "zod";

const optionalString = z
  .string()
  .optional()
  .transform((v) => (v?.trim() ? v.trim() : undefined));

/** Matches docker-compose.yml, so local development works without setting it. */
const DEV_AI_SERVICE_TOKEN = "medistore-dev-service-token";

export const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace"]).default("info"),
    API_PORT: z.coerce.number().int().positive().default(4000),
    DATABASE_URL: z.url(),

    /** Public web origin; the browser reaches the API (and auth) through its /api rewrite. */
    WEB_URL: z.url().default("http://localhost:3100"),
    BETTER_AUTH_SECRET: z.string().min(32, "Generate one with `openssl rand -base64 32`"),
    GOOGLE_CLIENT_ID: optionalString,
    GOOGLE_CLIENT_SECRET: optionalString,

    S3_ENDPOINT: z.url(),
    S3_REGION: z.string().default("us-east-1"),
    S3_ACCESS_KEY_ID: z.string().min(1),
    S3_SECRET_ACCESS_KEY: z.string().min(1),
    S3_PUBLIC_BUCKET: z.string().min(3),
    S3_PRIVATE_BUCKET: z.string().min(3),
    /** Base URL that public-bucket objects are served from (no trailing slash). */
    S3_PUBLIC_URL: z.url().transform((v) => v.replace(/\/+$/, "")),

    SMTP_HOST: z.string().default("localhost"),
    SMTP_PORT: z.coerce.number().int().positive().default(1025),
    SMTP_USER: optionalString,
    SMTP_PASSWORD: optionalString,
    MAIL_FROM: z.string().default("MediStore <no-reply@medistore.local>"),

    /** The prescription reader (apps/ai). */
    AI_SERVICE_URL: z.url().default("http://localhost:8100"),
    AI_SERVICE_TOKEN: z.string().min(16).default(DEV_AI_SERVICE_TOKEN),
  })
  .refine((env) => env.NODE_ENV !== "production" || env.AI_SERVICE_TOKEN !== DEV_AI_SERVICE_TOKEN, {
    message: "Set your own token in production",
    path: ["AI_SERVICE_TOKEN"],
  });

export type Env = z.infer<typeof envSchema>;

export function validateEnv(raw: Record<string, unknown>): Env {
  const result = envSchema.safeParse(raw);
  if (!result.success) {
    throw new Error(`Invalid environment variables:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}
