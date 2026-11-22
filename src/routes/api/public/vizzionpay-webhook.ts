import { createFileRoute } from "@tanstack/react-router";

// VizzionPay posts status changes here (callbackUrl). The store has no order database yet and the
// checkout screens confirm payments by asking VizzionPay directly (payment-status), so this only
// acknowledges quickly. Never trust this body to mark an order as paid.
export const Route = createFileRoute("/api/public/vizzionpay-webhook")({
  server: {
    handlers: {
      POST: async () => new Response("ok", { status: 200, headers: { "cache-control": "no-store" } }),
    },
  },
});
