import { env } from '@/config/env.js'

export const databaseConfig = {
  host: env.DB_HOST,
  port: env.DB_PORT,
  database: env.DB_DATABASE,
  user: env.DB_USERNAME,
  password: env.DB_PASSWORD,
  charset: 'utf8mb4',
  timezone: 'Z',
  connectTimeout: 5_000,
}
