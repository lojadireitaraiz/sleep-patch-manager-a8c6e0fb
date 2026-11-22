// X (Twitter) conversion tracking base code, pixel rj2co. Shared by the raw store pages
// (static-page.ts) and the React pages (__root.tsx), mirroring google-tag.ts.
export const X_PIXEL_ID = "rj2co";

// The snippet exactly as X provides it (script body only).
export const X_PIXEL_SCRIPT = `!function(e,t,n,s,u,a){e.twq||(s=e.twq=function(){s.exe?s.exe.apply(s,arguments):s.queue.push(arguments);
},s.version='1.1',s.queue=[],u=t.createElement(n),u.async=!0,u.src='https://static.ads-twitter.com/uwt.js',
a=t.getElementsByTagName(n)[0],a.parentNode.insertBefore(u,a))}(window,document,'script');
twq('config','${X_PIXEL_ID}');`;

const HEAD_TAG = `<!-- X conversion tracking base code --><script>${X_PIXEL_SCRIPT}</script><!-- End X conversion tracking base code -->`;

const CONFIG_CALL = /twq\(\s*['"]config['"]\s*,\s*['"][^'"]*['"]\s*\)/;

// Adds the base code right before </head> once. If the page already has a twq('config', ...) call,
// that call is updated to our pixel ID instead of adding a second copy.
export function injectXPixel(html: string): string {
  if (CONFIG_CALL.test(html)) return html.replace(CONFIG_CALL, `twq('config','${X_PIXEL_ID}')`);
  const i = html.search(/<\/head>/i);
  return i === -1 ? html : html.slice(0, i) + HEAD_TAG + html.slice(i);
}
