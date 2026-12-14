import { bigint, boolean, decimal, int, mysqlEnum, mysqlTable, smallint, text, timestamp, tinyint, varchar } from 'drizzle-orm/mysql-core'
import { listingStatusValues } from '@/enums/listing-status.js'

// Existing table owned by the motormarket Laravel app (156 columns). Only the columns this API
// exposes are mapped. Not exported from schema.ts, so drizzle-kit never generates migrations for it.
const fk = (name: string) => bigint(name, { mode: 'number', unsigned: true })

export const listings = mysqlTable('listings', {
  id: bigint('id', { mode: 'number', unsigned: true }).primaryKey(),
  listingType: mysqlEnum('listing_type', ['vehicle', 'part']).notNull(),
  userId: fk('user_id'),
  dealerId: fk('dealer_id'),
  categoryId: fk('category_id').notNull(),
  makeId: fk('make_id'),
  modelId: fk('model_id'),
  cityId: fk('city_id'),
  title: varchar('title', { length: 255 }).notNull(),
  slug: varchar('slug', { length: 255 }).notNull(),
  description: text('description'),
  price: decimal('price', { precision: 12, scale: 2, mode: 'number' }).notNull(),
  priceNegotiable: boolean('price_negotiable').notNull(),
  vatIncluded: boolean('vat_included'),
  condition: mysqlEnum('condition', ['new', 'used', 'damaged']).notNull(),
  bodyType: varchar('body_type', { length: 24 }),
  doors: tinyint('doors', { unsigned: true }),
  seats: tinyint('seats', { unsigned: true }),
  ownersCount: tinyint('owners_count', { unsigned: true }),
  accidentFree: boolean('accident_free'),
  steering: varchar('steering', { length: 8 }),
  year: smallint('year'),
  mileage: int('mileage', { unsigned: true }),
  engineCapacityCc: int('engine_capacity_cc', { unsigned: true }),
  powerKw: smallint('power_kw', { unsigned: true }),
  powerHp: smallint('power_hp', { unsigned: true }),
  driveType: varchar('drive_type', { length: 12 }),
  gearbox: varchar('gearbox', { length: 16 }),
  fuelType: varchar('fuel_type', { length: 16 }),
  exteriorColor: varchar('exterior_color', { length: 255 }),
  interiorColor: varchar('interior_color', { length: 255 }),
  status: mysqlEnum('status', listingStatusValues).notNull(),
  isFeatured: boolean('is_featured').notNull(),
  viewsCount: int('views_count', { unsigned: true }).notNull(),
  favoritesCount: int('favorites_count', { unsigned: true }).notNull(),
  publishedAt: timestamp('published_at', { mode: 'date' }),
  createdAt: timestamp('created_at', { mode: 'date' }),
  updatedAt: timestamp('updated_at', { mode: 'date' }),
  deletedAt: timestamp('deleted_at', { mode: 'date' }),
})
