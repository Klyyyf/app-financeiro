import { betterAuth } from "better-auth";
import type { Banco } from "./banco.ts";

type Opcoes = {
  banco: Banco;
  /** Endereço que a pessoa vê no navegador. O Google devolve o login para ele. */
  url: string;
  /** Assina os cookies, para ninguém conseguir forjar uma sessão. */
  segredo: string;
  google: { id: string; segredo: string };
  /** Só para testes, que não conseguem passar pela tela do Google. */
  permitirSenha?: boolean;
};

export type Login = ReturnType<typeof criarLogin>;

export function criarLogin({ banco, url, segredo, google, permitirSenha = false }: Opcoes) {
  return betterAuth({
    database: banco.pool,
    baseURL: url,
    secret: segredo,
    socialProviders: {
      google: {
        clientId: google.id,
        clientSecret: google.segredo,
        // Deixa escolher a conta, em vez de entrar direto na última usada.
        prompt: "select_account",
      },
    },
    user: {
      additionalFields: {
        // Fica true depois que a pessoa escolhe o nome e vê o tutorial.
        apresentado: { type: "boolean", defaultValue: false },
      },
    },
    emailAndPassword: { enabled: permitirSenha },
  });
}
