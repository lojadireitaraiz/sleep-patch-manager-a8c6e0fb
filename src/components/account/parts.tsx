import { useState, type ReactNode } from "react";

import { CheckoutFooter, CheckoutHeader } from "@/components/checkout/parts";
import { ArrowLeft, Eye, EyeOff } from "@/components/checkout/icons";

export function AccountShell({ title, subtitle, children, footer }: { title: string; subtitle: string; children: ReactNode; footer: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <CheckoutHeader />
      <main className="mx-auto w-full max-w-md flex-1 px-4 py-6 md:py-12">
        <a href="/" className="mb-5 inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-primary">
          <ArrowLeft className="size-4" aria-hidden="true" /> Voltar para a loja
        </a>
        <section className="co-card p-6 md:p-8">
          <h1 className="text-2xl font-extrabold leading-tight text-primary md:text-3xl">{title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>
          <div className="mt-6">{children}</div>
        </section>
        <p className="mt-5 text-center text-sm text-muted-foreground">{footer}</p>
      </main>
      <CheckoutFooter />
    </div>
  );
}

export function PasswordField({
  label,
  error,
  className = "",
  ...input
}: React.InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string | undefined; name: string }) {
  const [show, setShow] = useState(false);
  const id = `co-${input.name}`;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-foreground">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={show ? "text" : "password"}
          className="co-input pr-12"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-err` : undefined}
          {...input}
        />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-muted-foreground hover:text-primary"
          aria-label={show ? "Esconder senha" : "Mostrar senha"}
        >
          {show ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
        </button>
      </div>
      {error && (
        <p id={`${id}-err`} className="mt-1 text-xs font-medium text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

export function Notice({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="rounded-lg border border-primary/30 bg-primary-soft px-3 py-2 text-sm font-medium text-secondary-foreground">
      {children}
    </p>
  );
}
