import { join, resolve } from "node:path";

const RAIZ = join(import.meta.dirname, "..");

export type Config = {
  porta: number;
  /** Endereço que se abre no navegador. */
  url: string;
  /** Endereço do servidor PostgreSQL. Sem ele, o banco fica na pasta local. */
  urlBanco: string | undefined;
  pastaBanco: string;
  tela: string;
  segredo: string;
  google: { id: string; segredo: string };
};

/** Sem variáveis de ambiente, vale o uso diário. O dev.env muda para testes. */
export function lerConfig(env: NodeJS.ProcessEnv): Config {
  const { BETTER_AUTH_SECRET, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET } = env;
  if (!BETTER_AUTH_SECRET || !GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET) {
    throw new Error(
      "Configure BETTER_AUTH_SECRET, GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET no arquivo .env. Veja o .env.exemplo.",
    );
  }
  const porta = Number(env.PORTA ?? 3210);

  return {
    porta,
    url: env.URL_APP ?? `http://127.0.0.1:${porta}`,
    // Vazio conta como ausente: é assim que o dev.env volta ao banco local.
    urlBanco: env.DATABASE_URL || undefined,
    pastaBanco: resolve(RAIZ, env.BANCO ?? "dados/diario"),
    tela: join(RAIZ, "dist"),
    segredo: BETTER_AUTH_SECRET,
    google: { id: GOOGLE_CLIENT_ID, segredo: GOOGLE_CLIENT_SECRET },
  };
}
