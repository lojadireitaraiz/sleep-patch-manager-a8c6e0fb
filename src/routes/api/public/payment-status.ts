import { createFileRoute } from "@tanstack/react-router";
import { VIZZIONPAY_API, screenStatus, vizzionHeaders } from "@/lib/vizzionpay";

// Tells the Pix / card screens whether their payment was confirmed, asking VizzionPay directly
// (GET /transactions?id=). Only the status is returned. If VizzionPay rate-limits the check
// (TOO_MANY_REQUESTS), we answer PENDING so the screen simply tries again later.
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });

export const Route = createFileRoute("/api/public/payment-status")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const id = new URL(request.url).searchParams.get("id") || "";
        if (!/^[A-Za-z0-9_-]{4,80}$/.test(id)) return json({ error: "Pedido inválido." }, 400);
        const publicKey = process.env["VIZZIONPAY_PUBLIC_KEY"];
        const secretKey = process.env["VIZZIONPAY_SECRET_KEY"];
        if (!publicKey || !secretKey) return json({ error: "Pagamentos indisponíveis." }, 503);
        try {
          const res = await fetch(`${VIZZIONPAY_API}/transactions?id=${encodeURIComponent(id)}`, {
            headers: { accept: "application/json", ...vizzionHeaders(publicKey, secretKey) },
          });
          const data = await res.json().catch(() => ({}));
          if (res.status === 429 || data?.error?.code === "TOO_MANY_REQUESTS") return json({ status: "PENDING" });
          if (!res.ok) return json({ error: "Não encontrado." }, res.status === 404 ? 404 : 424);
          const t = Array.isArray(data) ? data[0] : data?.data && typeof data.data === "object" ? data.data : data;
          return json({ status: screenStatus(t?.status) });
        } catch {
          return json({ error: "Tente novamente." }, 424);
        }
      },
    },
  },
});
