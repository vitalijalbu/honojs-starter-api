import { defineHandler } from '@/support/factory.js'
import { loginRequest, registerRequest } from '@/requests/auth.js'
import { AuthResource } from '@/resources/auth-resource.js'
import { UserResource } from '@/resources/user-resource.js'
import { AuthService } from '@/services/auth-service.js'

export const register = defineHandler({ json: (value) => registerRequest.parse(value) })(
  async (c, { json }) => {
    const session = await AuthService.register(json)
    c.header('Location', `/api/users/${session.user.id}`)
    return c.json(AuthResource.make(session), 201)
  },
)
export const login = defineHandler({ json: (value) => loginRequest.parse(value) })(
  async (_c, { json }) => AuthResource.make(await AuthService.login(json)),
)
export const me = defineHandler((c) => UserResource.make(c.get('user')))
