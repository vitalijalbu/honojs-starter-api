import { defineHandler } from '@/support/factory.js'
import { UserRole } from '@/enums/user-role.js'
import { PostStatus } from '@/enums/post-status.js'
import { ApiError } from '@/support/api-error.js'
import { authorizeOwner } from '@/middleware/auth.js'
import { Post } from '@/models/post.js'
import { PostResource } from '@/resources/post-resource.js'
import { idParams } from '@/requests/common.js'
import { postListQuery, storePostRequest, updatePostRequest } from '@/requests/post.js'

export const publicIndex = defineHandler({ query: (value) => postListQuery.parse(value) })(
  async (_c, { query }) => PostResource.collection(await Post.paginate({ ...query, status: PostStatus.Published })),
)
export const publicShow = defineHandler({ param: (value) => idParams.parse(value) })(
  async (_c, { param }) => {
    const post = await Post.findOrFail(param.id)
    if (post.status !== PostStatus.Published) throw new ApiError(404, 'NOT_FOUND', 'Post not found')
    return PostResource.make(post)
  },
)

export const index = defineHandler({ query: (value) => postListQuery.parse(value) })(
  async (c, { query }) => {
    const user = c.get('user')
    if (query.user_id) authorizeOwner(user, query.user_id)
    return PostResource.collection(await Post.paginate({
      ...query, user_id: user.role === UserRole.Admin ? query.user_id : user.id,
    }))
  },
)
export const show = defineHandler({ param: (value) => idParams.parse(value) })(
  async (c, { param }) => {
    const post = await Post.findOrFail(param.id)
    authorizeOwner(c.get('user'), post.userId)
    return PostResource.make(post)
  },
)
export const store = defineHandler({ json: (value) => storePostRequest.parse(value) })(
  async (c, { json }) => {
    authorizeOwner(c.get('user'), json.userId)
    const post = await Post.create(json)
    c.header('Location', `/api/posts/${post.id}`)
    return c.json(PostResource.make(post), 201)
  },
)
export const update = defineHandler({ param: (value) => idParams.parse(value), json: (value) => updatePostRequest.parse(value) })(
  async (c, { param, json }) => {
    const post = await Post.findOrFail(param.id)
    authorizeOwner(c.get('user'), post.userId)
    if (json.userId) authorizeOwner(c.get('user'), json.userId)
    return PostResource.make(await Post.update(param.id, json))
  },
)
export const destroy = defineHandler({ param: (value) => idParams.parse(value) })(
  async (c, { param }) => {
    const post = await Post.findOrFail(param.id)
    authorizeOwner(c.get('user'), post.userId)
    await Post.delete(param.id)
    return c.body(null, 204)
  },
)
