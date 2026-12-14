import { and, asc, count, desc, eq, gte, inArray, isNull, like, lte, or, type SQL } from 'drizzle-orm'
import { db } from '@/database/index.js'
import { categories, cities, dealers, makes, media, models } from '@/database/tables/catalog.js'
import { listings } from '@/database/tables/listing.js'
import { ListingStatus, publicListingStatuses } from '@/enums/listing-status.js'
import type { ListListings } from '@/requests/listing.js'
import { ApiError } from '@/support/api-error.js'
import { offset, paginated } from '@/support/pagination.js'

// Laravel's morph map stores 'listing'; the class name is accepted too, as the Laravel app does.
const LISTING_MORPH_TYPES = ['listing', 'App\\Models\\Listing']
// 'documents' is deliberately left out: it holds private uploads, not public photos.
const PUBLIC_MEDIA_COLLECTIONS = ['gallery', 'defects']

const selectWithRelations = () => db.select({
  listing: listings,
  make: { id: makes.id, name: makes.name, slug: makes.slug, logoPath: makes.logoPath },
  model: { id: models.id, name: models.name, slug: models.slug },
  category: { id: categories.id, name: categories.name, slug: categories.slug },
  city: { id: cities.id, name: cities.name, slug: cities.slug },
  dealer: { id: dealers.id, name: dealers.name, slug: dealers.slug, logoPath: dealers.logoPath, verifiedAt: dealers.verifiedAt },
}).from(listings)
  .leftJoin(makes, eq(makes.id, listings.makeId))
  .leftJoin(models, eq(models.id, listings.modelId))
  .leftJoin(categories, eq(categories.id, listings.categoryId))
  .leftJoin(cities, eq(cities.id, listings.cityId))
  .leftJoin(dealers, eq(dealers.id, listings.dealerId))

export type MediaRecord = typeof media.$inferSelect
export type ListingWithRelations = Awaited<ReturnType<typeof selectWithRelations>>[number] & { media: MediaRecord[] }

const escapeLike = (value: string) => value.replace(/[\\%_]/g, (char) => `\\${char}`)

const sorts = {
  newest: [desc(listings.publishedAt), desc(listings.id)],
  price_asc: [asc(listings.price), desc(listings.id)],
  price_desc: [desc(listings.price), desc(listings.id)],
  year_desc: [desc(listings.year), desc(listings.id)],
  mileage_asc: [asc(listings.mileage), desc(listings.id)],
} satisfies Record<ListListings['sort'], SQL[]>

function listFilters(query: ListListings) {
  return and(
    isNull(listings.deletedAt),
    eq(listings.status, ListingStatus.Active),
    // Category paths look like '/20/21/22/', so this matches the category and all its descendants.
    query.category_id ? inArray(listings.categoryId,
      db.select({ id: categories.id }).from(categories).where(like(categories.path, `%/${query.category_id}/%`))) : undefined,
    query.make_id ? eq(listings.makeId, query.make_id) : undefined,
    // A model also matches its variants (models.parent_id).
    query.model_id ? or(eq(listings.modelId, query.model_id), inArray(listings.modelId,
      db.select({ id: models.id }).from(models).where(eq(models.parentId, query.model_id)))) : undefined,
    query.city_id ? eq(listings.cityId, query.city_id) : undefined,
    query.dealer_id ? eq(listings.dealerId, query.dealer_id) : undefined,
    query.listing_type ? eq(listings.listingType, query.listing_type) : undefined,
    query.condition ? eq(listings.condition, query.condition) : undefined,
    query.price_min !== undefined ? gte(listings.price, query.price_min) : undefined,
    query.price_max !== undefined ? lte(listings.price, query.price_max) : undefined,
    query.year_min !== undefined ? gte(listings.year, query.year_min) : undefined,
    query.year_max !== undefined ? lte(listings.year, query.year_max) : undefined,
    query.q ? like(listings.title, `%${escapeLike(query.q)}%`) : undefined,
  )
}

/** Public images per listing id, in gallery order. */
async function loadImages(listingIds: number[], collections: string[]) {
  const byListing = new Map<number, MediaRecord[]>()
  if (listingIds.length === 0) return byListing
  const rows = await db.select().from(media).where(and(
    inArray(media.modelType, LISTING_MORPH_TYPES),
    inArray(media.modelId, listingIds),
    inArray(media.collectionName, collections),
    like(media.mimeType, 'image/%'),
  )).orderBy(asc(media.modelId), asc(media.orderColumn), asc(media.id))
  for (const row of rows) byListing.set(row.modelId, [...(byListing.get(row.modelId) ?? []), row])
  return byListing
}

export class Listing {
  /** Active, non-deleted listings, as on the public search page. */
  static async paginate(query: ListListings) {
    const where = listFilters(query)
    const [rows, [result]] = await Promise.all([
      selectWithRelations().where(where).orderBy(...sorts[query.sort]).limit(query.per_page).offset(offset(query)),
      db.select({ total: count() }).from(listings).where(where),
    ])
    const images = await loadImages(rows.map((row) => row.listing.id), ['gallery'])
    const data: ListingWithRelations[] = rows.map((row) => ({ ...row, media: images.get(row.listing.id) ?? [] }))
    return paginated(data, result.total, query)
  }

  /** A single listing by slug or id, visible in any public status (active, sold, expired, archived). */
  static async findPublicOrFail(idOrSlug: string): Promise<ListingWithRelations> {
    const key = /^\d{1,15}$/.test(idOrSlug) ? eq(listings.id, Number(idOrSlug)) : eq(listings.slug, idOrSlug)
    const [row] = await selectWithRelations()
      .where(and(key, isNull(listings.deletedAt), inArray(listings.status, publicListingStatuses)))
      .limit(1)
    if (!row) throw new ApiError(404, 'NOT_FOUND', 'Listing not found')
    const images = await loadImages([row.listing.id], PUBLIC_MEDIA_COLLECTIONS)
    return { ...row, media: images.get(row.listing.id) ?? [] }
  }
}
