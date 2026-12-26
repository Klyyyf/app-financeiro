import { inferAdditionalFields } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";
import type { Login } from "../src/login.ts";

/** Conversa com as rotas /api/auth do nosso servidor. */
export const login = createAuthClient({
  // Só tipos: faz o TypeScript conhecer os campos que criamos no usuário.
  plugins: [inferAdditionalFields<Login>()],
});
