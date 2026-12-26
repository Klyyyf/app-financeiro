import { join } from "node:path";
import { expect, test } from "vitest";
import { lerConfig } from "./config.ts";

const RAIZ = join(import.meta.dirname, "..");

const CHAVES = {
  BETTER_AUTH_SECRET: "segredo",
  GOOGLE_CLIENT_ID: "id",
  GOOGLE_CLIENT_SECRET: "segredo-google",
};

test("sem variáveis, usa a porta e o banco do dia a dia", () => {
  expect(lerConfig(CHAVES)).toMatchObject({
    porta: 3210,
    url: "http://127.0.0.1:3210",
    urlBanco: undefined,
    pastaBanco: join(RAIZ, "dados", "diario"),
  });
});

test("PORTA troca a porta", () => {
  expect(lerConfig({ ...CHAVES, PORTA: "3211" }).porta).toBe(3211);
});

test("BANCO troca a pasta, a partir da raiz do projeto", () => {
  expect(lerConfig({ ...CHAVES, BANCO: "dados/dev" }).pastaBanco).toBe(join(RAIZ, "dados", "dev"));
});

test("DATABASE_URL aponta para um servidor", () => {
  const url = "postgres://exemplo/financeiro";
  expect(lerConfig({ ...CHAVES, DATABASE_URL: url }).urlBanco).toBe(url);
  expect(lerConfig({ ...CHAVES, DATABASE_URL: "" }).urlBanco).toBeUndefined();
});

test.each(Object.keys(CHAVES))("avisa quando falta %s", (chave) => {
  expect(() => lerConfig({ ...CHAVES, [chave]: undefined })).toThrow(".env.exemplo");
});
