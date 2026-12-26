import { expect, test } from "vitest";
import { lerConfig } from "./config.ts";

const CHAVES = {
  BETTER_AUTH_SECRET: "segredo",
  CHAVE_DADOS: "chave",
  EMAIL_DONO: "dono@x.com",
  GOOGLE_CLIENT_ID: "id",
  GOOGLE_CLIENT_SECRET: "segredo-google",
};

test("sem variáveis, usa a porta padrão, só neste computador", () => {
  expect(lerConfig(CHAVES)).toMatchObject({
    porta: 3210,
    url: "http://127.0.0.1:3210",
  });
});

test("PORTA troca a porta", () => {
  expect(lerConfig({ ...CHAVES, PORTA: "3211" }).porta).toBe(3211);
});

test("usa o endereço que a Vercel informa", () => {
  const env = { ...CHAVES, VERCEL_PROJECT_PRODUCTION_URL: "exemplo.vercel.app" };
  expect(lerConfig(env).url).toBe("https://exemplo.vercel.app");
});

test("lê o e-mail do dono sem ligar para espaços e maiúsculas", () => {
  expect(lerConfig({ ...CHAVES, EMAIL_DONO: " Ana@x.com " }).dono).toBe("ana@x.com");
});

test("DATABASE_URL aponta para um servidor", () => {
  const url = "postgres://exemplo/financeiro";
  expect(lerConfig({ ...CHAVES, DATABASE_URL: url }).urlBanco).toBe(url);
  expect(lerConfig({ ...CHAVES, DATABASE_URL: "" }).urlBanco).toBeUndefined();
});

test.each(Object.keys(CHAVES))("avisa quando falta %s", (chave) => {
  expect(() => lerConfig({ ...CHAVES, [chave]: undefined })).toThrow(`ambiente: ${chave}.`);
});
