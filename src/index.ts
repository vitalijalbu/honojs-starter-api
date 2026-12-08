import { serve } from '@hono/node-server'
import app from '@/app.js'
import { env } from '@/config/env.js'
import { closeDatabase } from '@/database/index.js'

const server = serve({
  fetch: app.fetch,
  hostname: env.HOST,
  port: env.PORT,
}, (info) => {
  console.log(`${env.APP_NAME} is running on http://${env.HOST}:${info.port}`)
})

let shuttingDown = false
function shutdown() {
  if (shuttingDown) return
  shuttingDown = true
  const timeout = setTimeout(() => process.exit(1), 10_000)
  timeout.unref()
  server.close(async () => {
    try { await closeDatabase() } catch { process.exitCode = 1 }
    clearTimeout(timeout)
  })
}
process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
