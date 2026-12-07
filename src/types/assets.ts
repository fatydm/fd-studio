export type ImageRole = 'artwork' | 'logoForLightBg' | 'logoForDarkBg' | 'referenceMockup';
export type FontRole = 'display' | 'editorial';
export interface ImageAsset { image: HTMLImageElement; url: string; name: string }
export interface FontAsset { face: FontFace; name: string }

export interface AssetRegistry {
  images: Partial<Record<ImageRole, ImageAsset>>;
  fonts: Partial<Record<FontRole, FontAsset>>;
}
