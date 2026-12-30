import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().min(1).default('postgresql://postgres:postgres@localhost:5432/es_academy'),

  // Auth & Security
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters').default('dev_only_jwt_secret_change_immediately_in_production_32chars'),
  JWT_REFRESH_SECRET: z.string().min(32, 'JWT_REFRESH_SECRET must be at least 32 characters').default('dev_only_refresh_secret_change_immediately_in_production_32c'),
  ACCESS_TOKEN_TTL_MINUTES: z.coerce.number().int().positive().default(15),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(7),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  APP_URL: z.string().url().default('https://academy.extremesolutions.com.ng'),
  COOKIE_DOMAIN: z.string().optional(),

  // Monnify by Moniepoint
  MONNIFY_API_KEY: z.string().default(''),
  MONNIFY_SECRET_KEY: z.string().default(''),
  MONNIFY_CONTRACT_CODE: z.string().default(''),
  MONNIFY_BASE_URL: z.string().url().default('https://sandbox.monnify.com'),

  // Flutterwave (v3 Standard)
  FLUTTERWAVE_PUBLIC_KEY: z.string().default(''),
  FLUTTERWAVE_SECRET_KEY: z.string().default(''),
  FLUTTERWAVE_WEBHOOK_HASH: z.string().default(''),

  TUITION_AMOUNT_NGN: z.coerce.number().int().positive().default(150000),

  // Transactional Email (SMTP)
  SMTP_HOST: z.string().default(''),
  SMTP_PORT: z.coerce.number().int().default(587),
  SMTP_SECURE: z.coerce.boolean().default(false),
  SMTP_USER: z.string().default(''),
  SMTP_PASS: z.string().default(''),
  SMTP_FROM_NAME: z.string().default('ExtremeSolutions Academy'),
  SMTP_FROM_EMAIL: z.string().email().default('academy@extremesolutions.com.ng'),

  // WhatsApp Cloud API (Optional — falls back to wa.me deep-link)
  WHATSAPP_PHONE_NUMBER_ID: z.string().default(''),
  WHATSAPP_ACCESS_TOKEN: z.string().default(''),
  WHATSAPP_API_VERSION: z.string().default('v21.0'),

  // AI Assistant (Compatible with xAI Grok & Groq OpenAI-compatible APIs)
  AI_API_URL: z.string().url().default('https://api.x.ai/v1/chat/completions'),
  AI_API_KEY: z.string().default(''),
  GROQ_API_KEY: z.string().default(''),
  GROK_API_KEY: z.string().default(''),
  AI_MODEL: z.string().default('grok-2-latest'),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
export const isProduction = env.NODE_ENV === 'production';
