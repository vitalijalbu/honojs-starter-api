import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'

const derive = promisify(scrypt)

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString('hex')
  const key = await derive(password, salt, 64) as Buffer
  return `scrypt$${salt}$${key.toString('hex')}`
}

export async function verifyPassword(password: string, encoded: string | null): Promise<boolean> {
  const [algorithm, salt, hash] = (encoded ?? '').split('$')
  const valid = algorithm === 'scrypt' && /^[a-f0-9]{32}$/.test(salt ?? '') && /^[a-f0-9]{128}$/.test(hash ?? '')
  // Perform the same expensive operation for unknown users as for existing users.
  const key = await derive(password, valid ? salt : '00000000000000000000000000000000', 64) as Buffer
  return valid && timingSafeEqual(key, Buffer.from(hash, 'hex'))
}
