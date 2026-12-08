import type { PostRecord } from '@/models/post.js'
import type { UserRecord } from '@/models/user.js'
import { createResource } from '@/support/resource.js'

export const PostResource = createResource((post: PostRecord & { author: UserRecord }) => ({
  id: post.id,
  userId: post.userId,
  title: post.title,
  slug: post.slug,
  body: post.body,
  status: post.status,
  createdAt: post.createdAt.toISOString(),
  updatedAt: post.updatedAt.toISOString(),
  author: { id: post.author.id, name: post.author.name },
}))
