export interface PhotoAsset {
  readonly id: string;
  readonly alt: string;
  readonly originalSrc: string;
  readonly thumbSrc: string;
  readonly width: number;
  readonly height: number;
  readonly thumbWidth: number;
  readonly thumbHeight: number;
}

export interface PhotoCatalog {
  readonly slug: string;
  readonly name: string;
  readonly description: string;
  readonly locationLabel: string;
  readonly coverPhotoId: string;
  readonly photos: readonly PhotoAsset[];
}
