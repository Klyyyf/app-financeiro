import { join, resolve } from "node:path";

const RAIZ = join(import.meta.dirname, "..");

export type Config = {
  porta: number;
  banco: string;
  tela: string;
};

/** Sem variáveis de ambiente, vale o uso diário. O dev.env muda para testes. */
export function lerConfig(env: NodeJS.ProcessEnv): Config {
  return {
    porta: Number(env.PORTA ?? 3210),
    banco: resolve(RAIZ, env.BANCO ?? "dados/financeiro.db"),
    tela: join(RAIZ, "dist"),
  };
}
