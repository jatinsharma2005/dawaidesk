import 'dotenv/config';
import { z } from 'zod';

const booleanString = z
  .enum(['true', 'false'])
  .transform((v) => v === 'true');

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  MONGODB_URI: z.string().min(1).default('mongodb://127.0.0.1:27017/dawaidesk'),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters long'),
  JWT_EXPIRES_IN: z.string().default('8h'),
  COOKIE_NAME: z.string().default('dd_session'),
  COOKIE_SECURE: booleanString.optional(),
  CORS_ORIGINS: z.string().default('http://localhost:3000'),
  TRUST_PROXY: z.string().default('loopback'),
  PUBLIC_SITE_URL: z.string().url().optional().or(z.literal('').transform(() => undefined)),
  STORAGE_DRIVER: z.enum(['local', 'cloudinary']).default('local'),
  STORAGE_DIR: z.string().default('./storage'),
  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  RATE_LIMIT_ENABLED: booleanString.default('true'),
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  // Fail fast with a readable message; never print secret values.
  const issues = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n');
  console.error(`Invalid environment configuration:\n${issues}`);
  process.exit(1);
}

const data = parsed.data;

if (data.NODE_ENV === 'production') {
  if (/replace-with|changeme|secret-of-at-least/i.test(data.JWT_SECRET)) {
    console.error('Refusing to start: JWT_SECRET still contains the example placeholder.');
    process.exit(1);
  }
  if (data.STORAGE_DRIVER === 'cloudinary' && !(data.CLOUDINARY_CLOUD_NAME && data.CLOUDINARY_API_KEY && data.CLOUDINARY_API_SECRET)) {
    console.error('Refusing to start: Cloudinary storage selected but credentials are missing.');
    process.exit(1);
  }
}

export const env = {
  ...data,
  isProduction: data.NODE_ENV === 'production',
  isTest: data.NODE_ENV === 'test',
  cookieSecure: data.COOKIE_SECURE ?? data.NODE_ENV === 'production',
  corsOrigins: data.CORS_ORIGINS.split(',').map((o) => o.trim()).filter(Boolean),
};

export type Env = typeof env;
