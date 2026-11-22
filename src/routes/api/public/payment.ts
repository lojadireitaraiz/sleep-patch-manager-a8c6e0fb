import { createFileRoute } from "@tanstack/react-router";
import qrcode from "qrcode-generator";
import { z } from "zod";
import { sendXPurchase } from "@/lib/x-conversions";
import { VIZZIONPAY_API, cardOutcome, cardReceiveBody, pixReceiveBody, screenStatus, vizzionHeaders } from "@/lib/vizzionpay";
// @ts-expect-error plain browser module without type declarations
import { buildOrder, isValidCpf, isValidPhone, isValidCep, normalizeCoupon, MAX_INSTALLMENTS } from "../../../../public/cart/cart-core.js";

// Creates the payment for a checkout order (Pix or card). Prices are always
// recomputed here from the kit list, never taken from the browser.
// Pix and card are charged through VizzionPay (keys in VIZZIONPAY_PUBLIC_KEY / VIZZIONPAY_SECRET_KEY, read only here).
// Card data is passed straight to VizzionPay: never store it, log it or echo it back.

const digits = (s: string) => s.replace(/\D/g, "");
const text = (max: number) => z.string().trim().min(1).max(max);

const Body = z.object({
  method: z.enum(["pix", "card"]),
  installments: z.number().int().min(1).max(MAX_INSTALLMENTS as number).optional().default(1),
  items: z
    .array(z.object({ id: z.enum(["kit-1", "kit-2", "kit-3", "bump-1"]), qty: z.number().int().min(1).max(20) }))
    .min(1)
    .max(10)
    .refine((items) => items.some((i) => i.id !== "bump-1"), "Escolha um kit"),
  coupon: z.string().max(40).nullish(),
  customer: z.object({
    name: z.string().trim().min(3).max(120),
    email: z.string().trim().email().max(160),
    document: z.string().refine((v) => isValidCpf(v), "CPF inválido"),
    phone: z.string().refine((v) => isValidPhone(v), "Telefone inválido"),
  }),
  address: z.object({
    zipcode: z.string().refine((v) => isValidCep(v), "CEP inválido"),
    street: text(160),
    number: text(20),
    complement: z.string().trim().max(80).optional().default(""),
    district: text(100),
    city: text(100),
    state: z.string().trim().length(2),
  }),
  tracking: z.record(z.string().max(200)).optional(),
  card: z
    .object({
      number: z.string().regex(/^\d{13,19}$/),
      holderName: z.string().trim().min(3).max(60),
      expiryMonth: z.string().regex(/^(0[1-9]|1[0-2])$/),
      expiryYear: z.string().regex(/^20\d{2}$/),
      cvv: z.string().regex(/^\d{3,4}$/),
    })
    .optional(),
  device: z
    .object({
      http_browser_language: z.string().max(20),
      http_browser_color_depth: z.number().int().min(0).max(64),
      http_browser_screen_height: z.number().int().min(0).max(20000),
      http_browser_screen_width: z.number().int().min(0).max(20000),
      http_browser_time_difference: z.number().int().min(-900).max(900),
      http_browser_java_enabled: z.boolean(),
      http_browser_javascript_enabled: z.boolean(),
    })
    .partial()
    .optional(),
});

const FIELD_LABELS: Record<string, string> = {
  name: "Nome", email: "E-mail", document: "CPF", phone: "Celular", zipcode: "CEP", street: "Rua",
  number: "Número", district: "Bairro", city: "Cidade", state: "Estado",
  holderName: "Nome no cartão", expiryMonth: "Validade", expiryYear: "Validade", cvv: "CVV",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });

export const Route = createFileRoute("/api/public/payment")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let parsed;
        try {
          parsed = Body.safeParse(await request.json());
        } catch {
          return json({ error: "Pedido inválido." }, 400);
        }
        if (!parsed.success) {
          const fields = [...new Set(parsed.error.issues.map((i) => String(i.path[i.path.length - 1])))];
          const labels = fields.map((f) => FIELD_LABELS[f]).filter(Boolean);
          return json({ error: labels.length ? `Confira: ${labels.join(", ")}.` : "Confira os dados do pedido." }, 400);
        }
        const { items, coupon, address } = parsed.data;
        const order = buildOrder(items, { coupon: normalizeCoupon(coupon), cep: digits(address.zipcode) }, new URL(request.url).origin);
        if (!order.products.length || order.totals.total <= 0) return json({ error: "Seu carrinho está vazio." }, 400);

        const publicKey = process.env["VIZZIONPAY_PUBLIC_KEY"];
        const secretKey = process.env["VIZZIONPAY_SECRET_KEY"];
        if (!publicKey || !secretKey) return json({ error: "Os pagamentos estão sendo configurados. Tente novamente em breve." }, 503);

        const code = "PS" + Date.now().toString(36).toUpperCase().slice(-5) + Math.random().toString(36).slice(2, 5).toUpperCase();
        const isCard = parsed.data.method === "card";
        if (isCard && !parsed.data.card) return json({ error: "Confira os dados do cartão." }, 400);
        const origin = new URL(request.url).origin;
        // Only public https origins: VizzionPay's firewall blocks requests whose callbackUrl points to localhost.
        const callbackUrl = /^https:\/\//.test(origin) && !/localhost|127\.0\.0\.1/.test(origin) ? `${origin}/api/public/vizzionpay-webhook` : undefined;
        const ip = (request.headers.get("cf-connecting-ip") || request.headers.get("x-forwarded-for") || "").split(",")[0]!.trim().slice(0, 45);
        const body = isCard
          ? cardReceiveBody(order, parsed.data, code, callbackUrl, parsed.data.card!, parsed.data.installments, ip)
          : pixReceiveBody(order, parsed.data, code, callbackUrl);
        const fail = isCard ? "Não foi possível processar o cartão agora. Tente novamente em instantes ou pague com Pix." : "Não foi possível gerar o Pix agora. Tente novamente em instantes.";
        let data: any;
        let httpStatus = 0;
        try {
          const res = await fetch(`${VIZZIONPAY_API}/${isCard ? "card" : "pix"}/receive`, {
            method: "POST",
            headers: { "content-type": "application/json", accept: "application/json", ...vizzionHeaders(publicKey, secretKey) },
            body: JSON.stringify(body),
          });
          httpStatus = res.status;
          data = await res.json().catch(() => ({}));
        } catch (err) {
          console.error("VizzionPay create error", isCard ? "card" : "pix", err instanceof Error ? err.message : "");
          return json({ error: fail }, 424);
        }
        if (httpStatus < 200 || httpStatus >= 300 || !data?.transactionId) {
          // Never log the request body (it may hold card data); only the gateway's error code and field paths.
          const paths = Array.isArray(data?.details) ? data.details.map((d: any) => [].concat(d?.path ?? []).join(".")).join(",") : "";
          console.error("VizzionPay create failed", isCard ? "card" : "pix", httpStatus, String(data?.errorCode ?? ""), String(data?.message ?? "").slice(0, 200), paths);
          // VizzionPay answers this when the account has no card acquirer enabled: not the buyer's fault.
          const noAcquirer = /adquirente dispon/i.test(String(data?.message ?? ""));
          if (isCard && noAcquirer) return json({ error: "O pagamento com cartão está indisponível no momento. Escolha Pix para finalizar seu pedido, com aprovação imediata." }, 424);
          const msg = httpStatus === 400 || httpStatus === 422 ? (isCard ? "Confira os dados do cartão e tente novamente." : "Não foi possível gerar o Pix. Confira seus dados e tente novamente.") : fail;
          return json({ error: msg }, 424);
        }

        const transaction: string = String(data.transactionId);
        const amount = order.totals.total / 100;

        // Purchase event for X, sent once per payment (conversion_id = transaction id, same one the browser sends).
        const firePurchase = async (txId: string) =>
          sendXPurchase({
            conversionId: txId,
            value: amount,
            contents: (order.products as { code: string; name: string; unit_price: number; quantity: number }[]).map((p) => ({
              id: p.code,
              name: p.name,
              price: p.unit_price / 100,
              quantity: p.quantity,
            })),
            sourceUrl: `${origin}/checkout`,
            identifiers: {
              email: parsed.data.customer.email,
              phone: parsed.data.customer.phone,
              ip,
              userAgent: request.headers.get("user-agent") || undefined,
              twclid: parsed.data.tracking?.["twclid"],
            },
          });

        if (isCard) {
          const outcome = cardOutcome(data);
          if (outcome === "PAID") {
            await firePurchase(transaction);
            return json({ status: "PAID", code, amount, transaction });
          }
          // The public key is meant for the browser 3DS SDK (the secret key never leaves the server).
          if (outcome === "NEEDS_3DS") return json({ status: "PENDING_3DS", code, amount, transaction, threeDS: { publicKey } });
          if (outcome === "PENDING") return json({ status: "PENDING", code, amount, transaction });
          console.error("VizzionPay card refused", String(data.status ?? ""), String(data.transactionStatus ?? ""));
          return json({ error: "Pagamento recusado pelo banco. Confira os dados, tente outro cartão ou pague com Pix." }, 402);
        }

        const pix = data.pix?.code;
        if (typeof pix !== "string" || !pix) return json({ error: "Não foi possível gerar o Pix agora. Tente novamente." }, 424);
        // We draw the QR Code from the copy-and-paste code (VizzionPay recommends rendering it from `code`).
        let qrSvg = "";
        try {
          const qr = qrcode(0, "M");
          qr.addData(pix);
          qr.make();
          qrSvg = qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
        } catch {
          /* the copy-and-paste code still works without the image */
        }
        await firePurchase(transaction);
        const expiresAt = typeof data.pix?.expiresAt === "string" ? data.pix.expiresAt : null;
        return json({ transaction, code, amount, status: screenStatus(data.transactionStatus ?? data.status), pix, qrSvg, expiresAt });
      },
    },
  },
});
