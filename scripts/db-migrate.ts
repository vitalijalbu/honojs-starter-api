import { fileURLToPath } from 'node:url'
import mysql from 'mysql2/promise'
import { drizzle } from 'drizzle-orm/mysql2'
import { migrate } from 'drizzle-orm/mysql2/migrator'
import { databaseConfig } from '@/config/database.js'

const connection = await mysql.createConnection(databaseConfig)
try {
  await migrate(drizzle(connection), { migrationsFolder: fileURLToPath(new URL('../src/database/migrations', import.meta.url)) })
  console.log('Migrations completed.')
} finally {
  await connection.end()
}
