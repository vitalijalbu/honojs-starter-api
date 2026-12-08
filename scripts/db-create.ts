import mysql from 'mysql2/promise'
import { databaseConfig } from '@/config/database.js'

const { database, ...connectionConfig } = databaseConfig
const connection = await mysql.createConnection(connectionConfig)
try {
  await connection.query(`CREATE DATABASE IF NOT EXISTS \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`)
  console.log(`Database ${database} is ready.`)
} finally {
  await connection.end()
}
