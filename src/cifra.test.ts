import { expect, test } from "vitest";
import { criarCifra } from "./cifra.ts";
import { CIFRA } from "./testes/usuarios.ts";

test("decifra o que cifrou, com acentos", () => {
  expect(CIFRA.decifrar(CIFRA.cifrar("pão de açúcar", "ana"), "ana")).toBe("pão de açúcar");
});

test("o mesmo texto fica diferente a cada vez", () => {
  expect(CIFRA.cifrar("3500", "ana")).not.toBe(CIFRA.cifrar("3500", "ana"));
});

test("não abre com outro dono, outra chave ou texto alterado", () => {
  const cifrado = CIFRA.cifrar("3500", "ana");
  const outraChave = criarCifra(Buffer.alloc(32, 9).toString("base64"));
  const bytes = Buffer.from(cifrado, "base64");
  bytes[bytes.length - 1]! ^= 1;

  expect(() => CIFRA.decifrar(cifrado, "bia")).toThrow();
  expect(() => outraChave.decifrar(cifrado, "ana")).toThrow();
  expect(() => CIFRA.decifrar(bytes.toString("base64"), "ana")).toThrow();
});

test("recusa uma chave do tamanho errado", () => {
  expect(() => criarCifra("curta")).toThrow("CHAVE_DADOS");
});
