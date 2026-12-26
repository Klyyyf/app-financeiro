import type { RequestHandler } from "express";

/**
 * Só roda código e carrega arquivos do próprio app, e nunca dentro de outro
 * site, que poderia enganar a pessoa e capturar os cliques.
 */
export const CABECALHOS = {
  "Content-Security-Policy":
    "default-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "same-origin",
};

/** Recusa pedidos feitos a outro endereço e avisa o navegador do que bloquear. */
export function proteger(url: string): RequestHandler {
  const { hostname, protocol } = new URL(url);

  return (req, res, next) => {
    res.set(CABECALHOS);
    if (protocol === "https:") {
      res.set("Strict-Transport-Security", "max-age=31536000");
    }

    if (req.hostname === hostname) next();
    else res.status(403).json({ erro: `Abra o app em ${url}` });
  };
}
