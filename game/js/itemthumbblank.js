// Is the thumbnail blank (fully transparent)? Only in a browser with canvas; elsewhere the picture stays.
import { devWarn } from './devwarn.js';
export function whenThumbBlank(url, leeg) {
  if (typeof document === 'undefined' || typeof Image === 'undefined') return;
  const img = new Image();
  img.onload = () => {
    try {
      const c = document.createElement('canvas'); c.width = 24; c.height = 24;
      const g = c.getContext('2d'); if (!g) return;
      g.drawImage(img, 0, 0, 24, 24);
      const d = g.getImageData(0, 0, 24, 24).data;
      for (let i = 3; i < d.length; i += 4) if (d[i] > 8) return;
      leeg();
    } catch (e) { devWarn("itemthumbblank", e); }
  };
  img.src = url;
}
