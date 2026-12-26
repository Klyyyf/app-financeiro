import { Router } from "express";
import type { Banco } from "./banco.ts";
import {
  criarCartao,
  editarCartao,
  excluirCartao,
  listarCartoes,
  tornarPrincipal,
  validarCartao,
} from "./cartoes.ts";
import { lerId } from "./lerId.ts";

const NAO_ENCONTRADO = { erro: "Cartão não encontrado." };

/** Cartões de quem está usando, identificado em res.locals pela sessão. */
export function rotasCartoes(banco: Banco): Router {
  const rotas = Router();

  rotas.get("/", async (_req, res) => {
    res.json(await listarCartoes(banco, res.locals.usuarioId));
  });

  rotas.post("/", async (req, res) => {
    const { usuarioId } = res.locals;
    const resultado = validarCartao(req.body, await listarCartoes(banco, usuarioId));
    if (!resultado.ok) {
      res.status(400).json({ erro: resultado.erro });
      return;
    }
    const id = await criarCartao(banco, usuarioId, resultado.dados);
    if (req.body.principal === true) await tornarPrincipal(banco, usuarioId, id);
    res.status(201).json({ id });
  });

  rotas.put("/:id", async (req, res) => {
    const { usuarioId } = res.locals;
    const id = lerId(req.params.id);
    const cartoes = await listarCartoes(banco, usuarioId);
    if (id === null || !cartoes.some((c) => c.id === id)) {
      res.status(404).json(NAO_ENCONTRADO);
      return;
    }
    const resultado = validarCartao(
      req.body,
      cartoes.filter((c) => c.id !== id),
    );
    if (!resultado.ok) {
      res.status(400).json({ erro: resultado.erro });
      return;
    }
    await editarCartao(banco, usuarioId, id, resultado.dados);
    if (req.body.principal === true) await tornarPrincipal(banco, usuarioId, id);
    res.json({ id });
  });

  rotas.delete("/:id", async (req, res) => {
    const id = lerId(req.params.id);
    if (id === null || !(await excluirCartao(banco, res.locals.usuarioId, id))) {
      res.status(404).json(NAO_ENCONTRADO);
      return;
    }
    res.status(204).end();
  });

  return rotas;
}
