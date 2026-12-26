import { join } from "node:path";

const RAIZ = join(import.meta.dirname, "..");

export type Config = {
  porta: number;
  /** Endereço que se abre no navegador. */
  url: string;
  /** Endereço do PostgreSQL. Só a Vercel usa; o servidor do PC ignora. */
  urlBanco: string | undefined;
  tela: string;
  segredo: string;
  /** Cifra os lançamentos no banco. Se for perdida, eles não abrem mais. */
  chaveDados: string;
  google: { id: string; segredo: string };
  /** E-mail de quem administra os convites, em minúsculas. */
  dono: string;
};

const OBRIGATORIAS = [
  "BETTER_AUTH_SECRET",
  "CHAVE_DADOS",
  "EMAIL_DONO",
  "GOOGLE_CLIENT_ID",
  "GOOGLE_CLIENT_SECRET",
];

export function lerConfig(env: NodeJS.ProcessEnv): Config {
  const { BETTER_AUTH_SECRET, CHAVE_DADOS, EMAIL_DONO, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET } = env;
  if (
    !BETTER_AUTH_SECRET ||
    !CHAVE_DADOS ||
    !EMAIL_DONO ||
    !GOOGLE_CLIENT_ID ||
    !GOOGLE_CLIENT_SECRET
  ) {
    const faltam = OBRIGATORIAS.filter((nome) => !env[nome]).join(", ");
    throw new Error(`Faltam variáveis de ambiente: ${faltam}. Veja o .env.exemplo.`);
  }
  const porta = Number(env.PORTA ?? 3210);
  // Preenchido pela própria Vercel, sem o https://.
  const naVercel = env.VERCEL_PROJECT_PRODUCTION_URL;
  const padrao = naVercel ? `https://${naVercel}` : `http://127.0.0.1:${porta}`;

  return {
    porta,
    url: env.URL_APP ?? padrao,
    urlBanco: env.DATABASE_URL || undefined,
    tela: join(RAIZ, "dist"),
    segredo: BETTER_AUTH_SECRET,
    chaveDados: CHAVE_DADOS,
    google: { id: GOOGLE_CLIENT_ID, segredo: GOOGLE_CLIENT_SECRET },
    dono: EMAIL_DONO.trim().toLowerCase(),
  };
}
