// Loads the X pixel (base code kept verbatim in the page <head> as window.__psLoadXPixel) only
// once the visitor's advertising choice allows it, then fires the store's X events.
// A later refusal stops every new event immediately and forgets the saved ad-click ID.
import { canTrack, readChoice, onConsentChange } from "/consent/consent.js";
import { X_EVENTS, saveTwclid, clearTwclid } from "/x/x-core.js";

let started = false;

function refused() {
  return readChoice("advertising") === "denied";
}

function event(id, params) {
  if (!id || !started || refused() || typeof window.twq !== "function") return;
  window.twq("event", id, params || {});
}

async function start() {
  if (started || !(await canTrack("advertising")) || started) return;
  started = true;
  if (typeof window.__psLoadXPixel === "function") window.__psLoadXPixel();
  const twclid = new URLSearchParams(location.search).get("twclid");
  if (twclid) saveTwclid(twclid);
  event(X_EVENTS.siteVisit);
  try {
    if (!sessionStorage.getItem("ps_x_landing")) {
      sessionStorage.setItem("ps_x_landing", "1");
      event(X_EVENTS.landingPageView);
    }
  } catch {}
}

onConsentChange(() => {
  if (refused()) clearTwclid();
  else void start();
});

// Used by the checkout when a payment is confirmed. conversion_id = the CrazyPay transaction id,
// the same one the server sends, so X counts the purchase once.
window.psX = {
  purchase(p) {
    if (!p || !p.conversionId) return;
    event(X_EVENTS.purchase, { value: Number(p.value) || 0, currency: "BRL", conversion_id: String(p.conversionId) });
  },
};

void start();
