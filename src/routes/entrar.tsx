import { createFileRoute } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";

import { AccountShell, Notice, PasswordField } from "@/components/account/parts";
import { Field } from "@/components/checkout/parts";
import { Button } from "@/components/ui/button";
import { emptyLogin, validateLogin, type LoginErrors, type LoginForm } from "@/lib/account-form";

export const Route = createFileRoute("/entrar")({
  head: () => ({
    meta: [
      { title: "Entrar | Patch Sleep" },
      { name: "description", content: "Entre na sua conta Patch Sleep para ver seus pedidos e comprar mais rápido." },
      { property: "og:title", content: "Entrar | Patch Sleep" },
      { property: "og:description", content: "Entre na sua conta Patch Sleep para ver seus pedidos e comprar mais rápido." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
    links: [
      ...["Regular", "SemiBold", "Bold", "ExtraBold"].map((w) => ({ rel: "preload", href: `/fonts/Gilroy-${w}.woff2`, as: "font", type: "font/woff2", crossOrigin: "anonymous" as const })),
      { rel: "preload", href: "/images/logo.svg", as: "image" },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const [form, setForm] = useState<LoginForm>(emptyLogin);
  const [errors, setErrors] = useState<LoginErrors>({});
  const [sent, setSent] = useState(false);

  const update = (name: keyof LoginForm, value: string) => {
    setForm((f) => ({ ...f, [name]: value }));
    if (errors[name]) setErrors((e) => ({ ...e, [name]: undefined }));
    setSent(false);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const errs = validateLogin(form);
    setErrors(errs);
    const first = Object.keys(errs)[0];
    if (first) return void setTimeout(() => document.getElementById(`co-${first}`)?.focus(), 0);
    setSent(true);
  };

  return (
    <AccountShell
      title="Entrar"
      subtitle="Acesse sua conta para ver seus pedidos."
      footer={
        <>
          Ainda não tem conta?{" "}
          <a href="/criar-conta" className="font-bold text-primary hover:underline">
            Criar conta
          </a>
        </>
      }
    >
      <form onSubmit={submit} noValidate className="grid gap-4">
        <Field name="email" label="E-mail" type="email" autoComplete="email" placeholder="seu@email.com" value={form.email} error={errors.email} onChange={(e) => update("email", e.target.value)} />
        <PasswordField name="password" label="Senha" autoComplete="current-password" placeholder="Sua senha" value={form.password} error={errors.password} onChange={(e) => update("password", e.target.value)} />
        {sent && <Notice>O acesso às contas estará disponível em breve. Enquanto isso, você pode comprar normalmente, sem conta.</Notice>}
        <Button type="submit" variant="checkout" size="xl">
          Entrar
        </Button>
      </form>
    </AccountShell>
  );
}
