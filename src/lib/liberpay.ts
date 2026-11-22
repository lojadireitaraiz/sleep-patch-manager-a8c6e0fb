// LiberPay (https://api.liberpay.pro): OAuth2 client_credentials token + Pix deposit + status check.
// Body builders are pure (no secrets) so the money rules can be tested. LiberPay takes amounts in reais.
// Card data must never be sent to LiberPay or our server (it is captured by the acquirer's own browser SDK).

export type OrderProduct = { code: string; name: string; unit_price: number; quantity: number };
export type PricedOrder = {
  products: OrderProduct[];
  totals: { products: number; shipping: number; discount: number; total: number; currency: string };
};
export type ChargeInput = {
  customer: { name: string; email: string; document: string; phone: string };
  address: { zipcode: string; street: string; number: string; complement: string; district: string; city: string; state: string };
  tracking?: Record<string, string> | undefined;
};

export const LIBERPAY_API = "https://api.liberpay.pro";

const digits = (s: string) => s.replace(/\D/g, "");
const reais = (cents: number) => Math.round(cents) / 100;

// "11999998888": DDD + number, without the 55 country code (the format LiberPay documents).
export function phoneForGateway(phone: string) {
  const d = digits(phone);
  return d.length > 11 && d.startsWith("55") ? d.slice(2) : d;
}

// Pix deposit. amount = order total (products + shipping − discount), already priced on the server.
export function pixDepositBody(order: PricedOrder, input: ChargeInput, externalId: string, origin: string) {
  const { customer, address, tracking = {} } = input;
  const utm = Object.fromEntries(
    ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"].filter((k) => tracking[k]).map((k) => [k, tracking[k]]),
  );
  return {
    amount: reais(order.totals.total),
    external_id: externalId,
    payment_method: "pix",
    payer: { name: customer.name, document: digits(customer.document), email: customer.email, phone: phoneForGateway(customer.phone) },
    metadata: {
      provider: "PatchSleep",
      user_email: customer.email,
      order_id: externalId,
      checkout_url: `${origin}/checkout`,
      shop_url: origin,
      entrega: `${address.street}, ${address.number}${address.complement ? ` - ${address.complement}` : ""} - ${address.district}, ${address.city}/${address.state.toUpperCase()} - CEP ${digits(address.zipcode)}`,
      itens: order.products.map((p) => `${p.quantity}x ${p.name}`).join("; "),
      ...utm,
    },
  };
}

// LiberPay status (pending, paid, failed, cancelled, refunded, chargeback...) -> what our checkout screens understand.
export function screenStatus(status: unknown) {
  const s = String(status || "pending").toLowerCase();
  if (s === "paid" || s === "approved" || s === "completed") return "PAID";
  if (s === "cancelled" || s === "canceled" || s === "expired") return "CANCELLED";
  if (s === "failed" || s === "rejected" || s === "refunded" || s === "chargeback" || s === "error") return "FAILED";
  return "PENDING";
}

// A fresh token for each request, as LiberPay asks. Server-only: callers pass the secrets from process.env.
// Throws with the HTTP status so callers can tell "IP not authorized" (403) apart from bad keys (401).
export async function liberpayToken(clientId: string, clientSecret: string): Promise<string> {
  const res = await fetch(`${LIBERPAY_API}/auth/token`, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({ client_id: clientId, client_secret: clientSecret }),
  });
  const data = (await res.json().catch(() => ({}))) as { token?: string; error?: string };
  if (!res.ok || !data.token) throw new Error(`LiberPay auth ${res.status} ${String(data.error ?? "").slice(0, 120)}`);
  return data.token;
}
