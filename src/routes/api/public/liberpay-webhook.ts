import { createFileRoute } from "@tanstack/react-router";

// LiberPay posts events here (payment.paid, payment.failed...) once this URL is registered in the LiberPay portal.
// The store has no order database yet and the checkout confirms payments by asking LiberPay directly
// (payment-status), so this only acknowledges quickly. Never trust this body to mark an order as paid.
export const Route = createFileRoute("/api/public/liberpay-webhook")({
  server: {
    handlers: {
      POST: async () => new Response("ok", { status: 200, headers: { "cache-control": "no-store" } }),
    },
  },
});
