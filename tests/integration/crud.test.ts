import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { after, before, test } from 'node:test'
import { config } from 'dotenv'
import mysql from 'mysql2/promise'
import { drizzle } from 'drizzle-orm/mysql2'
import { migrate } from 'drizzle-orm/mysql2/migrator'

config({ quiet: true })
process.env.NODE_ENV = 'test'
// Every run owns a new database; never migrate or clear the application's database.
const testDatabase = `hono_test_${randomUUID().replaceAll('-', '')}`
process.env.DB_DATABASE = testDatabase
const { databaseConfig } = await import('@/config/database.js')
const { default: app } = await import('@/app.js')
const { closeDatabase } = await import('@/database/index.js')
let admin: mysql.Connection | undefined
let created = false
let adminToken = ''

before(async () => {
  const { database: _database, ...credentials } = databaseConfig
  admin = await mysql.createConnection(credentials)
  await admin.query(`CREATE DATABASE \`${testDatabase}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`)
  created = true
  const connection = await mysql.createConnection(databaseConfig)
  try {
    const options = { migrationsFolder: fileURLToPath(new URL('../../src/database/migrations', import.meta.url)) }
    await migrate(drizzle(connection), options)
    await migrate(drizzle(connection), options) // Applying migrations twice must be safe.
  } finally { await connection.end() }
  const { db } = await import('@/database/index.js')
  const { users } = await import('@/database/schema.js')
  const { UserRole } = await import('@/enums/user-role.js')
  const { hashPassword } = await import('@/support/password.js')
  const { signAccessToken } = await import('@/support/jwt.js')
  const [account] = await db.insert(users).values({ name: 'Admin', email: 'admin@example.test', role: UserRole.Admin, passwordHash: await hashPassword('Admin-test-password!') }).$returningId()
  adminToken = await signAccessToken(account.id)
})

after(async () => {
  try { await closeDatabase() } finally {
    try { if (created) await admin?.query(`DROP DATABASE \`${testDatabase}\``) }
    finally { await admin?.end() }
  }
})

async function request(path: string, method = 'GET', body?: unknown, expected = 200, token: string | null = adminToken) {
  const response = await app.request(path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) })
  const result = response.status === 204 ? null : await response.json()
  assert.equal(response.status, expected, JSON.stringify(result))
  return { response, result }
}

test('real database CRUD, relations, pagination and constraints', async () => {
  await request('/health/ready')
  const { result: empty } = await request('/api/users')
  assert.equal(empty.meta.total, 1)
  const { result: first, response } = await request('/api/users', 'POST', { name: ' Alice ', email: 'ALICE@example.com' }, 201)
  const user = first.data
  assert.equal(user.name, 'Alice')
  assert.equal(user.email, 'alice@example.com')
  assert.equal(response.headers.get('location'), `/api/users/${user.id}`)
  await request('/api/users', 'POST', { name: 'Duplicate', email: 'alice@example.com' }, 409)
  const { result: second } = await request('/api/users', 'POST', { name: 'Bob', email: 'bob@example.com' }, 201)
  const { result: page } = await request('/api/users?page=2&per_page=1')
  assert.deepEqual(page.meta, { current_page: 2, per_page: 1, total: 3, last_page: 3 })
  assert.equal(page.data[0].id, user.id)
  await request(`/api/users/${second.data.id}`, 'PATCH', { email: 'alice@example.com' }, 409)
  const { result: updated } = await request(`/api/users/${user.id}`, 'PATCH', { name: 'Alice updated' })
  assert.equal(updated.data.name, 'Alice updated')
  assert.equal(updated.data.email, 'alice@example.com')

  const payload = { userId: user.id, title: 'First post', slug: 'first-post', body: 'Hello' }
  await request('/api/posts', 'POST', { ...payload, userId: 4294967295 }, 422)
  const { result: createdPost } = await request('/api/posts', 'POST', payload, 201)
  const post = createdPost.data
  assert.equal(post.status, 'draft')
  assert.equal(post.author.id, user.id)
  await request('/api/posts', 'POST', payload, 409)
  await request(`/api/users/${user.id}`, 'DELETE', undefined, 409)
  const { result: published } = await request(`/api/posts/${post.id}`, 'PATCH', { status: 'published' })
  assert.equal(published.data.status, 'published')
  const { result: retitled } = await request(`/api/posts/${post.id}`, 'PATCH', { title: 'New title' })
  assert.equal(retitled.data.status, 'published', 'partial update must not reset status')
  assert.equal(retitled.data.body, 'Hello')
  const { result: filtered } = await request(`/api/posts?status=published&user_id=${user.id}&per_page=1`)
  assert.equal(filtered.meta.total, 1)
  assert.equal(filtered.data[0].author.name, 'Alice updated')
  const { result: noDrafts } = await request('/api/me/posts?status=draft')
  assert.equal(noDrafts.meta.total, 0)
  await request(`/api/posts/${post.id}`, 'PATCH', { userId: 4294967295 }, 422)
  await request(`/api/posts/${post.id}`)
  await request(`/api/posts/${post.id}`, 'DELETE', undefined, 204)
  await request(`/api/posts/${post.id}`, 'GET', undefined, 404)
  await request(`/api/posts/${post.id}`, 'PATCH', { title: 'Missing' }, 404)
  await request(`/api/posts/${post.id}`, 'DELETE', undefined, 404)
  await request(`/api/users/${user.id}`, 'DELETE', undefined, 204)
  await request(`/api/users/${user.id}`, 'GET', undefined, 404)
  await request(`/api/users/${user.id}`, 'DELETE', undefined, 404)
  await request(`/api/users/${second.data.id}`, 'DELETE', undefined, 204)
  const { result: final } = await request('/api/users')
  assert.equal(final.meta.total, 1)
})

test('registration, login, private profile, public posts and ownership', async () => {
  const password = 'Test-password-123!'
  const { result: registered } = await request('/api/auth/register', 'POST', { name: 'Member', email: 'member@example.test', password }, 201, null)
  const token = registered.data.accessToken
  const member = registered.data.user
  assert.equal(member.role, 'user')
  assert.equal('passwordHash' in member, false)
  assert.equal('password' in member, false)
  assert.equal(registered.data.tokenType, 'Bearer')
  await request('/api/auth/register', 'POST', { name: 'Duplicate', email: 'member@example.test', password }, 409, null)
  await request('/api/auth/register', 'POST', { name: 'Admin?', email: 'rogue@example.test', password, role: 'admin' }, 422, null)
  await request('/api/auth/login', 'POST', { email: member.email, password: 'wrong-password' }, 401, null)
  await request('/api/auth/login', 'POST', { email: 'missing@example.test', password }, 401, null)
  const { result: login } = await request('/api/auth/login', 'POST', { email: member.email, password }, 200, null)
  assert.equal(login.data.user.id, member.id)
  for (const path of ['/api/me', '/api/auth/me', '/api/v1/me']) {
    const { result } = await request(path, 'GET', undefined, 200, token)
    assert.equal(result.data.id, member.id)
  }
  const { result: ownUsers } = await request('/api/users', 'GET', undefined, 200, token)
  assert.equal(ownUsers.meta.total, 1)
  assert.equal(ownUsers.data[0].id, member.id)
  await request('/api/users/1', 'GET', undefined, 403, token)
  await request('/api/users/1', 'PATCH', { name: 'Hijack' }, 403, token)
  await request('/api/users', 'POST', { name: 'Other', email: 'other@example.test' }, 403, token)
  await request(`/api/users/${member.id}`, 'PATCH', { role: 'admin' }, 422, token)
  const draftInput = { userId: member.id, title: 'Private draft', slug: 'private-draft', body: 'Secret draft' }
  await request('/api/posts', 'POST', { ...draftInput, userId: 1 }, 403, token)
  const { result: draft } = await request('/api/posts', 'POST', draftInput, 201, token)
  await request(`/api/posts/${draft.data.id}`, 'GET', undefined, 404, null)
  const { result: publicList } = await request('/api/posts?status=draft', 'GET', undefined, 200, null)
  assert.equal(publicList.data.some((post: { id: number }) => post.id === draft.data.id), false)
  const { result: privateList } = await request('/api/me/posts', 'GET', undefined, 200, token)
  assert.equal(privateList.data[0].id, draft.data.id)
  await request(`/api/posts/${draft.data.id}`, 'PATCH', { userId: 1 }, 403, token)
  const { result: outsider } = await request('/api/auth/register', 'POST', { name: 'Outsider', email: 'outsider@example.test', password }, 201, null)
  await request(`/api/me/posts/${draft.data.id}`, 'GET', undefined, 403, outsider.data.accessToken)
  await request(`/api/posts/${draft.data.id}`, 'PATCH', { title: 'Hijack' }, 403, outsider.data.accessToken)
  await request(`/api/posts/${draft.data.id}`, 'DELETE', undefined, 403, outsider.data.accessToken)
  await request(`/api/posts/${draft.data.id}`, 'PATCH', { status: 'published' }, 200, token)
  const { result: published } = await request(`/api/posts/${draft.data.id}`, 'GET', undefined, 200, null)
  assert.deepEqual(Object.keys(published.data.author).sort(), ['id', 'name'])
  assert.equal(JSON.stringify(published).includes('passwordHash'), false)
  await request(`/api/posts/${draft.data.id}`, 'DELETE', undefined, 204, token)
  await request(`/api/users/${member.id}`, 'DELETE', undefined, 204, token)
  await request('/api/me', 'GET', undefined, 401, token)
  await request(`/api/users/${outsider.data.user.id}`, 'DELETE', undefined, 204, outsider.data.accessToken)
})
