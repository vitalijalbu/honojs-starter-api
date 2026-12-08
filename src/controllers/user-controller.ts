import { defineHandler } from '@/support/factory.js'
import { UserRole } from '@/enums/user-role.js'
import { authorizeAdmin, authorizeOwner } from '@/middleware/auth.js'
import { User } from '@/models/user.js'
import { UserResource } from '@/resources/user-resource.js'
import { idParams, paginationQuery } from '@/requests/common.js'
import { storeUserRequest, updateUserRequest } from '@/requests/user.js'

export const index = defineHandler({ query: (value) => paginationQuery.parse(value) })(
  async (c, { query }) => {
    const user = c.get('user')
    return UserResource.collection(await User.paginate(query, user.role === UserRole.Admin ? undefined : user.id))
  },
)
export const show = defineHandler({ param: (value) => idParams.parse(value) })(
  async (c, { param }) => {
    authorizeOwner(c.get('user'), param.id)
    return UserResource.make(await User.findOrFail(param.id))
  },
)
export const store = defineHandler({ json: (value) => storeUserRequest.parse(value) })(
  async (c, { json }) => {
    authorizeAdmin(c.get('user'))
    const user = await User.create(json)
    c.header('Location', `/api/users/${user.id}`)
    return c.json(UserResource.make(user), 201)
  },
)
export const update = defineHandler({ param: (value) => idParams.parse(value), json: (value) => updateUserRequest.parse(value) })(
  async (c, { param, json }) => {
    authorizeOwner(c.get('user'), param.id)
    return UserResource.make(await User.update(param.id, json))
  },
)
export const destroy = defineHandler({ param: (value) => idParams.parse(value) })(
  async (c, { param }) => {
    authorizeOwner(c.get('user'), param.id)
    await User.delete(param.id)
    return c.body(null, 204)
  },
)
