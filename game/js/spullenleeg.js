// Is het plaatje leeg (alles doorzichtig)? Alleen in een browser met canvas; elders blijft het plaatje staan.
export function controleerLeeg(url, leeg) {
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
    } catch (e) { /* een geblokkeerd canvas: het plaatje blijft */ }
  };
  img.src = url;
}
