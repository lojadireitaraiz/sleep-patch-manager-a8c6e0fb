// Meta Conversions API through the project's authenticated connector. Never import this module
// from browser code and never put the access token in the repository or a VITE_ variable.
// @ts-expect-error plain browser module without type declarations
import { META_PIXEL_ID, META_CONSENT_NOTICE } from "../../public/meta/meta-core.js";

const GRAPH_VERSION = "v24.0";
const GATEWAY = "https://connector-gateway.lovable.dev/udc_meta_conversions_api_patchsleep";
const CONSENT_COUNTRIES = new Set(
  "AT,BE,BG,HR,CY,CZ,DK,EE,FI,FR,DE,GR,HU,IE,IT,LV,LT,LU,MT,NL,PL,PT,RO,SK,SI,ES,SE,IS,LI,NO,GB,CH,RE,GP,MQ,GF,YT,MF,AX,CA".split(","),
);
const YEAR_MS = 365 * 86_400_000;

export type MetaConsent = { choice: "granted" | "regional"; at: number; region: string; notice: string };

export function metaConsentPermits(consent: MetaConsent, now = Date.now()): boolean {
  if (!Number.isFinite(consent.at) || now - consent.at > YEAR_MS || consent.at > now + 300_000) return false;
  if (consent.choice === "granted") return consent.notice === META_CONSENT_NOTICE && consent.region.length > 0;
  return consent.choice === "regional" && /^[A-Z]{2}$/.test(consent.region) && !CONSENT_COUNTRIES.has(consent.region) && consent.region !== "XX" && consent.region !== "T1";
}

export type MetaPurchaseInput = {
  transaction: string;
  value: number;
  eventTime: number;
  sourceUrl: string;
  userAgent: string;
  ip?: string | undefined;
  fbp?: string | undefined;
  fbc?: string | undefined;
  consent: MetaConsent;
};

export function buildMetaPurchaseEvent(opts: MetaPurchaseInput) {
  return {
    event_name: "Purchase",
    event_time: opts.eventTime,
    action_source: "website",
    event_source_url: opts.sourceUrl,
    event_id: opts.transaction,
    user_data: {
      client_user_agent: opts.userAgent,
      ...(opts.ip ? { client_ip_address: opts.ip } : {}),
      ...(opts.fbp ? { fbp: opts.fbp } : {}),
      ...(opts.fbc ? { fbc: opts.fbc } : {}),
    },
    custom_data: { value: opts.value, currency: "BRL" },
  };
}

const sent = new Set<string>();

export async function sendMetaPurchase(opts: MetaPurchaseInput): Promise<{ ok: boolean; status: number; error?: string }> {
  if (!META_PIXEL_ID || !metaConsentPermits(opts.consent)) return { ok: false, status: 403, error: "Publicidade sem permissão." };
  if (sent.has(opts.transaction)) return { ok: true, status: 200 };
  const lovableKey = process.env["LOVABLE_API_KEY"];
  const connectionKey = process.env["UDC_META_CONVERSIONS_API_PATCHSLEEP_API_KEY"];
  if (!lovableKey || !connectionKey) return { ok: false, status: 503, error: "Conexão da Meta indisponível." };

  sent.add(opts.transaction);
  try {
    const res = await fetch(`${GATEWAY}/${GRAPH_VERSION}/${META_PIXEL_ID as string}/events`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${lovableKey}`,
        "X-Connection-Api-Key": connectionKey,
        "content-type": "application/json",
        accept: "application/json",
      },
      body: JSON.stringify({ data: [buildMetaPurchaseEvent(opts)], partner_agent: "lovable" }),
    });
    const responseText = await res.text();
    if (!res.ok) {
      sent.delete(opts.transaction);
      const providerError = responseText.slice(0, 1000);
      console.error("Meta conversion failed", res.status, providerError);
      return { ok: false, status: res.status, error: providerError };
    }
    return { ok: true, status: res.status };
  } catch (error) {
    sent.delete(opts.transaction);
    console.error("Meta conversion error", error instanceof Error ? error.message : "");
    return { ok: false, status: 424, error: "Não foi possível contatar a Meta." };
  }
}
