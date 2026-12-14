import { defineHandler } from '@/support/factory.js'
import { Listing } from '@/models/listing.js'
import { ListingDetailResource, ListingResource } from '@/resources/listing-resource.js'
import { listingListQuery, listingParams } from '@/requests/listing.js'

export const index = defineHandler({ query: (value) => listingListQuery.parse(value) })(
  async (_c, { query }) => ListingResource.collection(await Listing.paginate(query)),
)
export const show = defineHandler({ param: (value) => listingParams.parse(value) })(
  async (_c, { param }) => ListingDetailResource.make(await Listing.findPublicOrFail(param.id)),
)
