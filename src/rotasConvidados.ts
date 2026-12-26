import { Router } from "express";
import type { Banco } from "./banco.ts";
import {
  adicionarConvidado,
  editarConvidado,
  lerEmail,
  listarConvidados,
  removerConvidado,
} from "./convidados.ts";
import { lerId } from "./lerId.ts";

const EMAIL_INVALIDO = { erro: "Escreva um e-mail válido, como nome@gmail.com." };
const REPETIDO = { erro: "Esse e-mail já está na lista." };
const NAO_ENCONTRADO = { erro: "Convite não encontrado." };

/** Gerencia os convites. Quem usa estas rotas já foi conferido como dono. */
export function rotasConvidados(banco: Banco, dono: string): Router {
  const rotas = Router();

  rotas.get("/", async (_req, res) => {
    res.json(await listarConvidados(banco));
  });

  rotas.post("/", async (req, res) => {
    const email = lerEmail(req.body?.email);
    if (email === null) {
      res.status(400).json(EMAIL_INVALIDO);
    } else if (email === dono || !(await adicionarConvidado(banco, email))) {
      res.status(409).json(REPETIDO);
    } else {
      res.status(201).json({ email });
    }
  });

  rotas.put("/:id", async (req, res) => {
    const id = lerId(req.params.id);
    const email = lerEmail(req.body?.email);
    if (email === null) {
      res.status(400).json(EMAIL_INVALIDO);
      return;
    }
    const resultado =
      id === null ? "inexistente" : email === dono ? "repetido" : await editarConvidado(banco, id, email);
    if (resultado === "ok") res.json({ id, email });
    else if (resultado === "repetido") res.status(409).json(REPETIDO);
    else res.status(404).json(NAO_ENCONTRADO);
  });

  rotas.delete("/:id", async (req, res) => {
    const id = lerId(req.params.id);
    if (id === null || !(await removerConvidado(banco, id))) {
      res.status(404).json(NAO_ENCONTRADO);
      return;
    }
    res.status(204).end();
  });

  return rotas;
}
