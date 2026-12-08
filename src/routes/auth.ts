import { Hono } from 'hono'
import * as auth from '@/controllers/auth-controller.js'
import { requireAuth } from '@/middleware/auth.js'
import type { AppEnv } from '@/support/factory.js'

export const authRoutes = new Hono<AppEnv>()
  .use('*', async (c, next) => { c.header('Cache-Control', 'no-store'); await next() })
  .post('/register', auth.register)
  .post('/login', auth.login)
  .get('/me', requireAuth, auth.me)
