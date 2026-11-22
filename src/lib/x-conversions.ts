// X Conversion API, called only from server code (never from the browser).
// The token comes from the X_PIXEL_TOKEN environment variable (never hard-code it).
// Event IDs (tw-rj2co-xxxxx) live in public/x/x-core.js (X_EVENTS); an empty ID sends nothing.
// @ts-expect-error plain browser module without type declarations
import { X_PIXEL_ID, X_EVENTS } from "../../public/x/x-core.js";

export const X_CONVERSION_API = `https://ads-api.x.com/12/measurement/conversions/${X_PIXEL_ID as string}`;

export type XIdentifiers = {
  twclid?: string | undefined;
  email?: string | undefined;
  phone?: string | undefined; // any format; converted to E.164 before hashing
  ip?: string | undefined;
  userAgent?: string | undefined;
};

export type XContent = { id: string; name: string; price: number; quantity: number };

export async function sha256Hex(value: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// Brazilian numbers (the store only sells in Brazil) become +55DDDNNNNNNNNN.
export function toE164(phone: string): string {
  const d = phone.replace(/\D/g, "");
  return `+${d.startsWith("55") && d.length >= 12 ? d : `55${d}`}`;
}

export async function buildIdentifier(id: XIdentifiers): Promise<Record<string, string> | null> {
  const out: Record<string, string> = {};
  if (id.twclid) out["twclid"] = id.twclid;
  if (id.email) out["hashed_email"] = await sha256Hex(id.email.trim().toLowerCase());
  if (id.phone) out["hashed_phone_number"] = await sha256Hex(toE164(id.phone));
  if (id.ip && id.userAgent) {
    out["ip_address"] = id.ip;
    out["user_agent"] = id.userAgent;
  }
  return Object.keys(out).length ? out : null;
}

// Conversion ids already sent by this server instance (best effort; X also dedups by conversion_id).
const sent = new Set<string>();

// Sends the Purchase event (fired when a Pix is generated). conversion_id is the payment transaction
// id: the same one the web pixel sends, so X counts it once. Never throws: tracking must not break checkout.
export async function sendXPurchase(opts: {
  conversionId: string;
  value: number; // amount charged, in BRL
  contents: XContent[];
  sourceUrl?: string;
  identifiers: XIdentifiers;
}): Promise<void> {
  const token = process.env["X_PIXEL_TOKEN"];
  const eventId = X_EVENTS.purchase as string;
  if (!token || !eventId || sent.has(opts.conversionId)) return;
  sent.add(opts.conversionId);
  try {
    const identifier = await buildIdentifier(opts.identifiers);
    if (!identifier) return;
    const res = await fetch(X_CONVERSION_API, {
      method: "POST",
      headers: { "X-Pixel-Token": token, "content-type": "application/json" },
      body: JSON.stringify({
        conversions: [
          {
            conversion_time: new Date().toISOString(),
            event_id: eventId,
            ...(opts.sourceUrl ? { event_source_url: opts.sourceUrl } : {}),
            conversion_id: opts.conversionId,
            value: opts.value.toFixed(2),
            price_currency: "BRL",
            number_items: opts.contents.reduce((n, c) => n + c.quantity, 0),
            contents: opts.contents.map((c) => ({
              content_id: c.id,
              content_name: c.name,
              content_price: c.price.toFixed(2),
              num_items: c.quantity,
            })),
            identifiers: [identifier],
          },
        ],
      }),
    });
    if (!res.ok) {
      sent.delete(opts.conversionId);
      console.error("X conversion failed", res.status);
    }
  } catch (err) {
    sent.delete(opts.conversionId);
    console.error("X conversion error", err instanceof Error ? err.message : "");
  }
}
