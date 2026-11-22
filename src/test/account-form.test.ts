import { describe, expect, it } from "vitest";

import { emptyRegister, validateLogin, validateRegister } from "@/lib/account-form";

const ok = { name: "Maria Silva", email: "maria@email.com", phone: "(11) 99999-9999", password: "senha123", confirm: "senha123" };

describe("criar conta", () => {
  it("aceita um cadastro completo", () => {
    expect(validateRegister(ok)).toEqual({});
  });
  it("pede nome e sobrenome", () => {
    expect(validateRegister({ ...ok, name: "Maria" }).name).toBeDefined();
  });
  it("exige senha com pelo menos 8 caracteres", () => {
    expect(validateRegister({ ...ok, password: "1234567", confirm: "1234567" }).password).toBeDefined();
    expect(validateRegister({ ...ok, password: "12345678", confirm: "12345678" }).password).toBeUndefined();
  });
  it("exige que as duas senhas sejam iguais", () => {
    expect(validateRegister({ ...ok, confirm: "outra123" }).confirm).toBe("As senhas não são iguais.");
  });
  it("exige celular com DDD", () => {
    expect(validateRegister({ ...ok, phone: "99999-9999" }).phone).toBeDefined();
  });
  it("aponta todos os campos vazios", () => {
    expect(Object.keys(validateRegister(emptyRegister)).sort()).toEqual(["confirm", "email", "name", "password", "phone"]);
  });
});

describe("entrar", () => {
  it("exige e-mail válido e senha", () => {
    expect(validateLogin({ email: "x", password: "" })).toEqual({ email: "Digite um e-mail válido.", password: "Digite sua senha." });
    expect(validateLogin({ email: "maria@email.com", password: "a" })).toEqual({});
  });
});
