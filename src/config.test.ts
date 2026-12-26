import { join } from "node:path";
import { expect, test } from "vitest";
import { lerConfig } from "./config.ts";

const RAIZ = join(import.meta.dirname, "..");

test("sem variáveis, usa a porta e o banco do dia a dia", () => {
  expect(lerConfig({})).toMatchObject({
    porta: 3210,
    banco: join(RAIZ, "dados", "financeiro.db"),
  });
});

test("PORTA troca a porta", () => {
  expect(lerConfig({ PORTA: "3211" }).porta).toBe(3211);
});

// EXERCÍCIO: apague o ".skip" para ligar este teste.
test.skip("BANCO troca o arquivo, a partir da raiz do projeto", () => {
  expect(lerConfig({ BANCO: "dados/dev.db" }).banco).toBe(join(RAIZ, "dados", "dev.db"));
});
