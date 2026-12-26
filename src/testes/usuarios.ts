import type { Banco } from "../banco.ts";
import { criarCifra } from "../cifra.ts";

/** Chave fixa, só para testes. */
export const CIFRA = criarCifra(Buffer.alloc(32, 1).toString("base64"));

/** Cria um usuário direto no banco, para testes que não passam pelo login. */
export async function criarUsuario(banco: Banco, id: string): Promise<void> {
  await banco.consultar(
    `INSERT INTO "user" (id, name, email, "emailVerified") VALUES ($1, $1, $1 || '@exemplo.com', true)`,
    [id],
  );
}
