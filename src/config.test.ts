import { join } from "node:path";
import { expect, test } from "vitest";
import { lerConfig } from "./config.ts";

const RAIZ = join(import.meta.dirname, "..");

const CHAVES = {
  BETTER_AUTH_SECRET: "segredo",
  CHAVE_DADOS: "chave",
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

test("fora do Render, só aceita acessos deste computador", () => {
  expect(lerConfig(CHAVES).endereco).toBe("127.0.0.1");
});

test("usa a porta e o endereço que o Render informa", () => {
  const render = { PORT: "10000", RENDER_EXTERNAL_URL: "https://exemplo.onrender.com" };
  expect(lerConfig({ ...CHAVES, ...render })).toMatchObject({
    porta: 10000,
    url: "https://exemplo.onrender.com",
  });
});

test("lê os convidados sem ligar para espaços e maiúsculas", () => {
  expect(lerConfig({ ...CHAVES, EMAILS_PERMITIDOS: " Ana@x.com, bia@x.com ,," }).convidados).toEqual(
    new Set(["ana@x.com", "bia@x.com"]),
  );
});

test("sem a lista, ninguém é convidado", () => {
  expect(lerConfig(CHAVES).convidados.size).toBe(0);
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
