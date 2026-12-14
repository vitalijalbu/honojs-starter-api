import { Hono } from 'hono'
import * as users from '@/controllers/user-controller.js'
import * as posts from '@/controllers/post-controller.js'
import * as auth from '@/controllers/auth-controller.js'
import { requireAuth } from '@/middleware/auth.js'
import { listingRoutes } from '@/routes/listing.js'
import type { AppEnv } from '@/support/factory.js'

export const api = new Hono<AppEnv>()
  .get('/posts', posts.publicIndex)
  .get('/posts/:id', posts.publicShow)
  .route('/listings', listingRoutes)
  .use('*', requireAuth)
  .get('/me', auth.me)
  .get('/me/posts', posts.index)
  .get('/me/posts/:id', posts.show)
  .get('/users', users.index)
  .post('/users', users.store)
  .get('/users/:id', users.show)
  .patch('/users/:id', users.update)
  .delete('/users/:id', users.destroy)
  .post('/posts', posts.store)
  .patch('/posts/:id', posts.update)
  .delete('/posts/:id', posts.destroy)
  // <generated-routes>
