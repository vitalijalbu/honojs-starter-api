import { Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { cors } from 'hono/cors'
import { logger } from 'hono/logger'
import { requestId } from 'hono/request-id'
import { secureHeaders } from 'hono/secure-headers'
import { env } from '@/config/env.js'
import { pool } from '@/database/index.js'
import { errorHandler } from '@/middleware/error-handler.js'
import { api } from '@/routes/api.js'
import { ApiError } from '@/support/api-error.js'
import { authRoutes } from '@/routes/auth.js'
import type { AppEnv } from '@/support/factory.js'

const app = new Hono<AppEnv>()
app.use('*', requestId(), secureHeaders())
if (env.NODE_ENV !== 'test') app.use('*', logger())
app.use('/api/*', cors({
  origin: env.CORS_ORIGINS,
  allowMethods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
  allowHeaders: ['Content-Type', 'Authorization', 'X-Request-Id'],
  exposeHeaders: ['X-Request-Id', 'Location'],
}))
app.use('/api/*', bodyLimit({
  maxSize: 1024 * 1024,
  onError: () => { throw new ApiError(413, 'PAYLOAD_TOO_LARGE', 'Request body exceeds 1 MiB.') },
}))
app.onError(errorHandler)
app.notFound((c) => c.json({ error: { code: 'NOT_FOUND', message: 'Route not found' }, requestId: c.get('requestId') }, 404))
app.get('/', (c) => c.json({ name: env.APP_NAME, api: '/api', health: '/health', readiness: '/health/ready' }))
app.get('/health', (c) => c.json({ status: 'ok' }))
app.get('/health/ready', async (c) => {
  try {
    await pool.query('SELECT 1')
    return c.json({ status: 'ok', database: 'connected' })
  } catch {
    throw new ApiError(503, 'DATABASE_UNAVAILABLE', 'Database temporarily unavailable.')
  }
})
app.route('/api/auth', authRoutes)
app.route('/api/v1/auth', authRoutes)
app.route('/api', api)
app.route('/api/v1', api)

export default app
export type AppType = typeof api
