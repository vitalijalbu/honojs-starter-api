import { env } from '@/config/env.js'
import type { ListingWithRelations, MediaRecord } from '@/models/listing.js'
import { createResource } from '@/support/resource.js'

const iso = (date: Date | null) => date?.toISOString() ?? null

// Spatie's default path generator stores files as {media id}/{file name} on the public disk.
const image = (item: MediaRecord) => ({
  id: item.id,
  collection: item.collectionName,
  url: `${env.MEDIA_BASE_URL}/${item.id}/${encodeURIComponent(item.fileName)}`,
})

function summary({ listing, media, dealer, ...relations }: ListingWithRelations) {
  const gallery = media.filter((item) => item.collectionName === 'gallery')
  return {
    id: listing.id,
    listingType: listing.listingType,
    title: listing.title,
    slug: listing.slug,
    price: listing.price,
    priceNegotiable: listing.priceNegotiable,
    condition: listing.condition,
    status: listing.status,
    year: listing.year,
    mileage: listing.mileage,
    fuelType: listing.fuelType,
    gearbox: listing.gearbox,
    bodyType: listing.bodyType,
    powerHp: listing.powerHp,
    isFeatured: listing.isFeatured,
    publishedAt: iso(listing.publishedAt),
    make: relations.make,
    model: relations.model,
    category: relations.category,
    city: relations.city,
    dealer: dealer && { ...dealer, verifiedAt: iso(dealer.verifiedAt) },
    cover: gallery[0] ? image(gallery[0]) : null,
    photosCount: gallery.length,
    'ciao': 'ciap'
  }
}

export const ListingResource = createResource(summary)

export const ListingDetailResource = createResource((record: ListingWithRelations) => {
  const { listing } = record
  return {
    ...summary(record),
    description: listing.description,
    vatIncluded: listing.vatIncluded,
    doors: listing.doors,
    seats: listing.seats,
    ownersCount: listing.ownersCount,
    accidentFree: listing.accidentFree,
    steering: listing.steering,
    engineCapacityCc: listing.engineCapacityCc,
    powerKw: listing.powerKw,
    driveType: listing.driveType,
    exteriorColor: listing.exteriorColor,
    interiorColor: listing.interiorColor,
    viewsCount: listing.viewsCount,
    favoritesCount: listing.favoritesCount,
    createdAt: iso(listing.createdAt),
    updatedAt: iso(listing.updatedAt),
    images: record.media.map(image),
    'ciao': 'ciap'
  }
})
