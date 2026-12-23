import type { PhotoCatalog } from '../../../types/photography';

/** The plastic film that photography.css lays over every catalog cover. */
export const PLASTIC_WRAP = '/plastic-wrap-light.jpg';

export function getCatalogCover(catalog: PhotoCatalog) {
  return catalog.photos.find((photo) => photo.id === catalog.coverPhotoId) ?? catalog.photos[0];
}
