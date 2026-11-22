import { describe, expect, it } from "vitest";
// @ts-expect-error plain browser module without type declarations
import { buildOrder } from "../../public/cart/cart-core.js";
import { cardOutcome, cardReceiveBody, phoneForGateway, phoneIntl, pixReceiveBody, screenStatus, threeDsParams, vizzionHeaders } from "@/lib/vizzionpay";

const input = {
  customer: { name: "Maria Souza", email: "maria@email.com", document: "529.982.247-25", phone: "(11) 98888-7777" },
  address: { zipcode: "01310-100", street: "Av. Paulista", number: "1000", complement: "", district: "Bela Vista", city: "São Paulo", state: "sp" },
};
const hook = "https://loja.test/api/public/vizzionpay-webhook";
// VizzionPay's rule: amount = Σ price × quantity + shippingFee − discount (in reais).
const recompute = (b: { products: { price: number; quantity: number }[]; shippingFee?: number; discount?: number }) =>
  Math.round((b.products.reduce((s, p) => s + p.price * p.quantity, 0) + (b.shippingFee ?? 0) - (b.discount ?? 0)) * 100) / 100;

describe("VizzionPay Pix charge", () => {
  it("1 pacote + frete is charged R$78,90 with R$19,90 shipping", () => {
    const body = pixReceiveBody(buildOrder([{ id: "kit-1", qty: 1 }], { cep: "01310100" }), input, "PS1", hook);
    expect(body.amount).toBe(78.9);
    expect(body.shippingFee).toBe(19.9);
    expect(recompute(body)).toBe(78.9);
    expect(body.callbackUrl).toBe(hook);
    expect(body.identifier).toBe("PS1");
  });

  it("with coupon PRIMEIRA15 the amount is the discounted total R$215,05", () => {
    const order = buildOrder([{ id: "kit-1", qty: 1 }, { id: "kit-2", qty: 2 }], { coupon: "PRIMEIRA15", cep: "01310100" });
    const body = pixReceiveBody(order, input, "PS1", hook);
    expect(body.amount).toBe(215.05);
    expect(recompute(body)).toBe(215.05);
  });

  it("sends CPF as digits and the phone in Brazilian format", () => {
    const body = pixReceiveBody(buildOrder([{ id: "kit-2", qty: 1 }], { cep: "01310100" }), input, "PS1", hook);
    expect(body.client.document).toBe("52998224725");
    expect(body.client.phone).toBe("(11) 98888-7777");
    expect(phoneForGateway("5511988887777")).toBe("(11) 98888-7777");
  });
});

describe("VizzionPay card charge", () => {
  it("charges the order total with the chosen installments and card expiry as YYYY-MM", () => {
    const order = buildOrder([{ id: "kit-3", qty: 1 }], { cep: "01310100" });
    const card = { number: "4111 1111 1111 1111", holderName: "MARIA SOUZA", expiryMonth: "08", expiryYear: "2031", cvv: "123" };
    const body = cardReceiveBody(order, input, "PS1", hook, card, 3, "200.1.2.3");
    expect(body.amount).toBe(order.totals.total / 100);
    expect(body.installments).toBe(3);
    expect(body.card).toEqual({ number: "4111111111111111", owner: "MARIA SOUZA", expiresAt: "2031-08", cvv: "123" });
    expect(body.clientIp).toBe("200.1.2.3");
    expect(body.client.address).toMatchObject({ country: "BR", zipCode: "01310-100", state: "SP", neighborhood: "Bela Vista" });
  });
});

describe("VizzionPay helpers", () => {
  it("sends the keys in x-public-key / x-secret-key headers", () => {
    expect(vizzionHeaders("pub", "sec")).toEqual({ "x-public-key": "pub", "x-secret-key": "sec" });
  });
  it("maps COMPLETED to PAID, EXPIRED to CANCELLED and REJECTED to FAILED", () => {
    expect(screenStatus("COMPLETED")).toBe("PAID");
    expect(screenStatus("EXPIRED")).toBe("CANCELLED");
    expect(screenStatus("REJECTED")).toBe("FAILED");
    expect(screenStatus("OK")).toBe("PENDING");
  });
});

describe("VizzionPay card outcome", () => {
  it("a stored COMPLETED status means the card was approved", () => {
    expect(cardOutcome({ status: "OK", transactionStatus: "COMPLETED" })).toBe("PAID");
  });
  it("needThreeDs sends the buyer to the bank confirmation", () => {
    expect(cardOutcome({ status: "PENDING", transactionStatus: "PENDING", needThreeDs: true })).toBe("NEEDS_3DS");
  });
  it("REJECTED or FAILED is a refused card", () => {
    expect(cardOutcome({ status: "REJECTED" })).toBe("FAILED");
    expect(cardOutcome({ status: "OK", transactionStatus: "FAILED" })).toBe("FAILED");
  });
  it("anything else waits for the final status", () => {
    expect(cardOutcome({ status: "PENDING", transactionStatus: "PENDING" })).toBe("PENDING");
  });
});

describe("VizzionPay 3DS data", () => {
  it("formats card expiry as numbers, the address for Brazil and the phone with +55", () => {
    const card = { number: "4111 1111 1111 1111", holderName: "MARIA SOUZA", expiryMonth: "08", expiryYear: "2031", cvv: "123" };
    const p = threeDsParams(card, input.address, input.customer);
    expect(p.card).toEqual({ number: "4111111111111111", holderName: "MARIA SOUZA", expiration: { month: 8, year: 2031 } });
    expect(p.billingAddress).toMatchObject({ regionCode: "SP", country: "BRA", postalCode: "01310-100", neighborhood: "Bela Vista" });
    expect(p.customer.document).toBe("52998224725");
    expect(phoneIntl("(11) 98888-7777")).toBe("+55 11 98888-7777");
  });
  it("never includes the CVV", () => {
    const card = { number: "4111111111111111", holderName: "MARIA SOUZA", expiryMonth: "08", expiryYear: "2031", cvv: "123" };
    expect(JSON.stringify(threeDsParams(card, input.address, input.customer))).not.toContain("cvv");
  });
});
