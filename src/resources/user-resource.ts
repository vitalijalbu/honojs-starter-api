import type { UserRecord } from '@/models/user.js'
import { createResource } from '@/support/resource.js'

export const UserResource = createResource((user: UserRecord) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  role: user.role,
  createdAt: user.createdAt.toISOString(),
  updatedAt: user.updatedAt.toISOString(),
}))
