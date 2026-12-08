import { eq } from 'drizzle-orm'
import { UserRole } from '@/enums/user-role.js'
import { db } from '@/database/index.js'
import { users } from '@/database/schema.js'
import { ApiError } from '@/support/api-error.js'
import { defineMiddleware } from '@/support/factory.js'
import { verifyAccessToken } from '@/support/jwt.js'
import type { UserRecord } from '@/models/user.js'

export const requireAuth = defineMiddleware(async (c, next) => {
  const match = /^Bearer ([^\s]+)$/i.exec(c.req.header('Authorization') ?? '')
  if (!match) throw new ApiError(401, 'UNAUTHENTICATED', 'A Bearer access token is required.')
  let userId: number
  try { userId = await verifyAccessToken(match[1]) }
  catch { throw new ApiError(401, 'UNAUTHENTICATED', 'The access token is invalid or expired.') }
  const user = await db.query.users.findFirst({ where: eq(users.id, userId) })
  if (!user || !user.passwordHash) throw new ApiError(401, 'UNAUTHENTICATED', 'The account is no longer available.')
  c.set('user', user)
  c.header('Cache-Control', 'no-store')
  await next()
})

export function authorizeOwner(user: UserRecord, ownerId: number) {
  if (user.role !== UserRole.Admin && user.id !== ownerId) {
    throw new ApiError(403, 'FORBIDDEN', 'You cannot access this resource.')
  }
}

export function authorizeAdmin(user: UserRecord) {
  if (user.role !== UserRole.Admin) throw new ApiError(403, 'FORBIDDEN', 'Administrator access is required.')
}
