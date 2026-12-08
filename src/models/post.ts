import { and, count, desc, eq, getTableColumns } from 'drizzle-orm'
import { db } from '@/database/index.js'
import { posts, users } from '@/database/schema.js'
import type { CreatePost, ListPosts, UpdatePost } from '@/requests/post.js'
import { ApiError } from '@/support/api-error.js'
import { offset, paginated } from '@/support/pagination.js'

export type PostRecord = typeof posts.$inferSelect

export class Post {
  static async paginate(query: ListPosts) {
    const where = and(
      query.user_id ? eq(posts.userId, query.user_id) : undefined,
      query.status ? eq(posts.status, query.status) : undefined,
    )
    const [data, [result]] = await Promise.all([
      db.select({ ...getTableColumns(posts), author: getTableColumns(users) }).from(posts)
        .innerJoin(users, eq(posts.userId, users.id)).where(where)
        .orderBy(desc(posts.id)).limit(query.per_page).offset(offset(query)),
      db.select({ total: count() }).from(posts).where(where),
    ])
    return paginated(data, result.total, query)
  }

  static async findOrFail(id: number) {
    const [post] = await db.select({ ...getTableColumns(posts), author: getTableColumns(users) }).from(posts)
      .innerJoin(users, eq(posts.userId, users.id)).where(eq(posts.id, id)).limit(1)
    if (!post) throw new ApiError(404, 'NOT_FOUND', 'Post not found')
    return post
  }

  static async create(input: CreatePost) {
    const [result] = await db.insert(posts).values(input).$returningId()
    return Post.findOrFail(result.id)
  }

  static async update(id: number, input: UpdatePost) {
    await Post.findOrFail(id)
    await db.update(posts).set({ ...input, updatedAt: new Date() }).where(eq(posts.id, id))
    return Post.findOrFail(id)
  }

  static async delete(id: number) {
    const [result] = await db.delete(posts).where(eq(posts.id, id))
    if (!result.affectedRows) throw new ApiError(404, 'NOT_FOUND', 'Post not found')
  }
}
