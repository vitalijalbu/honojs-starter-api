import assert from 'node:assert/strict'
import { after, test } from 'node:test'

process.env.NODE_ENV = 'test'
const { default: app } = await import('@/app.js')
const { closeDatabase } = await import('@/database/index.js')
after(closeDatabase)

test('liveness and unknown routes work without database queries', async () => {
  const response = await app.request('/health')
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { status: 'ok' })
  assert.ok(response.headers.get('x-request-id'))
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff')
  assert.equal((await app.request('/unknown')).status, 404)
})

test('public routes validate inputs before database queries', async () => {
  for (const [path, method, body] of [
    ['/api/posts/nope', 'GET'],
    ['/api/posts/4294967296', 'GET'],
    ['/api/posts?page=0', 'GET'],
    ['/api/posts?per_page=101', 'GET'],
    ['/api/posts?status=unknown', 'GET'],
    ['/api/posts?user_id=-1', 'GET'],
    ['/api/auth/register', 'POST', { name: ' ', email: 'bad', password: 'short' }],
    ['/api/auth/register', 'POST', { name: 'User', email: 'user@example.com', password: 'long-password', role: 'admin' }],
    ['/api/auth/login', 'POST', { email: 'bad', password: '' }],
  ] as const) {
    const response = await app.request(path, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined })
    assert.equal(response.status, 422, path)
    const result = await response.json()
    assert.equal(result.error.code, 'VALIDATION_ERROR')
    assert.ok(result.error.fields.length)
    assert.ok(result.requestId)
  }
})

test('protected routes reject absent and invalid tokens', async () => {
  for (const path of ['/api/me', '/api/auth/me', '/api/users', '/api/me/posts', '/api/v1/me']) {
    for (const authorization of ['', 'Bearer invalid-token']) {
      const response = await app.request(path, { headers: { Authorization: authorization } })
      assert.equal(response.status, 401, path)
      assert.equal((await response.json()).error.code, 'UNAUTHENTICATED')
    }
  }
  assert.equal((await app.request('/api/posts', { method: 'POST' })).status, 401)
})

test('malformed JSON and oversized bodies return JSON errors', async () => {
  const malformed = await app.request('/api/auth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{' })
  assert.equal(malformed.status, 400)
  assert.equal((await malformed.json()).error.code, 'HTTP_ERROR')
  const oversized = await app.request('/api/auth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'x'.repeat(1024 * 1024) }) })
  assert.equal(oversized.status, 413)
  assert.equal((await oversized.json()).error.code, 'PAYLOAD_TOO_LARGE')
})

test('CORS allows configured origins and omits the header for other origins', async () => {
  const { env } = await import('@/config/env.js')
  for (const origin of [env.CORS_ORIGINS[0], 'https://untrusted.example']) {
    const response = await app.request('/api/users', { method: 'OPTIONS', headers: { Origin: origin, 'Access-Control-Request-Method': 'POST' } })
    assert.equal(response.status, 204)
    assert.equal(response.headers.get('access-control-allow-origin'), origin === env.CORS_ORIGINS[0] ? origin : null)
  }
})

test('PATCH schemas reject empty payloads and preserve omitted defaults', async () => {
  const { updatePostRequest } = await import('@/requests/post.js')
  const { updateUserRequest } = await import('@/requests/user.js')
  assert.equal(updatePostRequest.safeParse({}).success, false)
  assert.equal(updateUserRequest.safeParse({}).success, false)
  assert.equal(updateUserRequest.safeParse({ role: 'admin' }).success, false)
  assert.deepEqual(updatePostRequest.parse({ title: 'Updated' }), { title: 'Updated' })
})

test('resources whitelist fields and serialize dates without exposing hashes', async () => {
  const { UserResource } = await import('@/resources/user-resource.js')
  const { PostResource } = await import('@/resources/post-resource.js')
  const { UserRole } = await import('@/enums/user-role.js')
  const { PostStatus } = await import('@/enums/post-status.js')
  const date = new Date('2026-01-01T00:00:00Z')
  const user = { id: 1, name: 'User', email: 'private@example.com', role: UserRole.User, passwordHash: 'SECRET', createdAt: date, updatedAt: date, internalSecret: 'PRIVATE' }
  const response = UserResource.make(user)
  assert.equal(response.data.createdAt, date.toISOString())
  assert.equal('passwordHash' in response.data, false)
  assert.equal('internalSecret' in response.data, false)
  const post = PostResource.make({ id: 1, userId: 1, title: 'Hello', slug: 'hello', body: 'Hello', status: PostStatus.Published, createdAt: date, updatedAt: date, author: user })
  assert.deepEqual(post.data.author, { id: 1, name: 'User' })
})

test('JWT rejects expired tokens, tampering, wrong audience and wrong issuer', async () => {
  const { SignJWT } = await import('jose')
  const { env } = await import('@/config/env.js')
  const { signAccessToken, verifyAccessToken } = await import('@/support/jwt.js')
  const token = await signAccessToken(12)
  assert.equal(await verifyAccessToken(token), 12)
  await assert.rejects(verifyAccessToken(token.slice(0, -8) + 'tampered'))
  for (const scenario of ['expired', 'issuer', 'audience']) {
    const invalid = await new SignJWT({ type: 'access' }).setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
      .setSubject('12').setIssuedAt().setExpirationTime(scenario === 'expired' ? '0s' : '5m')
      .setIssuer(scenario === 'issuer' ? 'wrong' : env.JWT_ISSUER)
      .setAudience(scenario === 'audience' ? 'wrong' : env.JWT_AUDIENCE)
      .sign(new TextEncoder().encode(env.JWT_SECRET))
    await assert.rejects(verifyAccessToken(invalid))
  }
})
