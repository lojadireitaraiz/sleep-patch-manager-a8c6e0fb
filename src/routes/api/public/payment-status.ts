import { createFileRoute } from "@tanstack/react-router";
import { CRAZYPAY_API, crazypayAuth, screenStatus } from "@/lib/crazypay";

// Tells the Pix / card screens whether their payment was confirmed, asking CrazyPay directly.
// Only the status is returned.
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });

export const Route = createFileRoute("/api/public/payment-status")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const id = new URL(request.url).searchParams.get("id") || "";
        if (!/^[A-Za-z0-9_-]{4,80}$/.test(id)) return json({ error: "Pedido inválido." }, 400);
        const publicKey = process.env['CRAZYPAY_PUBLIC_KEY'];
        const secretKey = process.env['STRIPE_LIVE_API_KEY'];
        if (!publicKey || !secretKey) return json({ error: "Pagamentos indisponíveis." }, 503);
        try {
          const res = await fetch(`${CRAZYPAY_API}/payment-transaction/info/${encodeURIComponent(id)}`, {
            headers: { accept: "application/json", authorization: crazypayAuth(publicKey, secretKey) },
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) return json({ error: "Não encontrado." }, res.status === 404 ? 404 : 424);
          const t = data?.data && typeof data.data === "object" ? data.data : data;
          return json({ status: screenStatus(t?.status) });
        } catch {
          return json({ error: "Tente novamente." }, 424);
        }
      },
    },
  },
});
