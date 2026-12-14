import { bigint, int, json, mysqlEnum, mysqlTable, timestamp, varchar } from 'drizzle-orm/mysql-core'

// Read-only views of tables owned by the motormarket Laravel app. Only the columns this API
// reads are mapped. Not exported from schema.ts, so drizzle-kit never generates migrations for them.

/** Translatable column stored by Laravel as JSON, e.g. { "ro": "Auto", "ru": "Авто" }. */
export type Translations = Record<string, string>

const id = (name = 'id') => bigint(name, { mode: 'number', unsigned: true })

export const makes = mysqlTable('makes', {
  id: id().primaryKey(),
  name: varchar('name', { length: 255 }).notNull(),
  slug: varchar('slug', { length: 255 }).notNull(),
  logoPath: varchar('logo_path', { length: 255 }),
})

export const models = mysqlTable('models', {
  id: id().primaryKey(),
  makeId: id('make_id').notNull(),
  parentId: id('parent_id'),
  name: varchar('name', { length: 255 }).notNull(),
  slug: varchar('slug', { length: 255 }).notNull(),
})

export const categories = mysqlTable('categories', {
  id: id().primaryKey(),
  parentId: id('parent_id'),
  name: json('name').$type<Translations>().notNull(),
  slug: varchar('slug', { length: 255 }).notNull(),
  path: varchar('path', { length: 255 }),
})

export const cities = mysqlTable('cities', {
  id: id().primaryKey(),
  name: json('name').$type<Translations>().notNull(),
  slug: varchar('slug', { length: 255 }).notNull(),
})

export const dealers = mysqlTable('dealers', {
  id: id().primaryKey(),
  name: varchar('name', { length: 255 }).notNull(),
  slug: varchar('slug', { length: 255 }).notNull(),
  logoPath: varchar('logo_path', { length: 255 }),
  status: mysqlEnum('status', ['active', 'pending', 'suspended']).notNull(),
  verifiedAt: timestamp('verified_at', { mode: 'date' }),
})

// Spatie media library: polymorphic on (model_type, model_id).
export const media = mysqlTable('media', {
  id: id().primaryKey(),
  modelType: varchar('model_type', { length: 255 }).notNull(),
  modelId: id('model_id').notNull(),
  collectionName: varchar('collection_name', { length: 255 }).notNull(),
  fileName: varchar('file_name', { length: 255 }).notNull(),
  mimeType: varchar('mime_type', { length: 255 }),
  orderColumn: int('order_column', { unsigned: true }),
})
