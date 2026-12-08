import { eq } from 'drizzle-orm'
import { UserRole } from '@/enums/user-role.js'
import { db } from '@/database/index.js'
import { users } from '@/database/schema.js'
import type { Login, Register } from '@/requests/auth.js'
import { env } from '@/config/env.js'
import { signAccessToken } from '@/support/jwt.js'
import { User } from '@/models/user.js'
import { ApiError } from '@/support/api-error.js'
import { hashPassword, verifyPassword } from '@/support/password.js'

export class AuthService {
  static async register(input: Register) {
    const passwordHash = await hashPassword(input.password)
    const [result] = await db.insert(users).values({
      name: input.name, email: input.email, passwordHash, role: UserRole.User,
    }).$returningId()
    return AuthService.session(await User.findOrFail(result.id))
  }

  static async login(input: Login) {
    const user = await db.query.users.findFirst({ where: eq(users.email, input.email) })
    const valid = await verifyPassword(input.password, user?.passwordHash ?? null)
    if (!user || !valid) throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.')
    return AuthService.session(user)
  }

  private static async session(user: Awaited<ReturnType<typeof User.findOrFail>>) {
    return { user, accessToken: await signAccessToken(user.id), expiresIn: env.JWT_TTL_SECONDS }
  }
}
