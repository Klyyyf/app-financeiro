import type { IncomingMessage, ServerResponse } from "node:http";
import type { Express } from "express";
import { abrirServidor } from "./banco.ts";
import { criarCifra } from "./cifra.ts";
import { lerConfig } from "./config.ts";
import { prepararApp } from "./preparar.ts";

// A Vercel mantém este arquivo na memória entre um pedido e outro, então o
// preparo só acontece no primeiro.
let preparo: Promise<Express> | undefined;

/** Porta de entrada na Vercel, que chama esta função a cada pedido em /api. */
export default async function atender(req: IncomingMessage, res: ServerResponse): Promise<void> {
  try {
    preparo ??= preparar();
    (await preparo)(req, res);
  } catch (erro) {
    // Esquece o preparo que falhou, para o próximo pedido tentar de novo.
    preparo = undefined;
    console.error(erro);
    res.writeHead(500, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ erro: "Erro interno do servidor." }));
  }
}

async function preparar(): Promise<Express> {
  const config = lerConfig(process.env);
  if (!config.urlBanco) throw new Error("Configure DATABASE_URL no painel da Vercel.");

  // Entre dois pedidos a função fica congelada, e uma conexão guardada poderia
  // cair sem ninguém perceber. O banco ao lado torna barato abrir outra.
  const banco = await abrirServidor(config.urlBanco, criarCifra(config.chaveDados), {
    reaproveitar: false,
  });
  return prepararApp(banco, config);
}
