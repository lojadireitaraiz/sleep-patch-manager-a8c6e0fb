import { createFileRoute } from "@tanstack/react-router";

// CrazyPay posts status changes here (postback_url). The store has no order database yet and the
// checkout screens confirm payments by asking CrazyPay directly (payment-status), so this only
// acknowledges quickly. Webhooks are unsigned: never trust their body to mark an order as paid.
export const Route = createFileRoute("/api/public/crazypay-webhook")({
  server: {
    handlers: {
      POST: async () => new Response("ok", { status: 200, headers: { "cache-control": "no-store" } }),
    },
  },
});
