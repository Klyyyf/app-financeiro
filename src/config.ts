import { join, resolve } from "node:path";

const RAIZ = join(import.meta.dirname, "..");

export type Config = {
  porta: number;
  /** Endereço do servidor PostgreSQL. Sem ele, o banco fica na pasta local. */
  urlBanco: string | undefined;
  pastaBanco: string;
  tela: string;
};

/** Sem variáveis de ambiente, vale o uso diário. O dev.env muda para testes. */
export function lerConfig(env: NodeJS.ProcessEnv): Config {
  return {
    porta: Number(env.PORTA ?? 3210),
    urlBanco: env.DATABASE_URL,
    pastaBanco: resolve(RAIZ, env.BANCO ?? "dados/diario"),
    tela: join(RAIZ, "dist"),
  };
}
