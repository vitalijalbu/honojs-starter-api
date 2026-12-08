import { z } from 'zod'
import { nonEmptyPatch } from '@/requests/common.js'

export const storeUserRequest = z.strictObject({
  name: z.string().trim().min(1).max(100),
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
})
export const updateUserRequest = storeUserRequest.partial().refine(nonEmptyPatch, 'Provide at least one field')
export type CreateUser = z.output<typeof storeUserRequest>
export type UpdateUser = z.output<typeof updateUserRequest>
