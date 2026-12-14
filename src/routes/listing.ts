import { Hono } from 'hono'
import * as controller from '@/controllers/listing-controller.js'
import type { AppEnv } from '@/support/factory.js'

// Public and read-only: mounted before requireAuth in routes/api.ts.
// Writes stay in the motormarket Laravel app, which owns this table.
export const listingRoutes = new Hono<AppEnv>()
  .get('/', controller.index)
  .get('/:id', controller.show)
