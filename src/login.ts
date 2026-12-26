import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { COOKIE_ACESSO, criarCookie } from "./acesso.ts";
import type { Banco } from "./banco.ts";
import { podeEntrar } from "./convidados.ts";

type Opcoes = {
  banco: Banco;
  /** Endereço que a pessoa vê no navegador. O Google devolve o login para ele. */
  url: string;
  /** Assina os cookies, para ninguém conseguir forjar uma sessão. */
  segredo: string;
  google: { id: string; segredo: string };
  /** E-mail de quem administra o app e sempre pode entrar. */
  dono: string;
  /** Só para testes, que não conseguem passar pela tela do Google. */
  permitirSenha?: boolean;
};

export type Login = ReturnType<typeof criarLogin>;

export function criarLogin(opcoes: Opcoes) {
  const { banco, url, segredo, google, dono, permitirSenha = false } = opcoes;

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
      // Por segurança, exige ter entrado nas últimas 24 horas.
      deleteUser: { enabled: true },
    },
    databaseHooks: {
      user: {
        create: {
          // Quem não foi convidado nem chega a ser gravado no banco.
          before: async (usuario, contexto) => {
            if (!(await podeEntrar(banco, dono, usuario.email))) {
              // Permite pedir acesso sem digitar o e-mail, que o Google confirmou.
              if (usuario.emailVerified) {
                const pessoa = { email: usuario.email, nome: usuario.name };
                const { valor, opcoes } = criarCookie(banco, pessoa, url.startsWith("https:"));
                contexto?.setCookie(COOKIE_ACESSO, valor, opcoes);
              }
              throw new APIError("FORBIDDEN", { code: "SEM_CONVITE", message: "SEM_CONVITE" });
            }
          },
        },
      },
    },
    // O app não usa os tokens do Google, então eles ficam cifrados no banco.
    account: { encryptOAuthTokens: true },
    // Limita as tentativas por IP, que a Vercel informa em x-forwarded-for. A
    // contagem fica no banco porque o app pode rodar em várias cópias.
    rateLimit: { enabled: url.startsWith("https:"), storage: "database" },
    emailAndPassword: { enabled: permitirSenha },
  });
}
