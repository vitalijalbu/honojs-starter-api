import { z } from 'zod'
import { PostStatus } from '@/enums/post-status.js'
import { id, nonEmptyPatch, paginationQuery } from '@/requests/common.js'

export const storePostRequest = z.strictObject({
  userId: id,
  title: z.string().trim().min(1).max(200),
  slug: z.string().trim().min(1).max(200).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  body: z.string().trim().min(1).max(15_000),
  status: z.enum(PostStatus).default(PostStatus.Draft),
})
export const updatePostRequest = storePostRequest.omit({ status: true })
  .extend({ status: z.enum(PostStatus) }).partial()
  .refine(nonEmptyPatch, 'Provide at least one field')
export const postListQuery = paginationQuery.extend({
  user_id: z.string().regex(/^[1-9]\d*$/).transform(Number).pipe(id).optional(),
  status: z.enum(PostStatus).optional(),
})
export type CreatePost = z.output<typeof storePostRequest>
export type UpdatePost = z.output<typeof updatePostRequest>
export type ListPosts = z.output<typeof postListQuery>
