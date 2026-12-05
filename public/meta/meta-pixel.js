// Meta Pixel + Conversions API browser companion. No SDK, click ID or event is loaded/sent before
// the shared advertising permission allows it. Browser and server Purchase share event_name + event_id.
import { canTrack, readChoice, onConsentChange, consentEvidence } from "/consent/consent.js";
import { META_PIXEL_ID } from "/meta/meta-core.js";

let initialized = false;
let pageViewFired = false;
let permitted = false;
let starting = null;

function fbq() {
  if (typeof window.fbq === "function") return window.fbq;
  const queue = function () {
    if (queue.callMethod) queue.callMethod.apply(queue, arguments);
    else queue.queue.push(arguments);
  };
  queue.push = queue;
  queue.loaded = true;
  queue.version = "2.0";
  queue.queue = [];
  window.fbq = queue;
  window._fbq = queue;
  return queue;
}

function loadSdk() {
  if (document.querySelector('script[src="https://connect.facebook.net/en_US/fbevents.js"]')) return;
  const script = document.createElement("script");
  script.async = true;
  script.src = "https://connect.facebook.net/en_US/fbevents.js";
  document.head.appendChild(script);
}

function saveClickId() {
  const fbclid = new URLSearchParams(location.search).get("fbclid");
  if (!fbclid || !/^[A-Za-z0-9._-]{1,200}$/.test(fbclid) || document.cookie.includes("_fbc=")) return;
  const value = `fb.1.${Math.floor(Date.now() / 1000)}.${fbclid}`;
  document.cookie = `_fbc=${encodeURIComponent(value)};max-age=7776000;path=/;samesite=lax${location.protocol === "https:" ? ";secure" : ""}`;
}

function clearClickId() {
  document.cookie = "_fbc=;max-age=0;path=/;samesite=lax";
}

function cookie(name) {
  const prefix = `${name}=`;
  const part = document.cookie.split("; ").find((item) => item.startsWith(prefix));
  if (!part) return undefined;
  try {
    return decodeURIComponent(part.slice(prefix.length));
  } catch {
    return undefined;
  }
}

async function start() {
  if (starting) return starting;
  starting = (async () => {
    if (!(await canTrack("advertising"))) {
      permitted = false;
      return false;
    }
    permitted = true;
    saveClickId();
    const pixel = fbq();
    pixel("consent", "grant");
    if (!initialized) {
      pixel("init", META_PIXEL_ID, {}, { agent: "lovable" });
      initialized = true;
    }
    if (!pageViewFired) {
      pixel("track", "PageView", {}, { eventID: `ps_pageview_${Date.now()}_${Math.random().toString(36).slice(2, 10)}` });
      pageViewFired = true;
    }
    loadSdk();
    return true;
  })();
  const result = await starting;
  starting = null;
  return result;
}

export async function purchase(p) {
  if (!p?.transaction || !(await canTrack("advertising")) || !(await start())) return;
  fbq("track", "Purchase", { value: Number(p.value), currency: "BRL" }, { eventID: String(p.transaction) });

  // Recheck immediately before the server send. Only ordinary measurement identifiers are included;
  // customer email, phone, CPF, address and card data are never sent to Meta.
  const consent = await consentEvidence("advertising");
  if (!consent) return;
  await fetch("/api/public/meta-purchase", {
    method: "POST",
    headers: { "content-type": "application/json" },
    keepalive: true,
    body: JSON.stringify({
      transaction: String(p.transaction),
      consent,
      ...(cookie("_fbp") ? { fbp: cookie("_fbp") } : {}),
      ...(cookie("_fbc") ? { fbc: cookie("_fbc") } : {}),
    }),
  });
}

window.psMeta = { purchase };
onConsentChange(() => {
  if (readChoice("advertising") === "denied") {
    permitted = false;
    clearClickId();
    if (typeof window.fbq === "function") window.fbq("consent", "revoke");
  } else {
    void start();
  }
});

void start();
