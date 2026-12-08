import { createFactory } from 'hono/factory'
import type { RequestIdVariables } from 'hono/request-id'
import type { UserRecord } from '@/models/user.js'

export type AppEnv = { Variables: RequestIdVariables & { user: UserRecord } }
export const { defineHandler, defineMiddleware } = createFactory<AppEnv>()
