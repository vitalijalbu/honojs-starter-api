import { eq } from 'drizzle-orm'
import { PostStatus } from '@/enums/post-status.js'
import { env } from '@/config/env.js'
import { closeDatabase, db } from '@/database/index.js'
import { posts, users } from '@/database/schema.js'

try {
  if (env.NODE_ENV === 'production') throw new Error('Demo seeding is disabled in production.')
  await db.transaction(async (tx) => {
    await tx.insert(users).values({ name: 'Demo User', email: 'demo@example.com' })
      .onDuplicateKeyUpdate({ set: { email: 'demo@example.com' } })
    const [user] = await tx.select().from(users).where(eq(users.email, 'demo@example.com'))
    await tx.insert(posts).values({ userId: user.id, title: 'Hello Hono', slug: 'hello-hono', body: 'Your first REST API post.', status: PostStatus.Published })
      .onDuplicateKeyUpdate({ set: { slug: 'hello-hono' } })
  })
  console.log('Demo data is ready (existing records preserved).')
} finally {
  await closeDatabase()
}
