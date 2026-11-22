import { createFileRoute } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";

import { AccountShell, Notice, PasswordField } from "@/components/account/parts";
import { Field } from "@/components/checkout/parts";
import { Button } from "@/components/ui/button";
import { MIN_PASSWORD, REGISTER_MASKS, emptyRegister, validateRegister, type RegisterErrors, type RegisterForm } from "@/lib/account-form";

export const Route = createFileRoute("/criar-conta")({
  head: () => ({
    meta: [
      { title: "Criar conta | Patch Sleep" },
      { name: "description", content: "Crie sua conta na Patch Sleep para comprar mais rápido e acompanhar seus pedidos." },
      { property: "og:title", content: "Criar conta | Patch Sleep" },
      { property: "og:description", content: "Crie sua conta na Patch Sleep para comprar mais rápido e acompanhar seus pedidos." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
    links: [
      ...["Regular", "SemiBold", "Bold", "ExtraBold"].map((w) => ({ rel: "preload", href: `/fonts/Gilroy-${w}.woff2`, as: "font", type: "font/woff2", crossOrigin: "anonymous" as const })),
      { rel: "preload", href: "/images/logo.svg", as: "image" },
    ],
  }),
  component: RegisterPage,
});

function RegisterPage() {
  const [form, setForm] = useState<RegisterForm>(emptyRegister);
  const [errors, setErrors] = useState<RegisterErrors>({});
  const [sent, setSent] = useState(false);

  const update = (name: keyof RegisterForm, raw: string) => {
    const value = REGISTER_MASKS[name] ? REGISTER_MASKS[name]!(raw) : raw;
    setForm((f) => ({ ...f, [name]: value }));
    if (errors[name]) setErrors((e) => ({ ...e, [name]: undefined }));
    setSent(false);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const errs = validateRegister(form);
    setErrors(errs);
    const first = Object.keys(errs)[0];
    if (first) return void setTimeout(() => document.getElementById(`co-${first}`)?.focus(), 0);
    setSent(true);
  };

  const field = (name: keyof RegisterForm, label: string, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <Field {...extra} name={name} label={label} value={form[name]} error={errors[name]} onChange={(e) => update(name, e.target.value)} />
  );
  const password = (name: "password" | "confirm", label: string, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <PasswordField {...extra} name={name} label={label} value={form[name]} error={errors[name]} onChange={(e) => update(name, e.target.value)} />
  );

  return (
    <AccountShell
      title="Criar sua conta"
      subtitle="Compre mais rápido e acompanhe seus pedidos em um só lugar."
      footer={
        <>
          Já tem conta?{" "}
          <a href="/entrar" className="font-bold text-primary hover:underline">
            Entrar
          </a>
        </>
      }
    >
      <form onSubmit={submit} noValidate className="grid gap-4">
        {field("name", "Nome completo", { autoComplete: "name", placeholder: "Seu nome e sobrenome" })}
        {field("email", "E-mail", { type: "email", autoComplete: "email", placeholder: "seu@email.com" })}
        {field("phone", "Celular / WhatsApp", { type: "tel", autoComplete: "tel-national", placeholder: "(11) 99999-9999" })}
        {password("password", "Senha", { autoComplete: "new-password", placeholder: `Mínimo de ${MIN_PASSWORD} caracteres` })}
        {password("confirm", "Confirmar senha", { autoComplete: "new-password", placeholder: "Repita a senha" })}
        {sent && <Notice>O cadastro de contas estará disponível em breve. Enquanto isso, você pode comprar normalmente, sem conta.</Notice>}
        <Button type="submit" variant="checkout" size="xl">
          Criar conta
        </Button>
        <p className="text-center text-xs text-muted-foreground">
          Ao criar sua conta, você concorda com os{" "}
          <a href="/termos-e-condicoes" className="font-semibold text-primary hover:underline">
            Termos
          </a>{" "}
          e a{" "}
          <a href="/politica-de-privacidade" className="font-semibold text-primary hover:underline">
            Política de Privacidade
          </a>
          .
        </p>
      </form>
    </AccountShell>
  );
}
