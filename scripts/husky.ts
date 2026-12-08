import { randomBytes } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { generateModel } from '@scripts/generate-model.js'

const root = fileURLToPath(new URL('..', import.meta.url))
const [command, ...args] = process.argv.slice(2)

try {
  if (command === 'make:model') {
    const [name, ...flags] = args
    if (!name) throw new Error('Usage: pnpm husky make:model Product [--table=products] [--dry-run]')
    if (flags.some((flag) => flag !== '--dry-run' && !flag.startsWith('--table='))) throw new Error('Unknown option.')
    const files = generateModel(root, name, { table: flags.find((flag) => flag.startsWith('--table='))?.slice(8), dryRun: flags.includes('--dry-run') })
    console.log(files.join('\n'))
    console.log(flags.includes('--dry-run') ? 'Preview only; no files written.' : 'Routes and schema registered. Customize the fields, then run pnpm db:generate and pnpm db:migrate.')
  } else if (command === 'key:generate') {
    const path = new URL('../.env', import.meta.url)
    const current = existsSync(path) ? readFileSync(path, 'utf8') : readFileSync(new URL('../.env.example', import.meta.url), 'utf8')
    if (/^JWT_SECRET=.+$/m.test(current)) throw new Error('JWT_SECRET already exists. Refusing to invalidate existing tokens.')
    const line = `JWT_SECRET=${randomBytes(32).toString('hex')}`
    writeFileSync(path, /^JWT_SECRET=/m.test(current) ? current.replace(/^JWT_SECRET=.*$/m, line) : `${current}\n${line}\n`)
    console.log('JWT_SECRET generated in .env.')
  } else if (command === 'user:admin') {
    if (!args[0]) throw new Error('Usage: pnpm husky user:admin email@example.com')
    const { db, closeDatabase } = await import('@/database/index.js')
    try {
      const { users } = await import('@/database/schema.js')
      const { UserRole } = await import('@/enums/user-role.js')
      const { eq, and, isNotNull } = await import('drizzle-orm')
      const [result] = await db.update(users).set({ role: UserRole.Admin }).where(and(eq(users.email, args[0].trim().toLowerCase()), isNotNull(users.passwordHash)))
      if (!result.affectedRows) throw new Error('No registered account found. Register through /api/auth/register first.')
      console.log('Account is now an administrator.')
    } finally { await closeDatabase() }
  } else {
    const commands: Record<string, string> = { migrate: 'db:migrate', 'db:seed': 'db:seed', 'route:list': 'routes' }
    if (command && command in commands) {
      const result = spawnSync('pnpm', ['run', commands[command], ...args], { cwd: root, stdio: 'inherit' })
      if (result.error) throw result.error
      process.exitCode = result.status ?? 1
    } else if (!command || command === '--help' || command === 'list') {
      console.log('Husky — project CLI\n\n  make:model Product [--table=products] [--dry-run]\n  key:generate\n  user:admin email@example.com\n  migrate\n  db:seed\n  route:list')
    } else throw new Error(`Unknown command: ${command}. Run pnpm husky --help.`)
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Command failed.')
  process.exitCode = 1
}
