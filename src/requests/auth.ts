import { z } from 'zod'
import { storeUserRequest } from '@/requests/user.js'

export const registerRequest = storeUserRequest.extend({
  password: z.string().min(12).max(128),
})
export const loginRequest = z.strictObject({
  email: storeUserRequest.shape.email,
  password: z.string().min(1).max(128),
})
export type Register = z.output<typeof registerRequest>
export type Login = z.output<typeof loginRequest>
