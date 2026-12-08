import { sql } from 'drizzle-orm'
import { timestamp } from 'drizzle-orm/mysql-core'

export const timestamps = () => ({
  createdAt: timestamp('created_at', { mode: 'date', fsp: 3 }).default(sql`CURRENT_TIMESTAMP(3)`).notNull(),
  updatedAt: timestamp('updated_at', { mode: 'date', fsp: 3 }).default(sql`CURRENT_TIMESTAMP(3)`).$onUpdateFn(() => new Date()).notNull(),
})
