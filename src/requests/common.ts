import { z } from 'zod'

export const id = z.number().int().positive().max(4_294_967_295)
const queryInteger = z.string().regex(/^[1-9]\d*$/).transform(Number)
export const idParams = z.object({ id: queryInteger.pipe(id) })
export const paginationQuery = z.object({
  page: queryInteger.pipe(z.number().int().max(1_000_000)).default(1),
  per_page: queryInteger.pipe(z.number().int().max(100)).default(15),
})

export const nonEmptyPatch = (value: object) => Object.keys(value).length > 0
