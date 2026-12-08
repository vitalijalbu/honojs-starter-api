import type { Paginated } from '@/support/pagination.js'

// Define the output once. TypeScript infers the response type from the serializer.
export function createResource<T, R>(serialize: (record: T) => R) {
  return {
    toArray: serialize,
    make: (record: T) => ({ data: serialize(record) }),
    collection: (page: Paginated<T>) => ({ data: page.data.map(serialize), meta: page.meta }),
  }
}
