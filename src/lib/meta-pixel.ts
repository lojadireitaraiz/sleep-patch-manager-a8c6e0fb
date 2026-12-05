// Consent-gated Meta Pixel loader shared by raw store pages and React pages.
// The base SDK is loaded by /meta/meta-pixel.js only after advertising permission allows it.
export const META_PIXEL_SRC = "/meta/meta-pixel.js";
export const META_PIXEL_TAG = `<script type="module" src="${META_PIXEL_SRC}"></script>`;

export function injectMetaPixel(html: string): string {
  if (html.includes(META_PIXEL_SRC)) return html;
  const i = html.search(/<\/head>/i);
  return i === -1 ? html : html.slice(0, i) + META_PIXEL_TAG + html.slice(i);
}
