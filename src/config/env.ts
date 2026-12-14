import { config } from 'dotenv'
import { z } from 'zod'

config({ quiet: true })

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  APP_NAME: z.string().default('Hono REST Starter'),
  HOST: z.string().default('127.0.0.1'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  CORS_ORIGINS: z.string().default('http://localhost:5173,http://localhost:3000')
    .transform((value) => value.split(',').map((origin) => origin.trim()).filter(Boolean))
    .pipe(z.array(z.url())),
  DB_HOST: z.string().default('127.0.0.1'),
  DB_PORT: z.coerce.number().int().min(1).max(65535).default(3306),
  DB_DATABASE: z.string().regex(/^[a-zA-Z0-9_]+$/).max(64).default('hono_starter'),
  DB_USERNAME: z.string().min(1).default('root'),
  DB_PASSWORD: z.string().default(''),
  DB_POOL_SIZE: z.coerce.number().int().min(1).max(100).default(10),
  JWT_SECRET: z.string().min(32),
  JWT_ISSUER: z.string().min(1).default('hono-rest-starter'),
  JWT_AUDIENCE: z.string().min(1).default('hono-rest-api'),
  JWT_TTL_SECONDS: z.coerce.number().int().min(60).max(86400).default(900),
  // Public URL of the Laravel app's "public" disk, where Spatie media files live as {id}/{file_name}.
  MEDIA_BASE_URL: z.url().default('https://motormarket.test/storage').transform((url) => url.replace(/\/+$/, '')),
})

const result = schema.safeParse(process.env)
if (!result.success) {
  throw new Error(`Invalid environment configuration: ${JSON.stringify(z.flattenError(result.error).fieldErrors)}`)
}

export const env = result.data
