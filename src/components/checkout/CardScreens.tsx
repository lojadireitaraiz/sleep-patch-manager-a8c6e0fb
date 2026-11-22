import { CheckCircle2 } from "@/components/checkout/icons";
import { useEffect } from "react";

import { Button } from "@/components/ui/button";
import { formatBRL } from "@/lib/cart";

export function PaidScreen({ code, amount, email, transaction, onDone }: { code: string; amount: number; email?: string | undefined; transaction?: string | null | undefined; onDone: () => void }) {
  // Browser mirror of the server Purchase event for confirmed payments, once per transaction (same conversion_id).
  // The Pix screen uses the same storage key, so a Pix sale is never counted twice.
  useEffect(() => {
    if (!transaction) return;
    const twq = (window as unknown as { twq?: (...a: unknown[]) => void }).twq;
    if (typeof twq !== "function") return;
    try {
      if (sessionStorage.getItem(`ps_x_purchase_${transaction}`)) return;
      sessionStorage.setItem(`ps_x_purchase_${transaction}`, "1");
    } catch {
      /* still fire once per mount */
    }
    twq("event", "tw-rj2co-rj8vi", {
      value: amount,
      currency: "BRL",
      conversion_id: transaction,
      email_address: email || null,
    });
  }, [transaction, amount, email]);

  return (
    <div className="mx-auto max-w-lg">
      <div className="co-card p-6 text-center md:p-8">
        <CheckCircle2 className="mx-auto size-14 text-success" aria-hidden="true" />
        <h1 className="mt-3 text-2xl font-extrabold text-primary">Pagamento confirmado!</h1>
        <p className="mt-2 text-muted-foreground">
          Pedido <strong className="text-foreground">{code}</strong> · {formatBRL(amount)}
        </p>
        <p className="mt-4 text-sm">
          Obrigado pela compra! Enviaremos os detalhes e o rastreio para <strong>{email || "seu e-mail"}</strong>.
        </p>
        <Button variant="checkout" size="xl" className="mt-6" onClick={onDone}>
          Voltar para a loja
        </Button>
      </div>
    </div>
  );
}
