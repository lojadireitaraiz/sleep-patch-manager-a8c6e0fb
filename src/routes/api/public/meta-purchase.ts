import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { sendMetaPurchase } from "@/lib/meta-conversions";
import { readPaidTransaction } from "@/lib/meta-purchase";
import { VIZZIONPAY_API, vizzionHeaders } from "@/lib/vizzionpay";

const Body = z.object({
  transaction: z.string().regex(/^[A-Za-z0-9_-]{4,80}$/),
  fbp: z.string().regex(/^fb\.1\.\d+\.[A-Za-z0-9._-]{1,200}$/).optional(),
  fbc: z.string().regex(/^fb\.1\.\d+\.[A-Za-z0-9._-]{1,300}$/).optional(),
  consent: z.object({
    choice: z.enum(["granted", "regional"]),
    at: z.number().int().positive(),
    region: z.string().min(1).max(32),
    notice: z.string().min(1).max(80),
  }),
});

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

// Public because the checkout has no account session. It returns no customer or order data, accepts
// no price from the browser, and reports only after VizzionPay confirms the transaction as paid.
export const Route = createFileRoute("/api/public/meta-purchase")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let parsed;
        try {
          parsed = Body.safeParse(await request.json());
        } catch {
          return json({ error: "Evento inválido." }, 400);
        }
        if (!parsed.success) return json({ error: "Evento inválido." }, 400);

        const publicKey = process.env["VIZZIONPAY_PUBLIC_KEY"];
        const secretKey = process.env["VIZZIONPAY_SECRET_KEY"];
        if (!publicKey || !secretKey) return json({ error: "Pagamentos indisponíveis." }, 503);

        let transactionData: any;
        try {
          const res = await fetch(`${VIZZIONPAY_API}/transactions?id=${encodeURIComponent(parsed.data.transaction)}`, {
            headers: { accept: "application/json", ...vizzionHeaders(publicKey, secretKey) },
          });
          if (!res.ok) return json({ error: "Pagamento não encontrado." }, res.status === 404 ? 404 : 424);
          transactionData = await res.json().catch(() => ({}));
        } catch {
          return json({ error: "Não foi possível confirmar o pagamento." }, 424);
        }

        const paid = readPaidTransaction(transactionData);
        if (paid.status !== "PAID") return json({ error: "O pagamento ainda não está confirmado." }, 409);
        if (!paid.amount) return json({ error: "Valor do pagamento indisponível." }, 424);

        const ip = (request.headers.get("cf-connecting-ip") || request.headers.get("x-forwarded-for") || "")
          .split(",")[0]!
          .trim()
          .slice(0, 45);
        const result = await sendMetaPurchase({
          transaction: parsed.data.transaction,
          value: paid.amount,
          eventTime: paid.eventTime,
          sourceUrl: `${new URL(request.url).origin}/checkout`,
          userAgent: request.headers.get("user-agent") || "unknown",
          ip: ip || undefined,
          fbp: parsed.data.fbp,
          fbc: parsed.data.fbc,
          consent: parsed.data.consent,
        });
        if (!result.ok) return json({ error: result.error || "Conversão não enviada.", providerStatus: result.status }, result.status === 403 ? 403 : 424);
        return json({ ok: true });
      },
    },
  },
});
