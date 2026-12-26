import { expect, test } from "vitest";
import { abrirLocal } from "./banco.ts";
import { criarLogin } from "./login.ts";
import { CIFRA } from "./testes/usuarios.ts";

test("sem permitirSenha, só existe a entrada pelo Google", async () => {
  const banco = await abrirLocal(CIFRA);
  const login = criarLogin({
    banco,
    url: "http://127.0.0.1:3210",
    segredo: "NVq3tT0sYw8ZkR5uB1xLhC7mEaJ9dGfP",
    google: { id: "id", segredo: "segredo" },
    convidados: new Set(["x@exemplo.com"]),
  });

  const body = { name: "x", email: "x@exemplo.com", password: "senha-de-teste" };
  await expect(login.api.signUpEmail({ body })).rejects.toThrow();
  expect(await banco.consultar('SELECT id FROM "user"')).toEqual([]);
  await banco.fechar();
}, 30_000);
