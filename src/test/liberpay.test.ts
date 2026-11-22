import { describe, expect, it } from "vitest";
// @ts-expect-error plain browser module without type declarations
import { buildOrder } from "../../public/cart/cart-core.js";
import { phoneForGateway, pixDepositBody, screenStatus } from "@/lib/liberpay";

const input = {
  customer: { name: "Maria Souza", email: "maria@email.com", document: "529.982.247-25", phone: "(11) 98888-7777" },
  address: { zipcode: "01310-100", street: "Av. Paulista", number: "1000", complement: "", district: "Bela Vista", city: "São Paulo", state: "sp" },
};
const origin = "https://patchsleep.shop";

describe("LiberPay Pix deposit", () => {
  it("1 pacote + frete is charged R$78,90 in reais", () => {
    const body = pixDepositBody(buildOrder([{ id: "kit-1", qty: 1 }], { cep: "01310100" }), input, "PS1", origin);
    expect(body.amount).toBe(78.9);
    expect(body.payment_method).toBe("pix");
    expect(body.external_id).toBe("PS1");
  });

  it("with coupon PRIMEIRA15 the amount is the discounted total R$215,05", () => {
    const order = buildOrder([{ id: "kit-1", qty: 1 }, { id: "kit-2", qty: 2 }], { coupon: "PRIMEIRA15", cep: "01310100" });
    expect(pixDepositBody(order, input, "PS1", origin).amount).toBe(215.05);
  });

  it("sends the five required metadata fields", () => {
    const body = pixDepositBody(buildOrder([{ id: "kit-2", qty: 1 }], { cep: "01310100" }), input, "PS9", origin);
    expect(body.metadata).toMatchObject({
      provider: "PatchSleep",
      user_email: "maria@email.com",
      order_id: "PS9",
      checkout_url: "https://patchsleep.shop/checkout",
      shop_url: "https://patchsleep.shop",
    });
  });

  it("sends CPF and phone as digits, phone without the 55 country code", () => {
    const body = pixDepositBody(buildOrder([{ id: "kit-2", qty: 1 }], { cep: "01310100" }), input, "PS1", origin);
    expect(body.payer.document).toBe("52998224725");
    expect(body.payer.phone).toBe("11988887777");
    expect(phoneForGateway("+55 (11) 98888-7777")).toBe("11988887777");
  });
});

describe("LiberPay status", () => {
  it("maps paid to PAID, cancelled to CANCELLED, failed/refunded to FAILED and pending to PENDING", () => {
    expect(screenStatus("paid")).toBe("PAID");
    expect(screenStatus("cancelled")).toBe("CANCELLED");
    expect(screenStatus("failed")).toBe("FAILED");
    expect(screenStatus("refunded")).toBe("FAILED");
    expect(screenStatus("pending")).toBe("PENDING");
  });
});
