import { join, resolve } from "node:path";

const RAIZ = join(import.meta.dirname, "..");

export type Config = {
  porta: number;
  /** 127.0.0.1 aceita só este computador; 0.0.0.0 aceita a internet. */
  endereco: string;
  /** Endereço que se abre no navegador. */
  url: string;
  /** Endereço do servidor PostgreSQL. Sem ele, o banco fica na pasta local. */
  urlBanco: string | undefined;
  pastaBanco: string;
  tela: string;
  segredo: string;
  /** Cifra os lançamentos no banco. Se for perdida, eles não abrem mais. */
  chaveDados: string;
  google: { id: string; segredo: string };
  /** E-mails que podem entrar. Vazio, ninguém entra. */
  convidados: ReadonlySet<string>;
};

/** Sem variáveis de ambiente, vale o uso diário. O dev.env muda para testes. */
export function lerConfig(env: NodeJS.ProcessEnv): Config {
  const { BETTER_AUTH_SECRET, CHAVE_DADOS, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET } = env;
  if (!BETTER_AUTH_SECRET || !CHAVE_DADOS || !GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET) {
    throw new Error(
      "Configure BETTER_AUTH_SECRET, CHAVE_DADOS, GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET no arquivo .env. Veja o .env.exemplo.",
    );
  }
  // PORT e RENDER_EXTERNAL_URL são preenchidos pelo próprio Render.
  const porta = Number(env.PORT ?? env.PORTA ?? 3210);

  return {
    porta,
    endereco: env.ENDERECO ?? "127.0.0.1",
    url: env.URL_APP ?? env.RENDER_EXTERNAL_URL ?? `http://127.0.0.1:${porta}`,
    // Vazio conta como ausente: é assim que o dev.env volta ao banco local.
    urlBanco: env.DATABASE_URL || undefined,
    pastaBanco: resolve(RAIZ, env.BANCO ?? "dados/diario"),
    tela: join(RAIZ, "dist"),
    segredo: BETTER_AUTH_SECRET,
    chaveDados: CHAVE_DADOS,
    google: { id: GOOGLE_CLIENT_ID, segredo: GOOGLE_CLIENT_SECRET },
    convidados: new Set(
      (env.EMAILS_PERMITIDOS ?? "")
        .split(",")
        .map((email) => email.trim().toLowerCase())
        .filter(Boolean),
    ),
  };
}
