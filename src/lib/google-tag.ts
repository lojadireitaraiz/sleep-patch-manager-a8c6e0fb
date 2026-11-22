// The store's Google Analytics 4 tag (gtag.js), loaded directly — no Tag Manager container.
// Shared by the raw store pages (static-page.ts) and the React pages (__root.tsx) so every
// page loads it once.
export const GA_ID = "G-J3S2CR67JN";

// Google's own snippet: a literal <script async src=".../gtag/js?id=..."> (Google's tag checker
// looks for it in the page source) plus the inline config call, which sends the page view.
export const GA_SCRIPT_SRC = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
export const GA_INLINE_SCRIPT = `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${GA_ID}');`;

const HEAD_TAG = `<!-- Google tag (gtag.js) --><script async src="${GA_SCRIPT_SRC}"></script><script>${GA_INLINE_SCRIPT}</script>`;

function insertAfterOpenHead(html: string): string {
  const m = /<head(\s[^>]*)?>/i.exec(html);
  if (!m) return html;
  const at = m.index + m[0].length;
  return html.slice(0, at) + HEAD_TAG + html.slice(at);
}

export function injectGoogleTag(html: string): string {
  if (html.includes(GA_SCRIPT_SRC)) return html;
  return insertAfterOpenHead(html);
}
