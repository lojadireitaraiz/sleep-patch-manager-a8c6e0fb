// Builds the CrazyPay "create transaction" body from an order priced by buildOrder (cart-core.js).
// Pure (no secrets, no network) so the money rules can be tested. All amounts are in cents.

export type OrderProduct = { code: string; name: string; unit_price: number; quantity: number };
export type PricedOrder = {
  products: OrderProduct[];
  totals: { products: number; shipping: number; discount: number; total: number; currency: string };
};
export type ChargeItem = { title: string; unit_price: number; quantity: number; tangible: boolean; external_ref?: string };
export type ChargeInput = {
  customer: { name: string; email: string; document: string; phone: string };
  address: { zipcode: string; street: string; number: string; complement: string; district: string; city: string; state: string };
  tracking?: Record<string, string> | undefined;
};
export type CardInput = { number: string; holderName: string; expiryMonth: string; expiryYear: string; cvv: string };

export const CRAZYPAY_API = "https://api.crazypay.app/v1";

const digits = (s: string) => s.replace(/\D/g, "");

// Items always add up to the order total (CrazyPay requires it): a coupon discount is spread
// over the product lines (each becomes one line with its total), the last line takes the rounding.
export function chargeItems(order: PricedOrder): ChargeItem[] {
  const { discount, shipping } = order.totals;
  let items: ChargeItem[];
  if (discount > 0) {
    const base = order.products.map((p) => p.unit_price * p.quantity);
    const sum = base.reduce((s, n) => s + n, 0);
    let left = discount;
    items = order.products.map((p, i) => {
      const share = i === order.products.length - 1 ? left : Math.round((discount * base[i]!) / sum);
      left -= share;
      return { title: p.quantity > 1 ? `${p.name} x${p.quantity}` : p.name, unit_price: base[i]! - share, quantity: 1, tangible: true, external_ref: p.code };
    });
  } else {
    items = order.products.map((p) => ({ title: p.name, unit_price: p.unit_price, quantity: p.quantity, tangible: true, external_ref: p.code }));
  }
  if (shipping > 0) items.push({ title: "Frete", unit_price: shipping, quantity: 1, tangible: false, external_ref: "frete" });
  return items;
}

// CrazyPay wants the phone as digits with country code (55 + DDD + number).
export function phoneForGateway(phone: string) {
  const d = digits(phone);
  return d.startsWith("55") && d.length >= 12 ? d : `55${d}`;
}

function baseCharge(order: PricedOrder, input: ChargeInput, ref: string, postbackUrl: string, ip: string) {
  const { customer, address, tracking = {} } = input;
  const utm = Object.fromEntries(
    ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"].filter((k) => tracking[k]).map((k) => [k, tracking[k]]),
  );
  return {
    amount: order.totals.total,
    customer: {
      name: customer.name,
      email: customer.email,
      document: { type: "cpf", number: digits(customer.document) },
      phone: phoneForGateway(customer.phone),
    },
    items: chargeItems(order),
    postback_url: postbackUrl,
    // The delivery address goes in metadata: CrazyPay does not document the shipping.address fields.
    metadata: {
      pedido_id: ref,
      entrega: `${address.street}, ${address.number}${address.complement ? ` - ${address.complement}` : ""} - ${address.district}, ${address.city}/${address.state.toUpperCase()} - CEP ${digits(address.zipcode)}`,
      ...utm,
    },
    ...(ip ? { ip } : {}),
  };
}

export function pixChargeBody(order: PricedOrder, input: ChargeInput, ref: string, postbackUrl: string, ip = "") {
  return { ...baseCharge(order, input, ref, postbackUrl, ip), payment_method: "pix", pix: { expires_in_days: 1 } };
}

// The card goes straight to CrazyPay; it is never stored or logged.
export function cardChargeBody(order: PricedOrder, input: ChargeInput, ref: string, postbackUrl: string, card: CardInput, installments: number, ip = "") {
  return {
    ...baseCharge(order, input, ref, postbackUrl, ip),
    payment_method: "credit_card",
    installments,
    card: {
      number: digits(card.number),
      holder_name: card.holderName,
      expiration_month: Number(card.expiryMonth),
      expiration_year: Number(card.expiryYear),
      cvv: digits(card.cvv),
    },
  };
}

// Basic auth header: base64("PUBLIC_KEY:SECRET_KEY").
export function crazypayAuth(publicKey: string, secretKey: string) {
  return "Basic " + btoa(`${publicKey}:${secretKey}`);
}

// CrazyPay status -> what our checkout screens understand (an expired Pix shows as CANCELLED).
export function screenStatus(status: unknown) {
  const s = String(status || "PENDING").toUpperCase();
  if (s === "EXPIRED") return "CANCELLED";
  if (s === "ERROR") return "FAILED";
  return s;
}
