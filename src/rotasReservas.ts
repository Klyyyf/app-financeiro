import { Router } from "express";
import type { Banco } from "./banco.ts";
import { lerId } from "./lerId.ts";
import {
  editarObjetivo,
  excluirObjetivo,
  listarObjetivos,
  validarObjetivo,
} from "./reservas.ts";

const NAO_ENCONTRADO = { erro: "Objetivo não encontrado." };

/** Objetivos de quem está usando. São criados pela linha, como "200 reserva viagem". */
export function rotasReservas(banco: Banco): Router {
  const rotas = Router();

  rotas.get("/", async (_req, res) => {
    res.json(await listarObjetivos(banco, res.locals.usuarioId));
  });

  rotas.put("/:id", async (req, res) => {
    const { usuarioId } = res.locals;
    const id = lerId(req.params.id);
    const objetivos = await listarObjetivos(banco, usuarioId);
    const atual = objetivos.find((o) => o.id === id);
    if (!atual) {
      res.status(404).json(NAO_ENCONTRADO);
      return;
    }
    const resultado = validarObjetivo(
      req.body,
      atual,
      objetivos.filter((o) => o !== atual),
    );
    if (!resultado.ok) {
      res.status(400).json({ erro: resultado.erro });
      return;
    }
    await editarObjetivo(banco, usuarioId, atual.id, resultado.dados);
    res.json({ id });
  });

  rotas.delete("/:id", async (req, res) => {
    const { usuarioId } = res.locals;
    const id = lerId(req.params.id);
    const objetivo = (await listarObjetivos(banco, usuarioId)).find((o) => o.id === id);
    if (!objetivo) {
      res.status(404).json(NAO_ENCONTRADO);
      return;
    }
    // Excluir com dinheiro guardado faria esse valor sumir das contas.
    if (objetivo.saldoCentavos !== 0) {
      res.status(400).json({ erro: `Retire antes o que está guardado em ${objetivo.nome}.` });
      return;
    }
    await excluirObjetivo(banco, usuarioId, objetivo.id);
    res.status(204).end();
  });

  return rotas;
}
