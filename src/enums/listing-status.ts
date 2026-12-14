export enum ListingStatus {
  Draft = 'draft',
  Pending = 'pending',
  Active = 'active',
  Sold = 'sold',
  Expired = 'expired',
  Rejected = 'rejected',
  Archived = 'archived',
}

export const listingStatusValues = [
  ListingStatus.Draft, ListingStatus.Pending, ListingStatus.Active, ListingStatus.Sold,
  ListingStatus.Expired, ListingStatus.Rejected, ListingStatus.Archived,
] as const

// Mirrors ListingStatus::publicCases() in the Laravel app: a single listing is viewable in these states.
export const publicListingStatuses = [
  ListingStatus.Active, ListingStatus.Sold, ListingStatus.Expired, ListingStatus.Archived,
]
