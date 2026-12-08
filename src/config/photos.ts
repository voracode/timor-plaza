/**
 * Site photography (public/assets/photos). Used by the home hero and the inner-page
 * banners so every page shares the same visual language.
 */
export const PHOTOS = {
  mall: { src: "/assets/photos/mall-facade.webp", position: "50% 35%" },
  hotel: { src: "/assets/photos/hotel.jpg", position: "70% 40%" },
  market: { src: "/assets/photos/night-market.jpg", position: "60% 45%" },
} as const;

export type PhotoKey = keyof typeof PHOTOS;
