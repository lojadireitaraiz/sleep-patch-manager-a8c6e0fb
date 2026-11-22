import { describe, expect, it } from "vitest";
// @ts-expect-error plain browser module without type declarations
import { buildOrder } from "../../public/cart/cart-core.js";
import { cardChargeBody, chargeItems, crazypayAuth, pixChargeBody, screenStatus } from "@/lib/crazypay";

const input = {
  customer: { name: "Maria Souza", email: "maria@email.com", document: "529.982.247-25", phone: "(11) 98888-7777" },
  address: { zipcode: "01310-100", street: "Av. Paulista", number: "1000", complement: "", district: "Bela Vista", city: "São Paulo", state: "sp" },
};
const hook = "https://loja.test/api/public/crazypay-webhook";
const sum = (items: { unit_price: number; quantity: number }[]) => items.reduce((s, i) => s + i.unit_price * i.quantity, 0);

describe("CrazyPay Pix charge", () => {
  it("1 pacote + frete is charged R$78,90 (7890 cents) with shipping as its own item", () => {
    const order = buildOrder([{ id: "kit-1", qty: 1 }], { cep: "01310100" });
    const body = pixChargeBody(order, input, "PS1", hook);
    expect(body.payment_method).toBe("pix");
    expect(body.amount).toBe(7890);
    expect(body.items.find((i) => i.title === "Frete")?.unit_price).toBe(1990);
    expect(sum(body.items)).toBe(7890);
    expect(body.pix).toEqual({ expires_in_days: 1 });
    expect(body.postback_url).toBe(hook);
  });

  it("with coupon PRIMEIRA15 the items still add up to the discounted total", () => {
    const order = buildOrder([{ id: "kit-1", qty: 1 }, { id: "kit-2", qty: 2 }], { coupon: "PRIMEIRA15", cep: "01310100" });
    expect(order.totals.total).toBe(21505); // (59 + 2×97) − 15% = R$215,05
    expect(sum(chargeItems(order))).toBe(order.totals.total);
  });

  it("sends CPF as digits and the phone as digits with country code 55", () => {
    const body = pixChargeBody(buildOrder([{ id: "kit-2", qty: 1 }], { cep: "01310100" }), input, "PS1", hook);
    expect(body.customer.document).toEqual({ type: "cpf", number: "52998224725" });
    expect(body.customer.phone).toBe("5511988887777");
    expect(body.metadata.pedido_id).toBe("PS1");
  });
});

describe("CrazyPay card charge", () => {
  it("charges the order total by credit card with the chosen installments", () => {
    const order = buildOrder([{ id: "kit-3", qty: 1 }], { cep: "01310100" });
    const card = { number: "4111111111111111", holderName: "MARIA SOUZA", expiryMonth: "08", expiryYear: "2029", cvv: "123" };
    const body = cardChargeBody(order, input, "PS1", hook, card, 5);
    expect(body.payment_method).toBe("credit_card");
    expect(body.amount).toBe(12700);
    expect(body.installments).toBe(5);
    expect(body.card).toEqual({ number: "4111111111111111", holder_name: "MARIA SOUZA", expiration_month: 8, expiration_year: 2029, cvv: "123" });
    expect(sum(body.items)).toBe(12700);
  });

  it("turns the typed card into month and 4-digit year", async () => {
    const { cardForGateway } = await import("@/lib/checkout-form");
    expect(cardForGateway({ number: "4111 1111 1111 1111", holder: " MARIA  SOUZA ", expiry: "08/29", cvv: "123" })).toEqual({
      number: "4111111111111111", holderName: "MARIA SOUZA", expiryMonth: "08", expiryYear: "2029", cvv: "123",
    });
  });
});

describe("CrazyPay auth and status", () => {
  it("joins public and secret key as Basic base64(PUBLIC:SECRET)", () => {
    expect(crazypayAuth("pub", "sec")).toBe("Basic " + btoa("pub:sec"));
  });
  it("shows an expired Pix as cancelled and keeps PAID", () => {
    expect(screenStatus("EXPIRED")).toBe("CANCELLED");
    expect(screenStatus("paid")).toBe("PAID");
  });
});
