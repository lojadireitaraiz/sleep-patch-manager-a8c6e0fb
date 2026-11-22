import { CheckCircle2, Loader2, Lock } from "@/components/checkout/icons";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { formatBRL } from "@/lib/cart";
import { VIZZIONPAY_3DS_SDK, type threeDsParams } from "@/lib/vizzionpay";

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

// publicKey + auth are set when VizzionPay asked for 3D Secure; without them we only wait for the status.
export type ThreeDS = { transaction: string | null; publicKey?: string | undefined; auth?: ReturnType<typeof threeDsParams> | undefined };

type Sdk = { authenticate: (o: { onChallenge?: () => void; onFailure?: (r: unknown) => void }) => Promise<{ status?: string }>; destroy?: () => void };
type SdkCtor = new (o: Record<string, unknown>) => Sdk;

function loadSdk(): Promise<SdkCtor> {
  const w = window as unknown as { VizzionPay3DS?: SdkCtor };
  if (w.VizzionPay3DS) return Promise.resolve(w.VizzionPay3DS);
  return new Promise((resolve, reject) => {
    const el = document.createElement("script");
    el.src = VIZZIONPAY_3DS_SDK.src;
    el.integrity = VIZZIONPAY_3DS_SDK.integrity;
    el.crossOrigin = "anonymous";
    el.async = true;
    el.onload = () => (w.VizzionPay3DS ? resolve(w.VizzionPay3DS) : reject(new Error("sdk")));
    el.onerror = () => reject(new Error("sdk"));
    document.head.appendChild(el);
  });
}

// Bank confirmation (3D Secure): VizzionPay's SDK opens the bank's challenge on this page; then we
// check the payment status every few seconds until it is approved or refused (the server decides, never the browser).
export function ThreeDSScreen({ data, onResult }: { data: ThreeDS; onResult: (status: "PAID" | "FAILED") => void }) {
  const [challenge, setChallenge] = useState(false);
  const [polling, setPolling] = useState(!data.auth);
  const resultRef = useRef(onResult);
  resultRef.current = onResult;

  useEffect(() => {
    if (!data.auth || !data.publicKey || !data.transaction) return;
    let sdk: Sdk | null = null;
    let cancelled = false;
    loadSdk()
      .then(async (Ctor) => {
        if (cancelled) return;
        sdk = new Ctor({ transactionId: data.transaction, publicKey: data.publicKey, ...data.auth });
        const r = await sdk.authenticate({ onChallenge: () => setChallenge(true) });
        if (cancelled) return;
        if (r?.status === "FAILED") resultRef.current("FAILED");
        else setPolling(true); // SUCCESS, PENDING or TIMEOUT: ask the server for the final status
      })
      .catch(() => !cancelled && setPolling(true));
    return () => {
      cancelled = true;
      sdk?.destroy?.();
    };
  }, [data.auth, data.publicKey, data.transaction]);

  useEffect(() => {
    if (!polling || !data.transaction) return;
    let stop = false;
    const started = Date.now();
    const t = setInterval(async () => {
      try {
        const res = await fetch(`/api/public/payment-status?id=${encodeURIComponent(data.transaction!)}`);
        const s = (await res.json()).status as string | undefined;
        if (stop) return;
        if (s === "PAID") resultRef.current("PAID");
        else if (s === "FAILED" || s === "CANCELLED" || s === "REFUSED") resultRef.current("FAILED");
      } catch {
        /* try again on the next tick */
      }
      if (Date.now() - started > 10 * 60 * 1000) resultRef.current("FAILED");
    }, 6000);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [polling, data.transaction]);

  return (
    <div className="mx-auto max-w-lg">
      <div className="co-card p-5 text-center md:p-6">
        <Lock className="mx-auto size-9 text-primary" aria-hidden="true" />
        <h1 className="mt-2 text-xl font-extrabold text-primary">Confirme a compra com seu banco</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {challenge ? "Siga as instruções do seu banco na janela que abriu ou no app do banco." : "Estamos verificando a segurança do seu cartão com o banco."}
        </p>
        <p className="mt-4 flex items-center justify-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" aria-hidden="true" /> Aguardando a confirmação do banco…
        </p>
      </div>
    </div>
  );
}
