import type { ErrorHandler } from 'hono'
import { HTTPException } from 'hono/http-exception'
import { ZodError } from 'zod'
import { ApiError } from '@/support/api-error.js'

// Drizzle wraps driver errors in `cause`; never return SQL or connection details.
function databaseErrorCode(error: unknown): string | undefined {
  let current = error
  for (let depth = 0; depth < 8 && current && typeof current === 'object'; depth++) {
    if ('code' in current && typeof current.code === 'string') return current.code
    current = 'cause' in current ? current.cause : undefined
  }
}

export const errorHandler: ErrorHandler = (error, c) => {
  const requestId = c.get('requestId') as string | undefined
  const respond = (status: ApiError['status'], code: string, message: string) =>
    c.json({ error: { code, message }, requestId }, status)

  if (error instanceof ZodError) {
    return c.json({ error: {
      code: 'VALIDATION_ERROR', message: 'The given data was invalid.',
      fields: error.issues.map((issue) => ({ field: issue.path.join('.'), message: issue.message })),
    }, requestId }, 422)
  }
  if (error instanceof ApiError) return respond(error.status, error.code, error.message)
  if (error instanceof HTTPException && error.status < 500) return respond(error.status, 'HTTP_ERROR', error.message)

  const code = databaseErrorCode(error)
  if (code === 'ER_DUP_ENTRY') return respond(409, 'CONFLICT', 'A record with this unique value already exists.')
  if (code === 'ER_ROW_IS_REFERENCED_2') return respond(409, 'CONFLICT', 'Delete the related posts before deleting this user.')
  if (code === 'ER_NO_REFERENCED_ROW_2') return respond(422, 'INVALID_REFERENCE', 'The selected user does not exist.')
  // Log metadata only: driver errors may embed query parameters and personal data.
  console.error({ requestId, error: error.name, code: code ?? 'INTERNAL_ERROR' })
  if (code && ['ECONNREFUSED', 'ETIMEDOUT', 'ER_ACCESS_DENIED_ERROR', 'ER_BAD_DB_ERROR', 'PROTOCOL_CONNECTION_LOST'].includes(code)) {
    return respond(503, 'DATABASE_UNAVAILABLE', 'Database temporarily unavailable.')
  }
  return respond(500, 'INTERNAL_ERROR', 'An unexpected error occurred.')
}
