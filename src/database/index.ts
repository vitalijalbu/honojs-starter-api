import { drizzle } from 'drizzle-orm/mysql2'
import mysql from 'mysql2'
import { databaseConfig } from '@/config/database.js'
import { env } from '@/config/env.js'
import * as schema from '@/database/schema.js'

// Connections are opened lazily, so liveness and validation work even if MySQL is down.
const connectionPool = mysql.createPool({
  ...databaseConfig,
  connectionLimit: env.DB_POOL_SIZE,
  waitForConnections: true,
  queueLimit: 100,
  enableKeepAlive: true,
})

connectionPool.on('connection', (connection) => {
  // Keep SQL timestamps and the driver's UTC serialization in the same timezone.
  connection.query("SET time_zone = '+00:00'", (error) => {
    if (error) connection.destroy()
  })
})

export const pool = connectionPool.promise()

export const db = drizzle(pool, { schema, mode: 'default' })
export const closeDatabase = () => pool.end()
