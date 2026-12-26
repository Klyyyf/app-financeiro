import { fromNodeHeaders, toNodeHandler } from "better-auth/node";
import express, { type ErrorRequestHandler, type Express, type Response } from "express";
import type { Banco } from "./banco.ts";
import { listarCartoes } from "./cartoes.ts";
import {
  corrigir,
  excluir,
  listarDaFatura,
  listarDoAno,
  listarDoMes,
  salvar,
  somar,
} from "./lancamentos.ts";
import { dataDeHoje } from "./dataDeHoje.ts";
import { lerLinha } from "./lerLinha.ts";
import { podeEntrar } from "./convidados.ts";
import { lerId } from "./lerId.ts";
import type { Login } from "./login.ts";
import { resumirAno } from "./resumo.ts";
import { rotasCartoes } from "./rotasCartoes.ts";
import { rotasConvidados } from "./rotasConvidados.ts";
import { proteger } from "./seguranca.ts";
import { validarLancamento } from "./validarLancamento.ts";

const MES = /^(?!0000)\d{4}-(0[1-9]|1[0-2])$/;
const NAO_ENCONTRADO = { erro: "Lançamento não encontrado." };

type Opcoes = {
  banco: Banco;
  login: Login;
  url: string;
  dono: string;
  agora: () => Date;
};

/** Monta as rotas. O que elas usam vem de fora para facilitar os testes. */
export function criarApp({ banco, login, url, dono, agora }: Opcoes): Express {
  const app = express();

  app.disable("x-powered-by");
  app.use(proteger(url));

  // Rotas de entrar, sair e consultar a sessão, prontas do Better Auth. Ficam
  // antes do express.json() porque ele mesmo lê o corpo da requisição.
  app.all("/api/auth/*splat", toNodeHandler(login));

  // Daqui para baixo, só passa quem tem uma sessão válida no cookie e continua
  // na lista. Assim, tirar alguém dela vale na hora, mesmo já tendo entrado.
  app.use("/api", async (req, res, next) => {
    const sessao = await login.api.getSession({ headers: fromNodeHeaders(req.headers) });
    if (sessao === null) {
      res.status(401).json({ erro: "Entre na sua conta para continuar." });
      return;
    }
    if (!(await podeEntrar(banco, dono, sessao.user.email))) {
      res.status(403).json({ erro: "Este app é só para convidados." });
      return;
    }
    res.locals.usuarioId = sessao.user.id;
    res.locals.ehDono = sessao.user.email.toLowerCase() === dono;
    next();
  });

  // Converte o corpo JSON da requisição em objeto, disponível em req.body.
  app.use(express.json());

  // Diz à tela se deve mostrar o botão de convites.
  app.get("/api/eu", (_req, res) => {
    res.json({ dono: res.locals.ehDono });
  });

  // Esconder o botão não protege nada: quem barra os outros é o servidor.
  app.use(
    "/api/convidados",
    (_req, res, next) => {
      if (res.locals.ehDono) next();
      else res.status(403).json({ erro: "Só o dono do app gerencia os convites." });
    },
    rotasConvidados(banco, dono),
  );

  app.use("/api/cartoes", rotasCartoes(banco));

  app.get("/api/faturas/:cartao/:fatura", async (req, res) => {
    const { fatura } = req.params;
    const cartaoId = lerId(req.params.cartao);
    if (cartaoId === null || !MES.test(fatura)) {
      res.status(400).json({ erro: "Fatura inválida." });
      return;
    }
    // O cartão de outra pessoa dá uma fatura vazia, porque a busca é por dono.
    const lancamentos = await listarDaFatura(banco, usuarioDe(res), cartaoId, fatura);
    const { saldoCentavos } = somar(lancamentos);
    // Um estorno entra como ganho e diminui a fatura. O "|| 0" evita o -0.
    res.json({ totalCentavos: -saldoCentavos || 0, lancamentos });
  });

  app.post("/api/lancamentos", async (req, res) => {
    const linha: unknown = req.body?.linha;
    if (typeof linha !== "string") {
      res.status(400).json({ erro: "Envie a linha de texto do lançamento." });
      return;
    }
    const hoje = lerHoje(agora(), req.body.fuso);
    if (hoje === null) {
      res.status(400).json({ erro: "Fuso horário desconhecido." });
      return;
    }
    const resultado = lerLinha(linha, hoje, await listarCartoes(banco, usuarioDe(res)));
    if (!resultado.ok) {
      res.status(400).json({ erro: resultado.erro });
      return;
    }
    const { lancamento, parcelas } = resultado;
    res.status(201).json(await salvar(banco, usuarioDe(res), lancamento, parcelas));
  });

  app.get("/api/lancamentos", async (req, res) => {
    const { mes } = req.query;
    if (typeof mes !== "string" || !MES.test(mes)) {
      res.status(400).json({ erro: "O mês precisa estar no formato AAAA-MM." });
      return;
    }
    const lancamentos = await listarDoMes(banco, usuarioDe(res), mes);
    res.json({ mes, totais: somar(lancamentos), lancamentos });
  });

  app.get("/api/resumo", async (req, res) => {
    const { ano } = req.query;
    if (typeof ano !== "string" || !/^(?!0000)\d{4}$/.test(ano)) {
      res.status(400).json({ erro: "O ano precisa estar no formato AAAA." });
      return;
    }
    res.json(resumirAno(ano, await listarDoAno(banco, usuarioDe(res), ano)));
  });

  app.put("/api/lancamentos/:id", async (req, res) => {
    const id = lerId(req.params.id);
    const resultado = validarLancamento(req.body, await listarCartoes(banco, usuarioDe(res)));
    if (!resultado.ok) {
      res.status(400).json({ erro: resultado.erro });
      return;
    }
    const corrigido =
      id === null ? null : await corrigir(banco, usuarioDe(res), id, resultado.lancamento);
    if (corrigido === null) {
      res.status(404).json(NAO_ENCONTRADO);
      return;
    }
    res.json(corrigido);
  });

  app.delete("/api/lancamentos/:id", async (req, res) => {
    const id = lerId(req.params.id);
    if (id === null || !(await excluir(banco, usuarioDe(res), id))) {
      res.status(404).json(NAO_ENCONTRADO);
      return;
    }
    res.status(204).end();
  });

  app.use(tratarErro);
  return app;
}

/** Calcula o "hoje" de quem está usando. Devolve null se o fuso não existir. */
function lerHoje(agora: Date, fuso: unknown): string | null {
  if (typeof fuso !== "string") return null;
  try {
    return dataDeHoje(agora, fuso);
  } catch {
    return null;
  }
}

/** Id de quem fez a requisição, colocado em res.locals pela checagem de sessão. */
function usuarioDe(res: Response): string {
  return res.locals.usuarioId;
}

// O Express reconhece um tratador de erros pelos quatro parâmetros.
const tratarErro: ErrorRequestHandler = (erro, _req, res, _next) => {
  if (erro.status >= 400 && erro.status < 500) {
    res.status(erro.status).json({ erro: "Requisição inválida." });
    return;
  }
  console.error(erro);
  res.status(500).json({ erro: "Erro interno do servidor." });
};
