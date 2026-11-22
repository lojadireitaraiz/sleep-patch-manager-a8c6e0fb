// Builds the VizzionPay request bodies from an order priced by buildOrder (cart-core.js, cents).
// Pure (no secrets, no network) so the money rules can be tested. VizzionPay takes amounts in reais.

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
export type CardInput = { number: string; holderName: string; expiryMonth: string; expiryYear: string; cvv: string };

export const VIZZIONPAY_API = "https://app.vizzionpay.com.br/api/v1/gateway";
// Browser 3D Secure SDK (version pinned with its integrity hash, as the docs require).
export const VIZZIONPAY_3DS_SDK = {
  src: "https://app.vizzionpay.com.br/sdk/v1/1.0.0/3ds.js",
  integrity: "sha384-MnuCKMva2/ZY14UXBhisMhe42LC5iWechvPVYX9fgCKPskuZeqEBwKbPWPHYYq+5",
};

const digits = (s: string) => s.replace(/\D/g, "");
const reais = (cents: number) => Math.round(cents) / 100;

export function vizzionHeaders(publicKey: string, secretKey: string) {
  return { "x-public-key": publicKey, "x-secret-key": secretKey };
}

// "(11) 98888-7777" — the Brazilian format VizzionPay documents.
export function phoneForGateway(phone: string) {
  let d = digits(phone);
  if (d.length > 11 && d.startsWith("55")) d = d.slice(2);
  return d.length === 11 ? `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}` : `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
}

// amount = Σ price × quantity + shippingFee − discount (VizzionPay's rule); all from our cents.
// callbackUrl is left out when undefined (local/dev origins: VizzionPay's firewall rejects them).
function baseCharge(order: PricedOrder, input: ChargeInput, identifier: string, callbackUrl: string | undefined) {
  const { customer, address, tracking = {} } = input;
  const utm = Object.fromEntries(
    ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"].filter((k) => tracking[k]).map((k) => [k, tracking[k]]),
  );
  return {
    identifier,
    amount: reais(order.totals.total),
    ...(order.totals.shipping > 0 ? { shippingFee: reais(order.totals.shipping) } : {}),
    ...(order.totals.discount > 0 ? { discount: reais(order.totals.discount) } : {}),
    client: {
      name: customer.name,
      email: customer.email,
      phone: phoneForGateway(customer.phone),
      document: digits(customer.document),
    },
    products: order.products.map((p) => ({ id: p.code, name: p.name, quantity: p.quantity, price: reais(p.unit_price), physical: true })),
    ...(callbackUrl ? { callbackUrl } : {}),
    metadata: {
      provider: "PatchSleep",
      orderId: identifier,
      entrega: `${address.street}, ${address.number}${address.complement ? ` - ${address.complement}` : ""} - ${address.district}, ${address.city}/${address.state.toUpperCase()} - CEP ${digits(address.zipcode)}`,
      ...utm,
    },
  };
}

export function pixReceiveBody(order: PricedOrder, input: ChargeInput, identifier: string, callbackUrl: string | undefined) {
  return baseCharge(order, input, identifier, callbackUrl);
}

// The card goes straight to VizzionPay; it is never stored or logged.
export function cardReceiveBody(order: PricedOrder, input: ChargeInput, identifier: string, callbackUrl: string | undefined, card: CardInput, installments: number, ip: string) {
  const base = baseCharge(order, input, identifier, callbackUrl);
  const zip = digits(input.address.zipcode);
  return {
    ...base,
    clientIp: ip || "0.0.0.0",
    installments,
    client: {
      ...base.client,
      address: {
        country: "BR",
        zipCode: `${zip.slice(0, 5)}-${zip.slice(5)}`,
        state: input.address.state.toUpperCase(),
        city: input.address.city,
        neighborhood: input.address.district,
        street: input.address.street,
        number: input.address.number,
        ...(input.address.complement ? { complement: input.address.complement } : {}),
      },
    },
    card: {
      number: digits(card.number),
      owner: card.holderName,
      expiresAt: `${card.expiryYear}-${card.expiryMonth}`,
      cvv: digits(card.cvv),
    },
  };
}

// VizzionPay status -> what our checkout screens understand.
// Creation answers OK/PENDING/FAILED/REJECTED/CANCELED; the stored status is PENDING/COMPLETED/FAILED/REFUNDED/CHARGED_BACK/EXPIRED.
export function screenStatus(status: unknown) {
  const s = String(status || "PENDING").toUpperCase();
  if (s === "COMPLETED" || s === "PAID" || s === "APPROVED") return "PAID";
  if (s === "EXPIRED" || s === "CANCELED" || s === "CANCELLED") return "CANCELLED";
  if (s === "FAILED" || s === "REJECTED" || s === "REFUNDED" || s === "CHARGED_BACK" || s === "ERROR") return "FAILED";
  return "PENDING";
}

// What to do after creating a card charge. `transactionStatus` is the stored status (COMPLETED = paid);
// `needThreeDs` means the browser must run the 3D Secure SDK before the bank decides.
export type CardOutcome = "PAID" | "NEEDS_3DS" | "PENDING" | "FAILED";
export function cardOutcome(res: { status?: unknown; transactionStatus?: unknown; needThreeDs?: unknown }): CardOutcome {
  const s = String(res.status || "").toUpperCase();
  const t = String(res.transactionStatus || "").toUpperCase();
  if (t === "COMPLETED") return "PAID";
  if (res.needThreeDs === true) return "NEEDS_3DS";
  if (["FAILED", "REJECTED", "CANCELED", "CANCELLED"].includes(s) || ["FAILED", "EXPIRED", "REFUNDED", "CHARGED_BACK"].includes(t)) return "FAILED";
  return "PENDING";
}

// "+55 11 98888-7777", the international format the 3DS SDK documents.
export function phoneIntl(phone: string) {
  return `+55 ${phoneForGateway(phone).replace(/[()]/g, "")}`;
}

// Data the browser 3DS SDK needs (card stays in the browser; never sent to our server again or stored).
export function threeDsParams(card: CardInput, address: ChargeInput["address"], customer: ChargeInput["customer"]) {
  const zip = digits(address.zipcode);
  return {
    card: { number: digits(card.number), holderName: card.holderName, expiration: { month: Number(card.expiryMonth), year: Number(card.expiryYear) } },
    billingAddress: {
      street: address.street,
      number: address.number,
      neighborhood: address.district,
      city: address.city,
      regionCode: address.state.toUpperCase(),
      country: "BRA",
      postalCode: `${zip.slice(0, 5)}-${zip.slice(5)}`,
    },
    customer: { name: customer.name, email: customer.email, document: digits(customer.document), phone: phoneIntl(customer.phone) },
  };
}
