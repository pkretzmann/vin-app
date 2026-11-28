/**
 * Skalerer et foto ned (længste side maks. `max` px) og returnerer JPEG data-URL.
 * Mindre billeder = hurtigere upload og billigere Claude-kald, uden at etiketten bliver ulæselig.
 */
export async function resizeImage(file: File, max = 1568, quality = 0.85): Promise<string> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  return canvas.toDataURL('image/jpeg', quality);
}
