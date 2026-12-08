import { SignJWT, jwtVerify } from 'jose'
import { AuthTokenType } from '@/enums/auth-token-type.js'
import { env } from '@/config/env.js'

const key = new TextEncoder().encode(env.JWT_SECRET)

export function signAccessToken(userId: number) {
  return new SignJWT({ type: AuthTokenType.Access })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setSubject(String(userId))
    .setIssuedAt()
    .setExpirationTime(`${env.JWT_TTL_SECONDS}s`)
    .setIssuer(env.JWT_ISSUER)
    .setAudience(env.JWT_AUDIENCE)
    .sign(key)
}

export async function verifyAccessToken(token: string): Promise<number> {
  const { payload } = await jwtVerify(token, key, {
    algorithms: ['HS256'], issuer: env.JWT_ISSUER, audience: env.JWT_AUDIENCE,
    requiredClaims: ['sub', 'iat', 'exp'], typ: 'JWT',
  })
  const id = Number(payload.sub)
  if (payload.type !== AuthTokenType.Access || !Number.isInteger(id) || id < 1 || id > 4_294_967_295) {
    throw new Error('Invalid access token')
  }
  return id
}
