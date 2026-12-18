import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  MONGODB_URI: z.string().min(1).default('mongodb://127.0.0.1:27017/clearbill_ai'),
  JWT_SECRET: z.string().min(16).default('dev_secret_change_in_production_12345'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  CLIENT_ORIGIN: z.string().default('http://localhost:5173'),
  PRICE_TOLERANCE_PERCENT: z.coerce.number().min(0).max(100).default(0),
  MATH_TOLERANCE_CENTS: z.coerce.number().int().min(0).default(2),
  AI_PROVIDER: z.enum(['gemini', 'openai', 'groq', 'mock']).default('mock'),
  AI_API_KEY: z.string().optional().default(''),
  AI_MODEL: z.string().optional().default('gemini-2.5-flash'),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
