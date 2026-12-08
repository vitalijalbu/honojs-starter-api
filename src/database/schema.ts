import { relations } from 'drizzle-orm'
import { index, int, mysqlEnum, mysqlTable, text, varchar } from 'drizzle-orm/mysql-core'
import { timestamps } from '@/database/columns.js'
import { PostStatus, postStatusValues } from '@/enums/post-status.js'
import { UserRole, userRoleValues } from '@/enums/user-role.js'

export const users = mysqlTable('users', {
  id: int('id', { unsigned: true }).primaryKey().autoincrement(),
  name: varchar('name', { length: 100 }).notNull(),
  email: varchar('email', { length: 254 }).notNull().unique(),
  passwordHash: varchar('password_hash', { length: 255 }),
  role: mysqlEnum('role', userRoleValues).default(UserRole.User).notNull(),
  ...timestamps(),
})

export const posts = mysqlTable('posts', {
  id: int('id', { unsigned: true }).primaryKey().autoincrement(),
  userId: int('user_id', { unsigned: true }).notNull().references(() => users.id, { onDelete: 'restrict' }),
  title: varchar('title', { length: 200 }).notNull(),
  slug: varchar('slug', { length: 200 }).notNull().unique(),
  body: text('body').notNull(),
  status: mysqlEnum('status', postStatusValues).default(PostStatus.Draft).notNull(),
  ...timestamps(),
}, (table) => [index('posts_user_id_idx').on(table.userId)])

export const usersRelations = relations(users, ({ many }) => ({ posts: many(posts) }))
export const postsRelations = relations(posts, ({ one }) => ({
  author: one(users, { fields: [posts.userId], references: [users.id] }),
}))
