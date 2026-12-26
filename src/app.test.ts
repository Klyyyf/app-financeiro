import { once } from "node:events";
import { request, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from "vitest";
import { criarApp } from "./app.ts";
import { abrirLocal, type Banco } from "./banco.ts";

let banco: Banco;
let servidor: Server;
let porta: number;

// Abrir o banco é lento, então os testes dividem um só, esvaziado a cada vez.
beforeAll(async () => {
  banco = await abrirLocal();
}, 30_000);

afterAll(() => banco.fechar());

beforeEach(async () => {
  await banco.executar("TRUNCATE lancamentos RESTART IDENTITY");
  // A porta 0 pede ao sistema qualquer porta livre.
  servidor = criarApp(banco, () => "2026-12-23").listen(0, "127.0.0.1");
  await once(servidor, "listening");
  porta = (servidor.address() as AddressInfo).port;
});

afterEach(async () => {
  servidor.close();
  servidor.closeAllConnections();
  await once(servidor, "close");
});

/** Faz a requisição e devolve o status e o corpo já convertido. */
async function chamar(metodo: string, caminho: string, corpo?: unknown) {
  const resposta = await fetch(`http://127.0.0.1:${porta}/api/lancamentos${caminho}`, {
    method: metodo,
    headers: { "Content-Type": "application/json" },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });
  const texto = await resposta.text();
  return { status: resposta.status, corpo: texto === "" ? null : JSON.parse(texto) };
}

const IFOOD = {
  tipo: "gasto",
  valorCentavos: 3500,
  descricao: "ifood",
  data: "2026-12-22",
  formaPagamento: "crédito",
};

test("cria um lançamento a partir da linha", async () => {
  expect(await chamar("POST", "", { linha: "35 ifood ontem crédito" })).toEqual({
    status: 201,
    corpo: { id: 1, ...IFOOD },
  });
});

test.each([
  ["linha sem valor", { linha: "ifood" }, "Comece pelo valor"],
  ["linha que não é texto", { linha: 35 }, "Envie a linha"],
  ["corpo ausente", undefined, "Envie a linha"],
])("POST recusa %s", async (_nome, corpo, erro) => {
  expect(await chamar("POST", "", corpo)).toEqual({
    status: 400,
    corpo: { erro: expect.stringContaining(erro) },
  });
});

test("JSON quebrado recebe 400", async () => {
  const resposta = await fetch(`http://127.0.0.1:${porta}/api/lancamentos`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{ linha:",
  });
  expect(resposta.status).toBe(400);
  expect(await resposta.json()).toEqual({ erro: "Requisição inválida." });
});

test("devolve a lista e os totais do mês pedido", async () => {
  await chamar("POST", "", { linha: "+3000 salário 30/11/2026" });
  await chamar("POST", "", { linha: "35 ifood ontem crédito" });

  expect(await chamar("GET", "?mes=2026-12")).toEqual({
    status: 200,
    corpo: {
      mes: "2026-12",
      totais: { ganhosCentavos: 0, gastosCentavos: 3500, saldoCentavos: -3500 },
      lancamentos: [{ id: 2, ...IFOOD }],
    },
  });
});

test("sem mês, usa o mês atual", async () => {
  expect((await chamar("GET", "")).corpo.mes).toBe("2026-12");
});

test.each(["2026-13", "0000-12", "12/2026", "%25"])("recusa o mês %s", async (mes) => {
  expect((await chamar("GET", `?mes=${mes}`)).status).toBe(400);
});

test("corrige um lançamento", async () => {
  await chamar("POST", "", { linha: "35 ifood ontem crédito" });
  const novo = { ...IFOOD, valorCentavos: 4000, formaPagamento: null };

  expect(await chamar("PUT", "/1", novo)).toEqual({ status: 200, corpo: { id: 1, ...novo } });
  expect((await chamar("GET", "")).corpo.lancamentos).toEqual([{ id: 1, ...novo }]);
});

test.each([
  ["tipo", { tipo: "outro" }],
  ["valor zero", { valorCentavos: 0 }],
  ["valor quebrado", { valorCentavos: 35.9 }],
  ["valor em texto", { valorCentavos: "3500" }],
  ["descrição vazia", { descricao: " " }],
  ["data que não existe", { data: "2026-02-31" }],
  ["data em outro formato", { data: "22/12/2026" }],
  ["forma de pagamento", { formaPagamento: "cheque" }],
])("PUT recusa %s inválido", async (_nome, mudanca) => {
  await chamar("POST", "", { linha: "35 ifood ontem crédito" });

  expect((await chamar("PUT", "/1", { ...IFOOD, ...mudanca })).status).toBe(400);
  expect((await chamar("GET", "")).corpo.lancamentos).toEqual([{ id: 1, ...IFOOD }]);
});

test.each(["/99", "/abc", "/99999999999"])("PUT em %s responde 404", async (caminho) => {
  expect((await chamar("PUT", caminho, IFOOD)).status).toBe(404);
});

test("recusa requisições feitas por outro domínio", async () => {
  // O fetch não deixa trocar o cabeçalho Host, então usamos o http do Node.
  const requisicao = request({
    host: "127.0.0.1",
    port: porta,
    path: "/api/lancamentos",
    headers: { Host: "site-malicioso.com" },
  }).end();
  const [resposta] = await once(requisicao, "response");
  resposta.resume();
  expect(resposta.statusCode).toBe(403);
});

describe("DELETE", () => {
  test("exclui o lançamento e responde 204 sem corpo", async () => {
    await chamar("POST", "", { linha: "35 ifood ontem crédito" });
    await chamar("POST", "", { linha: "10 café" });

    expect(await chamar("DELETE", "/1")).toEqual({ status: 204, corpo: null });

    const { lancamentos } = (await chamar("GET", "")).corpo;
    expect(lancamentos).toMatchObject([{ id: 2, descricao: "café" }]);
  });

  test.each(["/99", "/abc", "/99999999999"])("em %s responde 404", async (caminho) => {
    expect(await chamar("DELETE", caminho)).toEqual({
      status: 404,
      corpo: { erro: "Lançamento não encontrado." },
    });
  });
});
