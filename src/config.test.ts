import { join } from "node:path";
import { expect, test } from "vitest";
import { lerConfig } from "./config.ts";

const RAIZ = join(import.meta.dirname, "..");

test("sem variáveis, usa a porta e o banco do dia a dia", () => {
  expect(lerConfig({})).toMatchObject({
    porta: 3210,
    urlBanco: undefined,
    pastaBanco: join(RAIZ, "dados", "diario"),
  });
});

test("PORTA troca a porta", () => {
  expect(lerConfig({ PORTA: "3211" }).porta).toBe(3211);
});

test("BANCO troca a pasta, a partir da raiz do projeto", () => {
  expect(lerConfig({ BANCO: "dados/dev" }).pastaBanco).toBe(join(RAIZ, "dados", "dev"));
});

test("DATABASE_URL aponta para um servidor", () => {
  const url = "postgres://exemplo/financeiro";
  expect(lerConfig({ DATABASE_URL: url }).urlBanco).toBe(url);
});
