import { expect, test } from "vitest";
import { classificar, type Escolha } from "./categorias.ts";

test.each([
  ["ifood", "Restaurantes"],
  ["Padaria do Zé", "Mercado"],
  ["PAES", "Mercado"],
  ["barbeiro", "Cuidados pessoais"],
  ["gasolina", "Carro"],
  ["gás", "Contas"],
  ["academia", "Saúde"],
  ["emprestado joão", "Empréstimos"],
  ["jogos", "Lazer"],
  // O texto maior vence: "mercado livre" não é mercado.
  ["mercado livre", "Compras"],
  ["seguro saúde", "Saúde"],
  // No empate, vale a primeira palavra.
  ["presente farmácia", "Compras"],
  // Só palavras inteiras: "bar" não está em "barco".
  ["barco", "Outros"],
  ["zé", "Outros"],
  ["???", "Outros"],
])("%s é %s", (descricao, categoria) => {
  expect(classificar(descricao)).toBe(categoria);
});

test("as correções da pessoa vencem o dicionário, e a mais específica vence as outras", () => {
  const escolhas: Escolha[] = [
    { texto: "Zé", categoria: "Mercado" },
    { texto: "zé da esquina", categoria: "Restaurantes" },
    { texto: "ifood", categoria: "Lazer" },
  ];
  expect(classificar("ze", escolhas)).toBe("Mercado");
  expect(classificar("compras no zé", escolhas)).toBe("Mercado");
  expect(classificar("ZÉ DA ESQUINA ontem", escolhas)).toBe("Restaurantes");
  expect(classificar("ifood", escolhas)).toBe("Lazer");
  expect(classificar("uber", escolhas)).toBe("Transporte");
});
