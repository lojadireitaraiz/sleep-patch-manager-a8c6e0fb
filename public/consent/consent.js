// Cookie consent module (the standard Lovable consent module, compiled to plain JS so the store's
// raw HTML pages and the React pages share one copy). Edit only by re-compiling the original module.
const PURPOSES = {
  analytics: ["analytics_storage"],
  advertising: ["ad_storage", "ad_user_data", "ad_personalization"]
};
const LEGACY_KEY = "cookie_consent";
const MAX_AGE_DAYS = { denied: 183, granted: 365 };
const DAY_MS = 86400000;
const CHANGE_EVENT = "consent-change";
const CONSENT_COUNTRIES = "AT,BE,BG,HR,CY,CZ,DK,EE,FI,FR,DE,GR,HU,IE,IT,LV,LT,LU,MT,NL,PL,PT,RO,SK,SI,ES,SE,IS,LI,NO,GB,CH,RE,GP,MQ,GF,YT,MF,AX,CA".split(",");
let consentRegion;
const unsaved = {};
function isPurpose(purpose) {
  return Object.prototype.hasOwnProperty.call(PURPOSES, purpose);
}
function keyOf(purpose) {
  return `cookie_consent_${purpose}`;
}
function gtag(...args) {
  window.gtag?.(...args);
}
function isConsentRequiredRegion() {
  return consentRegion ??= lookupConsentRegion();
}
async function lookupConsentRegion() {
  try {
    const res = await fetch("/cdn-cgi/trace", { signal: AbortSignal.timeout(2000) });
    if (!res.ok)
      return true;
    const trace = await res.text();
    const host = trace.match(/^h=(.+)$/m)?.[1]?.trim().toLowerCase().replace(/:\d+$/, "");
    if (host !== location.hostname)
      return true;
    const country = trace.match(/^loc=([A-Z0-9]{2})$/m)?.[1];
    if (!country || country === "XX" || country === "T1")
      return true;
    return CONSENT_COUNTRIES.includes(country);
  } catch {
    return true;
  }
}
function storedAnswer(purpose) {
  const pending = unsaved[purpose];
  if (pending)
    return { choice: pending, stale: false };
  try {
    const saved = JSON.parse(localStorage.getItem(keyOf(purpose)) ?? "null");
    const choice = saved?.choice;
    if (choice !== "granted" && choice !== "denied" || typeof saved.at !== "number")
      return null;
    return { choice, stale: Date.now() - saved.at >= MAX_AGE_DAYS[choice] * DAY_MS };
  } catch {
    return null;
  }
}
function storedChoice(purpose) {
  const answer = storedAnswer(purpose);
  return answer && !(answer.stale && answer.choice === "granted") ? answer.choice : null;
}
function globalPrivacyControl() {
  return typeof navigator !== "undefined" && navigator.globalPrivacyControl === true;
}
export function readChoice(purpose) {
  return globalPrivacyControl() ? "denied" : storedChoice(purpose);
}
export async function canTrack(purpose) {
  const choice = readChoice(purpose);
  if (choice !== null)
    return choice === "granted";
  const required = await isConsentRequiredRegion();
  const latest = readChoice(purpose);
  return latest !== null ? latest === "granted" : !required;
}
export function applySignals(purpose, choice) {
  if (!isPurpose(purpose))
    return;
  if (globalPrivacyControl())
    choice = "denied";
  if (purpose === "advertising" && choice === "denied")
    gtag("set", "user_data", null);
  gtag("consent", "update", Object.fromEntries(PURPOSES[purpose].map((signal) => [signal, choice])));
}
function restoreChoices(purposes) {
  for (const purpose of purposes) {
    const choice = readChoice(purpose);
    if (choice) {
      applySignals(purpose, choice);
      continue;
    }
    isConsentRequiredRegion().then((required) => {
      if (readChoice(purpose) === null)
        applySignals(purpose, required ? "denied" : "granted");
    });
  }
}
export function saveChoices(choices) {
  for (const [purpose, choice] of Object.entries(choices)) {
    if (!isPurpose(purpose))
      continue;
    try {
      localStorage.setItem(keyOf(purpose), JSON.stringify({ choice, at: Date.now() }));
      if (choice === "denied" && localStorage.getItem(LEGACY_KEY) !== null)
        localStorage.setItem(LEGACY_KEY, "denied");
      delete unsaved[purpose];
    } catch {
      unsaved[purpose] = choice;
    }
    applySignals(purpose, readChoice(purpose) ?? choice);
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}
export async function needsAnswer(purposes) {
  const required = await isConsentRequiredRegion();
  return required && !globalPrivacyControl() && purposes.some((purpose) => storedAnswer(purpose)?.stale ?? true);
}
export function onConsentChange(listener) {
  const onStorage = (event) => {
    const changed = Object.keys(PURPOSES).filter((purpose) => event.key === null || keyOf(purpose) === event.key);
    if (changed.length === 0)
      return;
    for (const purpose of changed)
      delete unsaved[purpose];
    restoreChoices(changed);
    listener();
  };
  window.addEventListener(CHANGE_EVENT, listener);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(CHANGE_EVENT, listener);
    window.removeEventListener("storage", onStorage);
  };
}
