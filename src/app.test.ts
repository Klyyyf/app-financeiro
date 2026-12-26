import { once } from "node:events";
import { createServer, request, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from "vitest";
import { criarApp } from "./app.ts";
import { abrirLocal, type Banco } from "./banco.ts";
import { adicionarConvidado } from "./convidados.ts";
import { criarLogin } from "./login.ts";
import { NOVIDADES } from "./novidades.ts";
import { CIFRA } from "./testes/usuarios.ts";

// 23/12 às 22h30 em São Paulo, quando em UTC já é dia 24.
const AGORA = new Date("2026-12-24T01:30:00Z");
const FUSO = "America/Sao_Paulo";

let banco: Banco;
let servidor: Server;
let porta: number;
const DONO = "ana@exemplo.com";
let cookieDaAna: string;
let cookieDaBia: string;

// Abrir o banco é lento, então os testes dividem um só, esvaziado a cada vez.
// Abrir o banco e criar contas é lento, então os testes dividem tudo, e só os
// lançamentos são apagados a cada vez.
beforeAll(async () => {
  banco = await abrirLocal(CIFRA);
  // A porta precisa ser conhecida antes, porque faz parte do endereço do login.
  servidor = createServer().listen(0, "127.0.0.1");
  await once(servidor, "listening");
  porta = (servidor.address() as AddressInfo).port;

  const url = `http://127.0.0.1:${porta}`;
  const login = criarLogin({
    banco,
    url,
    dono: DONO,
    segredo: "NVq3tT0sYw8ZkR5uB1xLhC7mEaJ9dGfP",
    google: { id: "id-do-google", segredo: "segredo-do-google" },
    permitirSenha: true,
  });
  servidor.on("request", criarApp({ banco, login, url, dono: DONO, agora: () => AGORA }));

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
  await adicionarConvidado(banco, `${nome}@exemplo.com`);
  const resposta = await fetch(`http://127.0.0.1:${porta}/api/auth/sign-up/email`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: `http://127.0.0.1:${porta}` },
    body: JSON.stringify({ name: nome, email: `${nome}@exemplo.com`, password: "senha-de-teste" }),
  });
  if (!resposta.ok) throw new Error(await resposta.text());
  return resposta.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
}

/** Faz a requisição e devolve o status e o corpo já convertido. */
async function chamar(metodo: string, caminho: string, corpo?: unknown, cookie = cookieDaAna, recurso = "lancamentos") {
  const resposta = await fetch(`http://127.0.0.1:${porta}/api/${recurso}${caminho}`, {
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
  cartaoId: null,
  fatura: null,
  parcela: null,
  categoria: "Restaurantes",
  objetivoId: null,
  recebido: false,
};

test("cria um lançamento a partir da linha", async () => {
  expect(await chamar("POST", "", { linha: "35 ifood ontem crédito", fuso: FUSO })).toEqual({
    status: 201,
    corpo: { id: 1, ...IFOOD },
  });
});

test.each([
  ["linha sem valor", { linha: "ifood", fuso: FUSO }, "Comece pelo valor"],
  ["linha que não é texto", { linha: 35, fuso: FUSO }, "Envie a linha"],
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
  await chamar("POST", "", { linha: "+3000 salário 30/11/2026", fuso: FUSO });
  await chamar("POST", "", { linha: "35 ifood ontem crédito", fuso: FUSO });

  expect(await chamar("GET", "?mes=2026-12")).toEqual({
    status: 200,
    corpo: {
      mes: "2026-12",
      totais: { ganhosCentavos: 0, gastosCentavos: 3500, reservadoCentavos: 0, saldoCentavos: -3500 },
      lancamentos: [{ id: 2, ...IFOOD }],
    },
  });
});

test.each([
  ["America/Sao_Paulo", "2026-12-23"],
  ["Asia/Tokyo", "2026-12-24"],
])("em %s, hoje é %s", async (fuso, data) => {
  expect((await chamar("POST", "", { linha: "35 ifood", fuso })).corpo.data).toBe(data);
});

test.each([undefined, 3, "Lua/Cratera"])("recusa o fuso %j", async (fuso) => {
  expect((await chamar("POST", "", { linha: "35 ifood", fuso })).status).toBe(400);
});

test("recusa a lista sem mês", async () => {
  expect((await chamar("GET", "")).status).toBe(400);
});

test.each(["2026-13", "0000-12", "12/2026", "%25"])("recusa o mês %s", async (mes) => {
  expect((await chamar("GET", `?mes=${mes}`)).status).toBe(400);
});

test("corrige um lançamento", async () => {
  await chamar("POST", "", { linha: "35 ifood ontem crédito", fuso: FUSO });
  const novo = { ...IFOOD, valorCentavos: 4000, formaPagamento: null };

  expect(await chamar("PUT", "/1", novo)).toEqual({ status: 200, corpo: { id: 1, ...novo } });
  expect((await chamar("GET", "?mes=2026-12")).corpo.lancamentos).toEqual([{ id: 1, ...novo }]);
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
  await chamar("POST", "", { linha: "35 ifood ontem crédito", fuso: FUSO });

  expect((await chamar("PUT", "/1", { ...IFOOD, ...mudanca })).status).toBe(400);
  expect((await chamar("GET", "?mes=2026-12")).corpo.lancamentos).toEqual([{ id: 1, ...IFOOD }]);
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
    await chamar("POST", "", { linha: "35 ifood ontem crédito", fuso: FUSO });
    await chamar("POST", "", { linha: "10 café", fuso: FUSO });

    expect(await chamar("DELETE", "/1")).toEqual({ status: 204, corpo: null });

    const { lancamentos } = (await chamar("GET", "?mes=2026-12")).corpo;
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
    const corpo = metodo === "GET" ? undefined : { linha: "35 ifood", fuso: FUSO };
    expect((await chamar(metodo, caminho, corpo, "")).status).toBe(401);
  });

  test("recusa um cookie adulterado", async () => {
    const adulterado = cookieDaAna.replace(/=./, (c) => (c === "=A" ? "=B" : "=A"));
    expect((await chamar("GET", "?mes=2026-12", undefined, adulterado)).status).toBe(401);
  });

  test("um usuário não vê, corrige nem exclui os lançamentos do outro", async () => {
    await chamar("POST", "", { linha: "35 ifood ontem crédito", fuso: FUSO });

    expect((await chamar("GET", "?mes=2026-12", undefined, cookieDaBia)).corpo.lancamentos).toEqual([]);
    expect((await chamar("PUT", "/1", IFOOD, cookieDaBia)).status).toBe(404);
    expect((await chamar("DELETE", "/1", undefined, cookieDaBia)).status).toBe(404);
    expect((await chamar("GET", "?mes=2026-12")).corpo.lancamentos).toEqual([{ id: 1, ...IFOOD }]);
  });

  test("ignora um dono enviado no corpo", async () => {
    const { id } = (await chamar("POST", "", { linha: "35 ifood", fuso: FUSO, usuarioId: "bia" })).corpo;
    await chamar("PUT", `/${id}`, { ...IFOOD, usuarioId: "bia" });
    expect((await chamar("GET", "?mes=2026-12")).corpo.lancamentos).toHaveLength(1);
  });

  test("sair encerra a sessão no servidor", async () => {
    const cookie = await criarConta("caio");
    expect((await chamar("GET", "?mes=2026-12", undefined, cookie)).status).toBe(200);

    await fetch(`http://127.0.0.1:${porta}/api/auth/sign-out`, {
      method: "POST",
      headers: { Cookie: cookie, Origin: `http://127.0.0.1:${porta}` },
    });

    expect((await chamar("GET", "?mes=2026-12", undefined, cookie)).status).toBe(401);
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

  test("perder o convite corta o acesso na hora", async () => {
    const cookie = await criarConta("eva");
    await banco.consultar("DELETE FROM convidados WHERE email = 'eva@exemplo.com'");
    expect((await chamar("GET", "?mes=2026-12", undefined, cookie)).status).toBe(403);
  });

  test("excluir a conta apaga a pessoa e os lançamentos dela", async () => {
    const cookie = await criarConta("fabio");
    await chamar("POST", "", { linha: "35 ifood", fuso: FUSO }, cookie);
    await chamar("POST", "", { linha: "10 café", fuso: FUSO });

    const resposta = await fetch(`http://127.0.0.1:${porta}/api/auth/delete-user`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookie,
        Origin: `http://127.0.0.1:${porta}`,
      },
      body: "{}",
    });

    expect(resposta.status).toBe(200);
    expect((await chamar("GET", "?mes=2026-12", undefined, cookie)).status).toBe(401);
    // Sobra só o café da Ana.
    expect(await banco.consultar("SELECT id FROM lancamentos")).toEqual([{ id: 2 }]);
  });
});

test("manda os cabeçalhos de proteção e não revela o Express", async () => {
  const { headers } = await fetch(`http://127.0.0.1:${porta}/api/lancamentos`);
  expect(headers.get("content-security-policy")).toContain("frame-ancestors 'none'");
  expect(headers.get("x-content-type-options")).toBe("nosniff");
  expect(headers.get("x-powered-by")).toBeNull();
});

describe("volta do Google", () => {
  const fetchReal = globalThis.fetch;
  afterEach(() => {
    globalThis.fetch = fetchReal;
  });

  /** Percorre o login inteiro, trocando só o servidor do Google por um falso. */
  async function entrarComGoogle(email: string) {
    const url = `http://127.0.0.1:${porta}`;
    const parte = (dados: object) => Buffer.from(JSON.stringify(dados)).toString("base64url");
    let nonce: string | null = null;
    globalThis.fetch = async (alvo, opcoes) => {
      if (!String(alvo).startsWith("https://oauth2.googleapis.com/token")) {
        return fetchReal(alvo, opcoes);
      }
      const pessoa = {
        iss: "https://accounts.google.com",
        aud: "id-do-google",
        sub: email,
        email,
        email_verified: true,
        name: email,
        nonce,
        exp: Math.floor(Date.now() / 1000) + 600,
      };
      const id_token = `${parte({ alg: "RS256" })}.${parte(pessoa)}.assinatura`;
      return Response.json({ access_token: "token-do-google", id_token, token_type: "Bearer" });
    };

    const ida = await fetch(`${url}/api/auth/sign-in/social`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: url },
      body: JSON.stringify({ provider: "google", callbackURL: "/", errorCallbackURL: "/" }),
    });
    const google = new URL((await ida.json()).url).searchParams;
    nonce = google.get("nonce");
    const cookie = ida.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
    const volta = await fetch(
      `${url}/api/auth/callback/google?code=x&state=${google.get("state")}`,
      { headers: { Cookie: cookie }, redirect: "manual" },
    );
    return {
      destino: volta.headers.get("location"),
      cookie: volta.headers.getSetCookie().map((c) => c.split(";")[0]).join("; "),
    };
  }

  test("deixa entrar quem foi convidado, sem guardar o token do Google aberto", async () => {
    await adicionarConvidado(banco, "gabi@exemplo.com");
    const { destino, cookie } = await entrarComGoogle("Gabi@exemplo.com");

    expect(destino).toBe("/");
    expect((await chamar("GET", "?mes=2026-12", undefined, cookie)).status).toBe(200);
    const [conta] = await banco.consultar<{ accessToken: string }>(
      `SELECT "accessToken" FROM "account" WHERE "providerId" = 'google'`,
    );
    expect(conta!.accessToken).not.toContain("token-do-google");
  });

  test("barra quem não foi convidado, sem gravar nada dele", async () => {
    const { destino } = await entrarComGoogle("intruso@exemplo.com");

    expect(destino).toContain("error=SEM_CONVITE");
    expect(await banco.consultar(`SELECT id FROM "user" WHERE email LIKE 'intruso%'`)).toEqual([]);
  });

  const pedir = (metodo: string, cookie: string, corpo?: unknown) =>
    chamar(metodo, "", corpo, cookie, "acesso");
  const sino = async (cookie = cookieDaAna) =>
    (await chamar("GET", "", undefined, cookie, "notificacoes")).corpo;
  const responder = (id: number | string, resposta: string, cookie = cookieDaAna) =>
    chamar("POST", `/pedidos/${id}/${resposta}`, undefined, cookie, "notificacoes");

  describe("pedido de acesso", () => {
    beforeEach(() => banco.executar("TRUNCATE pedidos_acesso RESTART IDENTITY"));

    test("quem não tem convite pede, o dono aceita e a pessoa entra", async () => {
      const { cookie } = await entrarComGoogle("Hugo@exemplo.com");
      expect((await pedir("GET", cookie)).corpo).toEqual({
        email: "hugo@exemplo.com",
        situacao: "nenhum",
      });
      expect(await banco.consultar("SELECT id FROM pedidos_acesso")).toEqual([]);

      // O e-mail do corpo é ignorado, e repetir não cria outro pedido.
      const corpo = { email: "outro@exemplo.com" };
      expect((await pedir("POST", cookie, corpo)).corpo.situacao).toBe("pedido");
      await pedir("POST", cookie);
      const { pedidos } = await sino();
      expect(pedidos).toMatchObject([{ id: 1, email: "hugo@exemplo.com", nome: "Hugo@exemplo.com" }]);

      expect((await responder(1, "aceitar")).status).toBe(204);
      expect((await sino()).pedidos).toEqual([]);
      expect((await pedir("GET", cookie)).corpo.situacao).toBe("liberado");
      expect((await entrarComGoogle("hugo@exemplo.com")).destino).toBe("/");
      expect((await responder(1, "aceitar")).status).toBe(404);
    });

    test("recusado não pede de novo, mas ainda pode ser convidado", async () => {
      const { cookie } = await entrarComGoogle("iris@exemplo.com");
      await pedir("POST", cookie);
      expect((await responder(1, "recusar")).status).toBe(204);
      await pedir("POST", cookie);
      expect((await sino()).pedidos).toEqual([]);
      expect((await entrarComGoogle("iris@exemplo.com")).destino).toContain("SEM_CONVITE");

      await adicionarConvidado(banco, "iris@exemplo.com");
      expect((await entrarComGoogle("iris@exemplo.com")).destino).toBe("/");
      expect(await banco.consultar("SELECT id FROM pedidos_acesso")).toEqual([]);
    });

    test("só o dono vê e responde os pedidos", async () => {
      await pedir("POST", (await entrarComGoogle("joel@exemplo.com")).cookie);
      expect((await sino(cookieDaBia)).pedidos).toEqual([]);
      expect((await responder(1, "aceitar", cookieDaBia)).status).toBe(403);
      expect((await responder(1, "aceitar", "")).status).toBe(401);
      expect((await responder(1, "apagar")).status).toBe(404);
      expect((await responder("abc", "aceitar")).status).toBe(404);
      expect((await sino()).pedidos).toHaveLength(1);
    });

    test("sem o cookie, com ele adulterado ou vencido, não dá para pedir", async () => {
      const { cookie } = await entrarComGoogle("kaio@exemplo.com");
      const vencido = CIFRA.cifrar(
        JSON.stringify({ email: "kaio@exemplo.com", nome: "", expira: Date.now() - 1 }),
        "pedido-de-acesso",
      );
      const ruins = ["", cookie.replace(/(pedido_de_acesso=.{20})./, "$1_"), `pedido_de_acesso=${encodeURIComponent(vencido)}`];
      for (const ruim of ruins) expect((await pedir("POST", ruim)).status).toBe(401);
      // O cookie também não serve de sessão.
      expect((await chamar("GET", "?mes=2026-12", undefined, cookie)).status).toBe(401);
      expect((await sino()).pedidos).toEqual([]);
    });

    test("quem perdeu o convite pede pela própria sessão", async () => {
      const cookie = await criarConta("lia");
      await banco.consultar("DELETE FROM convidados WHERE email = 'lia@exemplo.com'");
      expect((await pedir("POST", cookie)).corpo).toEqual({
        email: "lia@exemplo.com",
        situacao: "pedido",
      });
    });

    test("a fila tem limite", async () => {
      await banco.executar(
        "INSERT INTO pedidos_acesso (email, nome) SELECT n || '@x.com', '' FROM generate_series(1, 50) n",
      );
      const { cookie } = await entrarComGoogle("mia@exemplo.com");
      expect((await pedir("POST", cookie)).status).toBe(503);
      await responder(1, "recusar");
      expect((await pedir("POST", cookie)).status).toBe(200);
    });
  });

  test("as novidades são novas até cada pessoa ver, e só as posteriores à conta", async () => {
    const novas = async (cookie: string) =>
      (await sino(cookie)).novidades.filter((n: { nova: boolean }) => n.nova).length;
    await banco.executar(`UPDATE "user" SET "createdAt" = '2026-01-01'`);
    expect(await novas(cookieDaAna)).toBe(NOVIDADES.length);

    await chamar("POST", "/vistas", undefined, cookieDaAna, "notificacoes");
    expect(await novas(cookieDaAna)).toBe(0);
    expect(await novas(cookieDaBia)).toBe(NOVIDADES.length);

    await banco.executar(`UPDATE "user" SET "createdAt" = '2099-01-01'`);
    expect(await novas(cookieDaBia)).toBe(0);
    expect((await sino(cookieDaBia)).novidades).toHaveLength(NOVIDADES.length);
  });

  test("os ids das novidades não se repetem e a mais nova vem primeiro", () => {
    const ids = NOVIDADES.map((n) => n.id);
    expect(ids).toEqual([...new Set(ids)].sort((a, b) => b - a));
  });
});

describe("convites", () => {
  const convites = (metodo: string, caminho = "", corpo?: unknown, cookie = cookieDaAna) =>
    chamar(metodo, caminho, corpo, cookie, "convidados");

  beforeEach(async () => {
    await banco.executar(
      "DELETE FROM convidados WHERE email <> 'bia@exemplo.com'; ALTER TABLE convidados ALTER COLUMN id RESTART WITH 500",
    );
  });

  test("o dono adiciona, edita e remove, e vê quem já entrou", async () => {
    expect((await convites("POST", "", { email: " Leo@Gmail.com " })).status).toBe(201);
    const { corpo } = await convites("GET");
    expect(corpo).toMatchObject([
      { email: "bia@exemplo.com", entrou: true },
      { email: "leo@gmail.com", entrou: false },
    ]);

    const { id } = corpo[1];
    expect((await convites("PUT", `/${id}`, { email: "leonardo@gmail.com" })).status).toBe(200);
    expect((await convites("GET")).corpo[1].email).toBe("leonardo@gmail.com");

    expect((await convites("DELETE", `/${id}`)).status).toBe(204);
    expect((await convites("GET")).corpo).toHaveLength(1);
  });

  test("um convidado não vê nem muda a lista", async () => {
    const corpo = { email: "intruso@gmail.com" };
    expect((await convites("GET", "", undefined, cookieDaBia)).status).toBe(403);
    expect((await convites("POST", "", corpo, cookieDaBia)).status).toBe(403);
    expect((await convites("PUT", "/1", corpo, cookieDaBia)).status).toBe(403);
    expect((await convites("DELETE", "/1", undefined, cookieDaBia)).status).toBe(403);
    expect((await convites("GET")).corpo).toHaveLength(1);
  });

  test("sem sessão, nada responde", async () => {
    expect((await convites("GET", "", undefined, "")).status).toBe(401);
  });

  test.each([undefined, 3, "", "leo", "leo@gmail", "a@x.com,b@x.com"])(
    "recusa o e-mail %j",
    async (email) => {
      expect((await convites("POST", "", { email })).status).toBe(400);
    },
  );

  test("recusa e-mails repetidos, inclusive o do dono", async () => {
    await convites("POST", "", { email: "leo@gmail.com" });
    const { id } = (await convites("GET")).corpo[1];

    for (const email of ["BIA@exemplo.com", DONO]) {
      expect((await convites("POST", "", { email })).status).toBe(409);
      expect((await convites("PUT", `/${id}`, { email })).status).toBe(409);
    }
  });

  test("editar e remover um convite que não existe responde 404", async () => {
    expect((await convites("PUT", "/99999", { email: "x@gmail.com" })).status).toBe(404);
    expect((await convites("DELETE", "/99999")).status).toBe(404);
  });

  test("só o dono é apontado como dono", async () => {
    const eu = (cookie: string) => chamar("GET", "", undefined, cookie, "eu");
    expect((await eu(cookieDaAna)).corpo).toEqual({ dono: true });
    expect((await eu(cookieDaBia)).corpo).toEqual({ dono: false });
  });
});

describe("resumo do ano", () => {
  const resumo = (busca: string, cookie = cookieDaAna) =>
    chamar("GET", busca, undefined, cookie, "resumo");

  test("soma só os lançamentos de quem pediu", async () => {
    await chamar("POST", "", { linha: "35 ifood ontem crédito", fuso: FUSO });

    const daAna = await resumo("?ano=2026");
    expect(daAna.status).toBe(200);
    expect(daAna.corpo.meses[11].totais.gastosCentavos).toBe(3500);
    expect(daAna.corpo.maioresGastos).toEqual([{ id: 1, ...IFOOD }]);

    const daBia = await resumo("?ano=2026", cookieDaBia);
    expect(daBia.corpo.totais.gastosCentavos).toBe(0);
    expect(daBia.corpo.maioresGastos).toEqual([]);
  });

  test("resume um mês só, de quem pediu", async () => {
    await chamar("POST", "", { linha: "35 ifood ontem crédito", fuso: FUSO });
    await chamar("POST", "", { linha: "50 mercado 10/11", fuso: FUSO });
    await chamar("POST", "", { linha: "9 pão", fuso: FUSO }, cookieDaBia);

    expect((await resumo("/2026-12")).corpo).toMatchObject({
      mes: "2026-12",
      quantidade: 1,
      totais: { gastosCentavos: 3500 },
      gastosPorCategoria: [{ categoria: "Restaurantes", centavos: 3500 }],
    });
    expect((await resumo("/2026-13")).status).toBe(400);
    expect((await resumo("/2026-12", "")).status).toBe(401);
  });

  test.each(["", "?ano=26", "?ano=0000", "?ano=2026-01", "?ano=2026&ano=2025"])(
    "recusa %j",
    async (busca) => {
      expect((await resumo(busca)).status).toBe(400);
    },
  );

  test("sem sessão, não responde", async () => {
    expect((await resumo("?ano=2026", "")).status).toBe(401);
  });
});

describe("cartões e faturas", () => {
  const NUBANK = {
    nome: "Nubank",
    diaVirada: 5,
    diaVencimento: 12,
  };
  const cartoes = (metodo: string, caminho = "", corpo?: unknown, cookie = cookieDaAna) =>
    chamar(metodo, caminho, corpo, cookie, "cartoes");
  const fatura = async (cartao: number, mes: string, cookie = cookieDaAna) =>
    (await chamar("GET", `/${cartao}/${mes}`, undefined, cookie, "faturas")).corpo;
  const lancar = async (linha: string, cookie = cookieDaAna) =>
    (await chamar("POST", "", { linha, fuso: FUSO }, cookie)).corpo;
  const descricoes = (corpo: { lancamentos: { descricao: string }[] }) =>
    corpo.lancamentos.map((l) => l.descricao);

  beforeEach(() => banco.executar("TRUNCATE cartoes RESTART IDENTITY"));

  test("cadastra, edita, troca o principal e exclui", async () => {
    expect((await cartoes("POST", "", NUBANK)).status).toBe(201);
    await cartoes("POST", "", { ...NUBANK, nome: " Itaú ", diaVencimento: null });
    expect((await cartoes("GET")).corpo).toEqual([
      { id: 1, principal: true, ...NUBANK },
      { id: 2, principal: false, ...NUBANK, nome: "Itaú", diaVencimento: null },
    ]);

    const mudado = { ...NUBANK, nome: "Itaú", diaVirada: 20 };
    expect((await cartoes("PUT", "/2", { ...mudado, principal: true })).status).toBe(200);
    expect((await cartoes("GET")).corpo).toEqual([
      { id: 1, principal: false, ...NUBANK },
      { id: 2, principal: true, ...mudado },
    ]);

    // Sem o principal, o que sobra assume.
    expect((await cartoes("DELETE", "/2")).status).toBe(204);
    expect((await cartoes("GET")).corpo).toMatchObject([{ id: 1, principal: true }]);
  });

  test.each([
    ["nome vazio", { nome: " " }],
    ["nome longo", { nome: "a".repeat(31) }],
    ["nome com forma de pagamento", { nome: "Vale alimentação" }],
    ["nome com parcelas", { nome: "loja 10x" }],
    ["nome repetido", { nome: "NUBANK" }],
    ["virada", { diaVirada: 32 }],
    ["virada quebrada", { diaVirada: 1.5 }],
    ["vencimento", { diaVencimento: 0 }],
  ])("recusa %s inválido", async (_nome, mudanca) => {
    await cartoes("POST", "", NUBANK);
    expect((await cartoes("POST", "", { ...NUBANK, nome: "outro", ...mudanca })).status).toBe(400);
    expect((await cartoes("GET")).corpo).toHaveLength(1);
  });

  test("a compra vai para a fatura certa do cartão citado", async () => {
    await cartoes("POST", "", NUBANK);
    await cartoes("POST", "", { ...NUBANK, nome: "Itaú", diaVirada: 28 });
    await lancar("10 antes 4/12 crédito nubank");
    await lancar("20 depois 5/12 crédito nubank");
    await lancar("+5 estorno 6/12 crédito nubank");
    await lancar("40 outro 5/12 crédito itaú");
    await lancar("80 sem cartão 5/12 pix");

    expect(descricoes(await fatura(1, "2026-12"))).toEqual(["antes"]);
    const janeiro = await fatura(1, "2027-01");
    expect(descricoes(janeiro)).toEqual(["estorno", "depois"]);
    expect(janeiro.totalCentavos).toBe(1500);
    expect(descricoes(await fatura(2, "2026-12"))).toEqual(["outro"]);
    expect(await fatura(2, "2027-02")).toEqual({ totalCentavos: 0, lancamentos: [] });
  });

  test("parcelas ficam uma em cada mês e fatura, e são excluídas juntas", async () => {
    await cartoes("POST", "", NUBANK);
    await lancar("7 café 20/12 crédito");
    const primeira = await lancar("100 tênis 3x 20/12 crédito");
    expect(primeira).toMatchObject({ valorCentavos: 3334, fatura: "2027-01" });

    for (const [mes, valor] of [["2027-02", 3333], ["2027-03", 3333]] as const) {
      expect((await fatura(1, mes)).totalCentavos).toBe(valor);
    }
    const doMes = (await chamar("GET", "?mes=2027-01")).corpo.lancamentos;
    expect(doMes).toMatchObject([{ data: "2027-01-20", parcela: { numero: 2, total: 3 } }]);

    expect((await chamar("DELETE", `/${doMes[0].id}`)).status).toBe(204);
    expect(descricoes(await fatura(1, "2027-01"))).toEqual(["café"]);
    expect((await fatura(1, "2027-03")).lancamentos).toEqual([]);
  });

  test("corrige a fatura e o cartão, sem perder o número da parcela", async () => {
    await cartoes("POST", "", NUBANK);
    const { id, ...compra } = await lancar("100 tênis 2x 20/12 crédito");

    const mudada = { ...compra, fatura: "2026-12", parcela: { numero: 9, total: 9 } };
    expect((await chamar("PUT", `/${id}`, mudada)).corpo).toEqual({
      id,
      ...compra,
      fatura: "2026-12",
    });
    expect((await fatura(1, "2026-12")).lancamentos).toHaveLength(1);

    // Fora do crédito, o cartão sai.
    const noPix = await chamar("PUT", `/${id}`, { ...compra, formaPagamento: "pix" });
    expect(noPix.corpo).toMatchObject({ cartaoId: null, fatura: null });
  });

  test("mudar o cartão não mexe nas compras já feitas", async () => {
    await cartoes("POST", "", NUBANK);
    await lancar("10 café 10/12 crédito");
    await cartoes("PUT", "/1", { ...NUBANK, diaVirada: 20 });
    expect(descricoes(await fatura(1, "2027-01"))).toEqual(["café"]);
  });

  test("excluir o cartão mantém as compras no mês", async () => {
    await cartoes("POST", "", NUBANK);
    await lancar("10 café 10/12 crédito");
    await cartoes("DELETE", "/1");
    expect(descricoes((await chamar("GET", "?mes=2026-12")).corpo)).toEqual(["café"]);
  });

  test.each(["2026-10", "2027-03", "2026-13", 5])("recusa a fatura %j", async (outra) => {
    await cartoes("POST", "", NUBANK);
    const { id, ...compra } = await lancar("10 café 10/12 crédito");
    expect((await chamar("PUT", `/${id}`, { ...compra, fatura: outra })).status).toBe(400);
  });

  test.each(["/1/2026-13", "/abc/2026-12", "/0/2026-12"])("fatura %s é inválida", async (caminho) => {
    expect((await chamar("GET", caminho, undefined, cookieDaAna, "faturas")).status).toBe(400);
  });

  test("um usuário não vê, usa nem muda o cartão do outro", async () => {
    await cartoes("POST", "", NUBANK);
    await lancar("10 café 10/12 crédito");

    expect((await cartoes("GET", "", undefined, cookieDaBia)).corpo).toEqual([]);
    expect((await cartoes("PUT", "/1", NUBANK, cookieDaBia)).status).toBe(404);
    expect((await cartoes("DELETE", "/1", undefined, cookieDaBia)).status).toBe(404);
    expect((await fatura(1, "2027-01", cookieDaBia)).lancamentos).toEqual([]);

    const daBia = await lancar("10 chá 10/12 crédito nubank", cookieDaBia);
    expect(daBia).toMatchObject({ descricao: "chá nubank", cartaoId: null });
    const { id, ...compra } = daBia;
    const roubo = { ...compra, cartaoId: 1, fatura: "2027-01" };
    expect((await chamar("PUT", `/${id}`, roubo, cookieDaBia)).status).toBe(400);
    expect((await cartoes("GET")).corpo).toHaveLength(1);
  });

  test("tornar um cartão principal não muda os de outra pessoa", async () => {
    await cartoes("POST", "", NUBANK);
    await cartoes("POST", "", { ...NUBANK, nome: "Itaú", principal: true });
    await cartoes("POST", "", { ...NUBANK, principal: true }, cookieDaBia);
    expect((await cartoes("GET")).corpo).toMatchObject([{ principal: false }, { principal: true }]);
  });

  test("sem sessão, nada responde", async () => {
    expect((await cartoes("GET", "", undefined, "")).status).toBe(401);
    expect((await chamar("GET", "/1/2026-12", undefined, "", "faturas")).status).toBe(401);
  });

  test("o banco não guarda nada do cartão que dê para ler", async () => {
    await cartoes("POST", "", NUBANK);
    await lancar("100 tênis 2x crédito");
    const linhas = JSON.stringify([
      await banco.consultar("SELECT * FROM cartoes"),
      await banco.consultar("SELECT * FROM lancamentos"),
    ]);
    expect(linhas).not.toMatch(/nubank|virada|2027-01"|tênis/i);
  });
});

describe("categorias e reservas", () => {
  const reservas = (metodo: string, caminho = "", corpo?: unknown, cookie = cookieDaAna) =>
    chamar(metodo, caminho, corpo, cookie, "reservas");
  const lancar = (linha: string, cookie = cookieDaAna) =>
    chamar("POST", "", { linha, fuso: FUSO }, cookie);
  const saldo = async (cookie = cookieDaAna) =>
    (await reservas("GET", "", undefined, cookie)).corpo[0]?.saldoCentavos;
  const doMes = async (mes = "2026-12") => (await chamar("GET", `?mes=${mes}`)).corpo;

  beforeEach(() => banco.executar("TRUNCATE objetivos, regras RESTART IDENTITY"));

  const trocar = (id: number, corpo: unknown, cookie = cookieDaAna) =>
    chamar("PUT", `/${id}/categoria`, corpo, cookie);
  const categorias = async (mes?: string) =>
    (await doMes(mes)).lancamentos.map((l: { categoria: string }) => l.categoria);

  test("trocar a categoria vale para as parcelas e para os próximos com o mesmo nome", async () => {
    const { id } = (await lancar("100 zé 2x crédito")).corpo;
    expect(await categorias("2027-01")).toEqual(["Outros"]);

    expect(await trocar(id, { categoria: "Mercado" })).toEqual({ status: 200, corpo: { outros: 0 } });
    expect(await categorias("2027-01")).toEqual(["Mercado"]);
    expect((await doMes("2027-01")).lancamentos).toMatchObject([
      { valorCentavos: 5000, parcela: { numero: 2, total: 2 } },
    ]);
    expect((await lancar("9 ZE")).corpo.categoria).toBe("Mercado");

    // Vale a última escolha, e só uma regra fica guardada.
    await trocar(id, { categoria: "Lazer" });
    expect((await lancar("9 zé")).corpo.categoria).toBe("Lazer");
    expect(await banco.consultar("SELECT id FROM regras")).toHaveLength(1);
  });

  test("os antigos com o mesmo nome só mudam se a pessoa pedir", async () => {
    await lancar("100 zé 3x crédito");
    await lancar("5 zé 30/11/2026");
    await lancar("7 zé da esquina");
    const { id } = (await lancar("9 zé")).corpo;

    // A compra parcelada conta uma vez só.
    expect((await trocar(id, { categoria: "Mercado" })).corpo).toEqual({ outros: 2 });
    expect(await categorias()).toEqual(["Mercado", "Outros", "Outros"]);
    expect((await trocar(id, { categoria: "Mercado", todos: true })).corpo).toEqual({ outros: 0 });
    expect(await categorias()).toEqual(["Mercado", "Outros", "Mercado"]);
    expect(await categorias("2026-11")).toEqual(["Mercado"]);
    expect(await categorias("2027-01")).toEqual(["Mercado"]);
  });

  test("corrigir pelo formulário também ensina, e arrumar o nome refaz o palpite", async () => {
    const { id, ...gasto } = (await lancar("35 ifod")).corpo;
    expect(gasto.categoria).toBe("Outros");
    const arrumado = await chamar("PUT", `/${id}`, { ...gasto, descricao: "ifood" });
    expect(arrumado.corpo.categoria).toBe("Restaurantes");
    expect(await banco.consultar("SELECT id FROM regras")).toEqual([]);

    await chamar("PUT", `/${id}`, { ...arrumado.corpo, categoria: "Lazer" });
    expect((await lancar("20 ifood")).corpo.categoria).toBe("Lazer");
  });

  test("recusa categoria desconhecida, e só gastos têm uma", async () => {
    const { id } = (await lancar("35 ifood")).corpo;
    for (const categoria of ["Luxo", null, undefined, 3]) {
      expect((await trocar(id, { categoria })).status).toBe(400);
    }
    expect((await chamar("PUT", `/${id}`, { ...IFOOD, categoria: "Luxo" })).status).toBe(400);
    const ganho = (await lancar("+10 venda")).corpo;
    expect((await trocar(ganho.id, { categoria: "Lazer" })).status).toBe(404);
  });

  test("um gasto anterior às categorias recebe a do dicionário", async () => {
    const { id } = (await lancar("35 uber")).corpo;
    const [dono] = await banco.consultar<{ usuario_id: string }>("SELECT usuario_id FROM lancamentos");
    const antigo = JSON.stringify({ valorCentavos: 3500, descricao: "uber", formaPagamento: null });
    await banco.consultar("UPDATE lancamentos SET conteudo = $1 WHERE id = $2", [
      CIFRA.cifrar(antigo, dono!.usuario_id),
      id,
    ]);
    expect(await categorias()).toEqual(["Transporte"]);
  });

  test("cada pessoa define o que é essencial, e o resumo acompanha", async () => {
    const definir = (corpo: unknown, cookie = cookieDaAna) =>
      chamar("PUT", "", corpo, cookie, "categorias");
    const divisao = async (cookie = cookieDaAna) =>
      (await chamar("GET", "?ano=2026", undefined, cookie, "resumo")).corpo.divisao;
    await lancar("10 cinema");
    expect(await divisao()).toEqual({ essencial: 0, naoEssencial: 1000, semDefinicao: 0 });

    expect((await definir({ categoria: "Lazer", essencial: true })).status).toBe(204);
    expect(await divisao()).toEqual({ essencial: 1000, naoEssencial: 0, semDefinicao: 0 });
    await definir({ categoria: "Lazer", essencial: null });
    expect(await divisao()).toEqual({ essencial: 0, naoEssencial: 0, semDefinicao: 1000 });

    const daBia = await chamar("GET", "", undefined, cookieDaBia, "categorias");
    expect(daBia.corpo).toMatchObject({ Lazer: false, "Cuidados pessoais": true });
    expect((await definir({ categoria: "Luxo", essencial: true })).status).toBe(400);
    expect((await definir({ categoria: "Lazer" })).status).toBe(400);
  });

  test("o que uma pessoa ensina não muda o app da outra", async () => {
    const { id } = (await lancar("35 ifood")).corpo;
    const daBia = (await lancar("35 ifood", cookieDaBia)).corpo;
    await trocar(id, { categoria: "Lazer", todos: true });

    expect((await lancar("35 ifood", cookieDaBia)).corpo.categoria).toBe("Restaurantes");
    const { lancamentos } = (await chamar("GET", "?mes=2026-12", undefined, cookieDaBia)).corpo;
    expect(lancamentos).toMatchObject([
      { categoria: "Restaurantes" },
      { id: daBia.id, categoria: "Restaurantes" },
    ]);
  });

  test("guardar cria o objetivo uma vez, e o saldo do mês desconta", async () => {
    await lancar("+1000 salário");
    expect((await lancar("200 reserva Viagem")).corpo).toMatchObject({ tipo: "reserva", objetivoId: 1 });
    expect((await lancar("50 reserva viágem 30/11/2026")).corpo).toMatchObject({
      descricao: "Viagem",
      objetivoId: 1,
    });
    await lancar("100 retirada viagem");

    expect((await reservas("GET")).corpo).toEqual([
      { id: 1, nome: "Viagem", metaCentavos: null, saldoCentavos: 15000 },
    ]);
    expect((await doMes()).totais).toEqual({
      ganhosCentavos: 100000,
      gastosCentavos: 0,
      reservadoCentavos: 10000,
      saldoCentavos: 90000,
    });
  });

  test("o que chega direto na reserva conta como ganho e não muda o saldo", async () => {
    const totais = async () => (await doMes()).totais;
    const guardado = { ganhosCentavos: 0, gastosCentavos: 0, reservadoCentavos: 20000, saldoCentavos: -20000 };
    const recebido = { ...guardado, ganhosCentavos: 20000, saldoCentavos: 0 };
    const { id, ...reserva } = (await lancar("+200 reserva viagem")).corpo;
    expect(await totais()).toEqual(recebido);
    expect(await saldo()).toBe(20000);

    // Dá para trocar depois, nos dois sentidos.
    await chamar("PUT", `/${id}`, { ...reserva, recebido: false });
    expect(await totais()).toEqual(guardado);
    await chamar("PUT", `/${id}`, { ...reserva, recebido: true });
    expect(await totais()).toEqual(recebido);
    expect((await chamar("GET", "/2026-12", undefined, cookieDaAna, "resumo")).corpo.totais).toEqual(recebido);

    // Numa retirada ou num gasto, a marca não vale.
    const retirada = (await lancar("50 retirada viagem")).corpo;
    const gasto = (await lancar("10 café")).corpo;
    for (const l of [retirada, gasto]) {
      const { corpo } = await chamar("PUT", `/${l.id}`, { ...l, recebido: true });
      expect(corpo.recebido).toBe(false);
    }
  });

  test("não deixa retirar mais do que há, nem de um objetivo que não existe", async () => {
    await lancar("200 reserva viagem");
    expect((await lancar("200,01 retirada viagem")).status).toBe(400);
    expect((await lancar("1 retirada carro")).corpo.erro).toContain("Você tem: viagem");
    expect((await lancar("200 retirada viagem")).status).toBe(201);
    expect(await saldo()).toBe(0);
    expect((await reservas("GET")).corpo).toHaveLength(1);
  });

  test("corrigir ou excluir não pode deixar a reserva negativa", async () => {
    const { id, ...reserva } = (await lancar("200 reserva viagem")).corpo;
    const retirada = (await lancar("150 retirada viagem")).corpo;
    await lancar("10 reserva carro");

    expect((await chamar("PUT", `/${id}`, { ...reserva, valorCentavos: 14999 })).status).toBe(400);
    expect((await chamar("PUT", `/${id}`, { ...reserva, objetivoId: 2 })).status).toBe(400);
    expect((await chamar("DELETE", `/${id}`)).status).toBe(400);
    expect(await saldo()).toBe(5000);

    expect((await chamar("PUT", `/${id}`, { ...reserva, valorCentavos: 15000 })).status).toBe(200);
    expect((await chamar("DELETE", `/${retirada.id}`)).status).toBe(204);
    expect((await chamar("DELETE", `/${id}`)).status).toBe(204);
    expect(await saldo()).toBe(0);
  });

  test("um gasto não vira reserva, nem o contrário", async () => {
    const { id: reserva, ...dados } = (await lancar("200 reserva viagem")).corpo;
    const { id: gasto } = (await lancar("10 café")).corpo;
    expect((await chamar("PUT", `/${gasto}`, dados)).status).toBe(400);
    expect((await chamar("PUT", `/${reserva}`, IFOOD)).status).toBe(400);
    expect(await saldo()).toBe(20000);
  });

  test("edita nome e meta, e só exclui o objetivo vazio", async () => {
    await lancar("200 reserva viagem");
    await lancar("10 reserva carro");
    const editar = (dados: object) =>
      reservas("PUT", "/1", { nome: "viagem", metaCentavos: 500000, ...dados });

    expect((await editar({ nome: " Praia " })).status).toBe(200);
    expect((await reservas("GET")).corpo[0]).toMatchObject({ nome: "Praia", metaCentavos: 500000 });
    for (const ruim of [
      { nome: "" },
      { nome: "CARRO" },
      { nome: "férias pix" },
      { metaCentavos: 0 },
      { metaCentavos: 1.5 },
      { metaCentavos: "10" },
    ]) {
      expect((await editar(ruim)).status).toBe(400);
    }

    expect((await reservas("DELETE", "/1")).status).toBe(400);
    await lancar("200 retirada praia");
    expect((await reservas("DELETE", "/1")).status).toBe(204);
    expect((await doMes()).lancamentos).toHaveLength(3);
    // Sem o objetivo, o que sobrou dele pode ser excluído em qualquer ordem.
    expect((await chamar("DELETE", "/1")).status).toBe(204);
  });

  test("um usuário não vê, usa nem muda as reservas do outro", async () => {
    const { id, ...reserva } = (await lancar("200 reserva viagem")).corpo;

    expect((await reservas("GET", "", undefined, cookieDaBia)).corpo).toEqual([]);
    expect((await lancar("1 retirada viagem", cookieDaBia)).status).toBe(400);
    const dados = { nome: "x", metaCentavos: null };
    expect((await reservas("PUT", "/1", dados, cookieDaBia)).status).toBe(404);
    expect((await reservas("DELETE", "/1", undefined, cookieDaBia)).status).toBe(404);

    const { id: daBia } = (await lancar("5 reserva viagem", cookieDaBia)).corpo;
    expect((await chamar("PUT", `/${daBia}`, reserva, cookieDaBia)).status).toBe(400);
    const { id: gasto } = (await lancar("9 pão")).corpo;
    expect((await trocar(gasto, { categoria: "Lazer", todos: true }, cookieDaBia)).status).toBe(404);
    expect(await saldo()).toBe(20000);
    expect((await doMes()).lancamentos).toMatchObject([{ id: gasto, categoria: "Mercado" }, { id }]);
  });

  test("sem sessão, nada responde", async () => {
    expect((await reservas("GET", "", undefined, "")).status).toBe(401);
    expect((await trocar(1, { categoria: "Lazer" }, "")).status).toBe(401);
    expect((await chamar("GET", "", undefined, "", "categorias")).status).toBe(401);
  });

  test("o banco não guarda nomes, metas nem categorias que dê para ler", async () => {
    await lancar("200 reserva viagem");
    await reservas("PUT", "/1", { nome: "viagem", metaCentavos: 123456 });
    const { id } = (await lancar("10 café")).corpo;
    await trocar(id, { categoria: "Lazer" });
    const linhas = JSON.stringify([
      await banco.consultar("SELECT * FROM objetivos"),
      await banco.consultar("SELECT * FROM regras"),
      await banco.consultar("SELECT * FROM lancamentos"),
    ]);
    expect(linhas).not.toMatch(/viagem|123456|café|lazer/i);
  });
});
