import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import type { Banco } from "./banco.ts";

type Opcoes = {
  banco: Banco;
  /** Endereço que a pessoa vê no navegador. O Google devolve o login para ele. */
  url: string;
  /** Assina os cookies, para ninguém conseguir forjar uma sessão. */
  segredo: string;
  google: { id: string; segredo: string };
  convidados: ReadonlySet<string>;
  /** Só para testes, que não conseguem passar pela tela do Google. */
  permitirSenha?: boolean;
};

export type Login = ReturnType<typeof criarLogin>;

export function criarLogin(opcoes: Opcoes) {
  const { banco, url, segredo, google, convidados, permitirSenha = false } = opcoes;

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
          before: async (usuario) => {
            if (!foiConvidado(convidados, usuario.email)) {
              throw new APIError("FORBIDDEN", { code: "SEM_CONVITE", message: "SEM_CONVITE" });
            }
          },
        },
      },
    },
    // O app não usa os tokens do Google, então eles ficam cifrados no banco.
    account: { encryptOAuthTokens: true },
    // Conta as tentativas por IP. No Render, a Cloudflare preenche este
    // cabeçalho e descarta o que o visitante mandar nele.
    rateLimit: { enabled: url.startsWith("https:") },
    advanced: { ipAddress: { ipAddressHeaders: ["cf-connecting-ip"] } },
    emailAndPassword: { enabled: permitirSenha },
  });
}

export function foiConvidado(convidados: ReadonlySet<string>, email: string): boolean {
  return convidados.has(email.toLowerCase());
}
