import { type RequestHandler, Router } from "express";
import { aceitarPedido, listarPedidos, type Pedido, recusarPedido } from "./acesso.ts";
import type { Banco } from "./banco.ts";
import { lerId } from "./lerId.ts";
import { NOVIDADES, type Novidade } from "./novidades.ts";

export type Notificacoes = {
  novidades: (Novidade & { nova: boolean })[];
  /** Sempre vazio para quem não é o dono. */
  pedidos: Pedido[];
};

const NAO_ENCONTRADO = { erro: "Esse pedido já foi respondido." };

/** O que aparece no sino. `soDono` barra quem não pode responder aos pedidos. */
export function rotasNotificacoes(banco: Banco, soDono: RequestHandler): Router {
  const rotas = Router();

  rotas.get("/", async (_req, res) => {
    const { usuarioId, ehDono } = res.locals;
    const [usuarios, pedidos] = await Promise.all([
      banco.consultar<{ vistas: number; desde: string }>(
        `SELECT "novidadesVistas" AS vistas, to_char("createdAt", 'YYYY-MM-DD') AS desde
         FROM "user" WHERE id = $1`,
        [usuarioId],
      ),
      ehDono ? listarPedidos(banco) : [],
    ]);
    const { vistas, desde } = usuarios[0]!;
    // Para quem acabou de chegar, o que é antigo não é novidade.
    const novidades = NOVIDADES.map((n) => ({ ...n, nova: n.id > vistas && n.data >= desde }));
    res.json({ novidades, pedidos } satisfies Notificacoes);
  });

  rotas.post("/vistas", async (_req, res) => {
    await banco.consultar(`UPDATE "user" SET "novidadesVistas" = $1 WHERE id = $2`, [
      NOVIDADES[0]?.id ?? 0,
      res.locals.usuarioId,
    ]);
    res.status(204).end();
  });

  rotas.post("/pedidos/:id/:resposta", soDono, async (req, res) => {
    const id = lerId(String(req.params.id));
    const acao = { aceitar: aceitarPedido, recusar: recusarPedido }[String(req.params.resposta)];
    if (id === null || !acao || !(await acao(banco, id))) {
      res.status(404).json(NAO_ENCONTRADO);
      return;
    }
    res.status(204).end();
  });

  return rotas;
}
