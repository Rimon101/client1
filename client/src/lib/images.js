export function webpSrcSet(src, widths) {
  if (typeof src !== 'string' || !src.startsWith('/assets/')) return '';
  const match = /^(.*)\.(jpe?g|png)$/i.exec(src);
  if (!match) return '';
  return widths.map((width) => `${match[1]}-${width}.webp ${width}w`).join(', ');
}
