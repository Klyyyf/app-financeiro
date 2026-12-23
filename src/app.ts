import type { DatabaseSync } from "node:sqlite";
import express, { type ErrorRequestHandler, type Express } from "express";
import { corrigir, listarDoMes, salvar, totaisDoMes, excluir } from "./lancamentos.ts";
import { lerLinha } from "./lerLinha.ts";
import { validarLancamento } from "./validarLancamento.ts";

const NAO_ENCONTRADO = { erro: "Lançamento não encontrado." };

/** Monta as rotas. O banco e a data vêm de fora para facilitar os testes. */
export function criarApp(banco: DatabaseSync, hoje: () => string): Express {
  const app = express();

  // Impede que um site aberto no navegador alcance a API usando outro domínio.
  app.use((req, res, next) => {
    if (req.hostname === "127.0.0.1" || req.hostname === "localhost") next();
    else res.status(403).json({ erro: "Acesso permitido apenas neste computador." });
  });

  // Converte o corpo JSON da requisição em objeto, disponível em req.body.
  app.use(express.json());

  app.post("/api/lancamentos", (req, res) => {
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
    res.status(201).json(salvar(banco, resultado.lancamento));
  });

  app.get("/api/lancamentos", (req, res) => {
    const mes = req.query.mes ?? hoje().slice(0, 7);
    if (typeof mes !== "string" || !/^\d{4}-(0[1-9]|1[0-2])$/.test(mes)) {
      res.status(400).json({ erro: "O mês precisa estar no formato AAAA-MM." });
      return;
    }
    res.json({
      mes,
      totais: totaisDoMes(banco, mes),
      lancamentos: listarDoMes(banco, mes),
    });
  });

  app.put("/api/lancamentos/:id", (req, res) => {
    const id = Number(req.params.id);
    const resultado = validarLancamento(req.body);
    if (!resultado.ok) {
      res.status(400).json({ erro: resultado.erro });
      return;
    }
    if (!corrigir(banco, id, resultado.lancamento)) {
      res.status(404).json(NAO_ENCONTRADO);
      return;
    }
    res.json({ id, ...resultado.lancamento });
  });

  app.delete("/api/lancamentos/:id", (req, res) => {
    const id = Number(req.params.id);
    if (!excluir(banco, id)) {
      res.status(404).json(NAO_ENCONTRADO);
      return;
    }
    res.status(204).end();
  });

  app.use(tratarErro);
  return app;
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
