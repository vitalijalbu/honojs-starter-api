import type { AuthService } from '@/services/auth-service.js'
import { UserResource } from '@/resources/user-resource.js'
import { createResource } from '@/support/resource.js'

export const AuthResource = createResource((session: Awaited<ReturnType<typeof AuthService.login>>) => ({
  accessToken: session.accessToken,
  tokenType: 'Bearer' as const,
  expiresIn: session.expiresIn,
  user: UserResource.toArray(session.user),
}))
