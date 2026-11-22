import { createFileRoute } from "@tanstack/react-router";
import { LIBERPAY_API, liberpayToken, screenStatus } from "@/lib/liberpay";

// Tells the Pix screen whether its payment was confirmed, asking LiberPay directly
// (new token + GET /payments/transactions/{id}/status?type=deposit). Only the status is returned.
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });

export const Route = createFileRoute("/api/public/payment-status")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const id = new URL(request.url).searchParams.get("id") || "";
        if (!/^[A-Za-z0-9_-]{4,80}$/.test(id)) return json({ error: "Pedido inválido." }, 400);
        const clientId = process.env["LIBERPAY_CLIENT_ID"];
        const clientSecret = process.env["LIBERPAY_CLIENT_SECRET"];
        if (!clientId || !clientSecret) return json({ error: "Pagamentos indisponíveis." }, 503);
        try {
          const token = await liberpayToken(clientId, clientSecret);
          const res = await fetch(`${LIBERPAY_API}/payments/transactions/${encodeURIComponent(id)}/status?type=deposit`, {
            headers: { accept: "application/json", authorization: `Bearer ${token}` },
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) return json({ error: "Não encontrado." }, res.status === 404 ? 404 : 424);
          return json({ status: screenStatus(data?.status) });
        } catch {
          return json({ error: "Tente novamente." }, 424);
        }
      },
    },
  },
});
