const FALLBACK_FOOD_IMAGE =
  'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=600&q=80';

/**
 * Request an Unsplash image at the size it is actually displayed (x2 for retina)
 * instead of the 600px+ originals, which matters a lot on mobile data.
 */
export function sizedImage(url: string, width: number, quality = 70): string {
  if (!url || !url.includes('images.unsplash.com')) return url;
  try {
    const u = new URL(url);
    u.searchParams.set('w', String(width));
    u.searchParams.set('q', String(quality));
    u.searchParams.set('auto', 'format');
    u.searchParams.set('fit', 'crop');
    return u.toString();
  } catch {
    return url;
  }
}

export function onFoodImageError(e: React.SyntheticEvent<HTMLImageElement>) {
  const img = e.currentTarget;
  if (img.dataset.fallback) return; // avoid an error loop if the fallback fails too
  img.dataset.fallback = '1';
  img.src = FALLBACK_FOOD_IMAGE;
}
