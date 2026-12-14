import { z } from 'zod'
import { id, paginationQuery } from '@/requests/common.js'

const queryId = z.string().regex(/^[1-9]\d*$/).transform(Number).pipe(id)
const queryAmount = z.string().regex(/^\d{1,10}(\.\d{1,2})?$/).transform(Number)
const queryYear = z.string().regex(/^\d{4}$/).transform(Number)

export const listingSorts = ['newest', 'price_asc', 'price_desc', 'year_desc', 'mileage_asc'] as const

export const listingListQuery = paginationQuery.extend({
  category_id: queryId.optional(),
  make_id: queryId.optional(),
  model_id: queryId.optional(),
  city_id: queryId.optional(),
  dealer_id: queryId.optional(),
  listing_type: z.enum(['vehicle', 'part']).optional(),
  condition: z.enum(['new', 'used', 'damaged']).optional(),
  price_min: queryAmount.optional(),
  price_max: queryAmount.optional(),
  year_min: queryYear.optional(),
  year_max: queryYear.optional(),
  q: z.string().trim().min(1).max(100).optional(),
  sort: z.enum(listingSorts).default('newest'),
})

// Like the Laravel app, a listing is addressed by slug; an all-digit value is treated as its id.
export const listingParams = z.object({ id: z.string().trim().min(1).max(255) })

export type ListListings = z.output<typeof listingListQuery>
