import { memo, useCallback, useMemo, useState } from 'react';
import NavigationButton from '../../../components/navigation/NavigationButton';
import ClientSeoMetadata from '../../../components/seo/ClientSeoMetadata';
import { buildPhotographyCatalogSeo } from '../../../lib/seo/seo-metadata';
import type { PhotoAsset, PhotoCatalog } from '../../../types/photography';
import '../styles/photography.css';
import PhotoLightbox from './PhotoLightbox';
import PhotoMasonry from './PhotoMasonry';

interface GalleryPageProps {
  readonly catalog: PhotoCatalog;
}

/** Composes a single catalog's virtualized gallery and lightbox island. */
function GalleryPage({ catalog }: GalleryPageProps) {
  const [activePhoto, setActivePhoto] = useState<PhotoAsset | null>(null);
  const seoMetadata = useMemo(() => buildPhotographyCatalogSeo(catalog), [catalog]);
  const handleOpenPhoto = useCallback((photo: PhotoAsset) => setActivePhoto(photo), []);
  const handleClosePhoto = useCallback(() => setActivePhoto(null), []);

  return (
    <section className="page-shell photography-page gallery-page">
      <ClientSeoMetadata meta={seoMetadata} />
      <NavigationButton href="/photography" className="back-link" size="extra-small" variant="tonal">
        <m3e-icon filled name="arrow_back" slot="icon" variant="rounded" />
        All Catalogs
      </NavigationButton>

      <div className="gallery-hero">
        <div className="page-heading photography-heading">
          <span className="page-kicker">Gallery</span>
          <h1>{catalog.name}</h1>
          <p>{catalog.description}</p>
        </div>
      </div>

      <PhotoMasonry photos={catalog.photos} onOpenPhoto={handleOpenPhoto} />
      <PhotoLightbox photo={activePhoto} onClose={handleClosePhoto} />
    </section>
  );
}

export default memo(GalleryPage);
