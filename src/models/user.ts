import { count, desc, eq } from 'drizzle-orm'
import { db } from '@/database/index.js'
import { users } from '@/database/schema.js'
import type { CreateUser, UpdateUser } from '@/requests/user.js'
import { ApiError } from '@/support/api-error.js'
import { offset, paginated, type Pagination } from '@/support/pagination.js'

export type UserRecord = typeof users.$inferSelect

export class User {
  static async paginate(query: Pagination, onlyUserId?: number) {
    const where = onlyUserId === undefined ? undefined : eq(users.id, onlyUserId)
    const [data, [result]] = await Promise.all([
      db.select().from(users).where(where).orderBy(desc(users.id)).limit(query.per_page).offset(offset(query)),
      db.select({ total: count() }).from(users).where(where),
    ])
    return paginated(data, result.total, query)
  }

  static async findOrFail(id: number) {
    const user = await db.query.users.findFirst({ where: eq(users.id, id) })
    if (!user) throw new ApiError(404, 'NOT_FOUND', 'User not found')
    return user
  }

  static async create(input: CreateUser) {
    const [result] = await db.insert(users).values(input).$returningId()
    return User.findOrFail(result.id)
  }

  static async update(id: number, input: UpdateUser) {
    await User.findOrFail(id)
    await db.update(users).set({ ...input, updatedAt: new Date() }).where(eq(users.id, id))
    return User.findOrFail(id)
  }

  static async delete(id: number) {
    const [result] = await db.delete(users).where(eq(users.id, id))
    if (!result.affectedRows) throw new ApiError(404, 'NOT_FOUND', 'User not found')
  }
}
