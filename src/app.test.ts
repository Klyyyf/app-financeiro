import { once } from "node:events";
import { createServer, request, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, beforeEach, describe, expect, test } from "vitest";
import { criarApp } from "./app.ts";
import { abrirLocal, type Banco } from "./banco.ts";
import { criarLogin } from "./login.ts";

let banco: Banco;
let servidor: Server;
let porta: number;
let cookieDaAna: string;
let cookieDaBia: string;

// Abrir o banco é lento, então os testes dividem um só, esvaziado a cada vez.
// Abrir o banco e criar contas é lento, então os testes dividem tudo, e só os
// lançamentos são apagados a cada vez.
beforeAll(async () => {
  banco = await abrirLocal();
  // A porta precisa ser conhecida antes, porque faz parte do endereço do login.
  servidor = createServer().listen(0, "127.0.0.1");
  await once(servidor, "listening");
  porta = (servidor.address() as AddressInfo).port;

  const login = criarLogin({
    banco,
    url: `http://127.0.0.1:${porta}`,
    segredo: "NVq3tT0sYw8ZkR5uB1xLhC7mEaJ9dGfP",
    google: { id: "id-do-google", segredo: "segredo-do-google" },
    permitirSenha: true,
  });
  servidor.on("request", criarApp(banco, login, () => "2026-12-23"));

  cookieDaAna = await criarConta("ana");
  cookieDaBia = await criarConta("bia");
}, 30_000);

afterAll(async () => {
  servidor.close();
  servidor.closeAllConnections();
  await once(servidor, "close");
  await banco.fechar();
});

beforeEach(() => banco.executar("TRUNCATE lancamentos RESTART IDENTITY"));

/** Cria uma conta e devolve o cookie da sessão, como o navegador guardaria. */
async function criarConta(nome: string): Promise<string> {
  const resposta = await fetch(`http://127.0.0.1:${porta}/api/auth/sign-up/email`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: `http://127.0.0.1:${porta}` },
    body: JSON.stringify({ name: nome, email: `${nome}@exemplo.com`, password: "senha-de-teste" }),
  });
  if (!resposta.ok) throw new Error(await resposta.text());
  return resposta.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
}

/** Faz a requisição e devolve o status e o corpo já convertido. */
async function chamar(metodo: string, caminho: string, corpo?: unknown, cookie = cookieDaAna) {
  const resposta = await fetch(`http://127.0.0.1:${porta}/api/lancamentos${caminho}`, {
    method: metodo,
    headers: { "Content-Type": "application/json", Cookie: cookie },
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
    headers: { "Content-Type": "application/json", Cookie: cookieDaAna },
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

describe("login", () => {
  test.each([
    ["GET", ""],
    ["POST", ""],
    ["PUT", "/1"],
    ["DELETE", "/1"],
  ])("%s sem sessão responde 401", async (metodo, caminho) => {
    const corpo = metodo === "GET" ? undefined : { linha: "35 ifood" };
    expect((await chamar(metodo, caminho, corpo, "")).status).toBe(401);
  });

  test("recusa um cookie adulterado", async () => {
    const adulterado = cookieDaAna.replace(/=./, (c) => (c === "=A" ? "=B" : "=A"));
    expect((await chamar("GET", "", undefined, adulterado)).status).toBe(401);
  });

  test("um usuário não vê, corrige nem exclui os lançamentos do outro", async () => {
    await chamar("POST", "", { linha: "35 ifood ontem crédito" });

    expect((await chamar("GET", "", undefined, cookieDaBia)).corpo.lancamentos).toEqual([]);
    expect((await chamar("PUT", "/1", IFOOD, cookieDaBia)).status).toBe(404);
    expect((await chamar("DELETE", "/1", undefined, cookieDaBia)).status).toBe(404);
    expect((await chamar("GET", "")).corpo.lancamentos).toEqual([{ id: 1, ...IFOOD }]);
  });

  test("ignora um dono enviado no corpo", async () => {
    const { id } = (await chamar("POST", "", { linha: "35 ifood", usuarioId: "bia" })).corpo;
    await chamar("PUT", `/${id}`, { ...IFOOD, usuarioId: "bia" });
    expect((await chamar("GET", "")).corpo.lancamentos).toHaveLength(1);
  });

  test("sair encerra a sessão no servidor", async () => {
    const cookie = await criarConta("caio");
    expect((await chamar("GET", "", undefined, cookie)).status).toBe(200);

    await fetch(`http://127.0.0.1:${porta}/api/auth/sign-out`, {
      method: "POST",
      headers: { Cookie: cookie, Origin: `http://127.0.0.1:${porta}` },
    });

    expect((await chamar("GET", "", undefined, cookie)).status).toBe(401);
  });

  test("entrar com o Google leva à página dele, com o endereço de volta certo", async () => {
    const resposta = await fetch(`http://127.0.0.1:${porta}/api/auth/sign-in/social`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: `http://127.0.0.1:${porta}` },
      body: JSON.stringify({ provider: "google", callbackURL: "/" }),
    });
    const destino = new URL((await resposta.json()).url);

    expect(destino.hostname).toBe("accounts.google.com");
    expect(destino.searchParams.get("redirect_uri")).toBe(
      `http://127.0.0.1:${porta}/api/auth/callback/google`,
    );
  });

  test("guarda o nome escolhido e que a pessoa já foi apresentada ao app", async () => {
    const cabecalhos = {
      "Content-Type": "application/json",
      Cookie: await criarConta("davi"),
      Origin: `http://127.0.0.1:${porta}`,
    };
    const usuario = async () => {
      const resposta = await fetch(`http://127.0.0.1:${porta}/api/auth/get-session`, {
        headers: cabecalhos,
      });
      return (await resposta.json()).user;
    };
    expect(await usuario()).toMatchObject({ name: "davi", apresentado: false });

    await fetch(`http://127.0.0.1:${porta}/api/auth/update-user`, {
      method: "POST",
      headers: cabecalhos,
      body: JSON.stringify({ name: "Davi", apresentado: true }),
    });

    expect(await usuario()).toMatchObject({ name: "Davi", apresentado: true });
  });
});
