import { fromNodeHeaders, toNodeHandler } from "better-auth/node";
import express, { type ErrorRequestHandler, type Express, type Response } from "express";
import type { Banco } from "./banco.ts";
import { corrigir, excluir, listarDoMes, salvar, totaisDoMes } from "./lancamentos.ts";
import { lerLinha } from "./lerLinha.ts";
import type { Login } from "./login.ts";
import { validarLancamento } from "./validarLancamento.ts";

const NAO_ENCONTRADO = { erro: "Lançamento não encontrado." };

/** Monta as rotas. O que elas usam vem de fora para facilitar os testes. */
export function criarApp(banco: Banco, login: Login, hoje: () => string): Express {
  const app = express();

  // Impede que um site aberto no navegador alcance a API usando outro domínio.
  app.use((req, res, next) => {
    if (req.hostname === "127.0.0.1" || req.hostname === "localhost") next();
    else res.status(403).json({ erro: "Acesso permitido apenas neste computador." });
  });

  // Rotas de entrar, sair e consultar a sessão, prontas do Better Auth. Ficam
  // antes do express.json() porque ele mesmo lê o corpo da requisição.
  app.all("/api/auth/*splat", toNodeHandler(login));

  // Daqui para baixo, só passa quem tem uma sessão válida no cookie.
  app.use("/api/lancamentos", async (req, res, next) => {
    const sessao = await login.api.getSession({ headers: fromNodeHeaders(req.headers) });
    if (sessao === null) {
      res.status(401).json({ erro: "Entre na sua conta para continuar." });
      return;
    }
    res.locals.usuarioId = sessao.user.id;
    next();
  });

  // Converte o corpo JSON da requisição em objeto, disponível em req.body.
  app.use(express.json());

  app.post("/api/lancamentos", async (req, res) => {
    const linha: unknown = req.body?.linha;
    if (typeof linha !== "string") {
      res.status(400).json({ erro: "Envie a linha de texto do lançamento." });
      return;
    }
    const resultado = lerLinha(linha, hoje());
    if (!resultado.ok) {
      res.status(400).json({ erro: resultado.erro });
      return;
    }
    res.status(201).json(await salvar(banco, usuarioDe(res), resultado.lancamento));
  });

  app.get("/api/lancamentos", async (req, res) => {
    const mes = req.query.mes ?? hoje().slice(0, 7);
    if (typeof mes !== "string" || !/^(?!0000)\d{4}-(0[1-9]|1[0-2])$/.test(mes)) {
      res.status(400).json({ erro: "O mês precisa estar no formato AAAA-MM." });
      return;
    }
    const [totais, lancamentos] = await Promise.all([
      totaisDoMes(banco, usuarioDe(res), mes),
      listarDoMes(banco, usuarioDe(res), mes),
    ]);
    res.json({ mes, totais, lancamentos });
  });

  app.put("/api/lancamentos/:id", async (req, res) => {
    const id = lerId(req.params.id);
    const resultado = validarLancamento(req.body);
    if (!resultado.ok) {
      res.status(400).json({ erro: resultado.erro });
      return;
    }
    if (id === null || !(await corrigir(banco, usuarioDe(res), id, resultado.lancamento))) {
      res.status(404).json(NAO_ENCONTRADO);
      return;
    }
    res.json({ id, ...resultado.lancamento });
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

/** Id de quem fez a requisição, colocado em res.locals pela checagem de sessão. */
function usuarioDe(res: Response): string {
  return res.locals.usuarioId;
}

/** Devolve null para um id que a coluna INTEGER do banco não aceita. */
function lerId(texto: string): number | null {
  const id = Number(texto);
  return Number.isInteger(id) && id > 0 && id <= 2_147_483_647 ? id : null;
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
