import { defineConfig } from 'drizzle-kit'
import { databaseConfig } from '@/config/database.js'

export default defineConfig({
  dialect: 'mysql',
  schema: './src/database/schema.ts',
  out: './src/database/migrations',
  dbCredentials: databaseConfig,
  strict: true,
})
