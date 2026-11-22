// Account screens (create account / sign in): fields and validation rules.
// The screens are visual only for now: nothing is saved or sent anywhere.
import { isValidPhone } from "@/lib/cart";
import { maskPhone } from "@/lib/checkout-form";

export const MIN_PASSWORD = 8;

export type RegisterForm = { name: string; email: string; phone: string; password: string; confirm: string };
export type RegisterErrors = Partial<Record<keyof RegisterForm, string>>;
export const emptyRegister: RegisterForm = { name: "", email: "", phone: "", password: "", confirm: "" };

export type LoginForm = { email: string; password: string };
export type LoginErrors = Partial<Record<keyof LoginForm, string>>;
export const emptyLogin: LoginForm = { email: "", password: "" };

export const REGISTER_MASKS: Partial<Record<keyof RegisterForm, (v: string) => string>> = { phone: maskPhone };

const isEmail = (v: string) => /^\S+@\S+\.\S+$/.test(v.trim());

export function validateRegister(f: RegisterForm): RegisterErrors {
  const e: RegisterErrors = {};
  if (f.name.trim().split(/\s+/).filter(Boolean).length < 2) e.name = "Informe seu nome completo.";
  if (!isEmail(f.email)) e.email = "Digite um e-mail válido.";
  if (!isValidPhone(f.phone)) e.phone = "Digite um celular válido com DDD.";
  if (f.password.length < MIN_PASSWORD) e.password = `A senha precisa ter pelo menos ${MIN_PASSWORD} caracteres.`;
  if (!f.confirm) e.confirm = "Repita a senha.";
  else if (f.confirm !== f.password) e.confirm = "As senhas não são iguais.";
  return e;
}

export function validateLogin(f: LoginForm): LoginErrors {
  const e: LoginErrors = {};
  if (!isEmail(f.email)) e.email = "Digite um e-mail válido.";
  if (!f.password) e.password = "Digite sua senha.";
  return e;
}
