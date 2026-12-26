import type { Banco } from "./banco.ts";

export type Convidado = {
  id: number;
  email: string;
  /** Se a pessoa já criou a conta. */
  entrou: boolean;
};

/** O dono sempre entra, mesmo com a lista vazia ou o banco recém-criado. */
export async function podeEntrar(banco: Banco, dono: string, email: string): Promise<boolean> {
  const limpo = email.toLowerCase();
  if (limpo === dono) return true;
  const achados = await banco.consultar("SELECT 1 FROM convidados WHERE email = $1", [limpo]);
  return achados.length === 1;
}

export function listarConvidados(banco: Banco): Promise<Convidado[]> {
  return banco.consultar(
    `SELECT c.id, c.email, u.id IS NOT NULL AS entrou
     FROM convidados c
     LEFT JOIN "user" u ON lower(u.email) = c.email
     ORDER BY c.email`,
  );
}

/** Devolve false quando o e-mail já está na lista. O convite responde ao pedido, se houver. */
export async function adicionarConvidado(banco: Banco, email: string): Promise<boolean> {
  const novos = await banco.consultar(
    `WITH respondido AS (DELETE FROM pedidos_acesso WHERE email = $1)
     INSERT INTO convidados (email) VALUES ($1) ON CONFLICT (email) DO NOTHING RETURNING id`,
    [email],
  );
  return novos.length === 1;
}

export async function editarConvidado(
  banco: Banco,
  id: number,
  email: string,
): Promise<"ok" | "repetido" | "inexistente"> {
  try {
    const alterados = await banco.consultar(
      "UPDATE convidados SET email = $1 WHERE id = $2 RETURNING id",
      [email, id],
    );
    return alterados.length === 1 ? "ok" : "inexistente";
  } catch (erro) {
    // 23505 é o código do PostgreSQL para valor repetido em coluna UNIQUE.
    if ((erro as { code?: string }).code === "23505") return "repetido";
    throw erro;
  }
}

/** Devolve false quando o convite não existe. */
export async function removerConvidado(banco: Banco, id: number): Promise<boolean> {
  const removidos = await banco.consultar("DELETE FROM convidados WHERE id = $1 RETURNING id", [id]);
  return removidos.length === 1;
}

/** Devolve o e-mail em minúsculas, ou null se não parecer um e-mail. */
export function lerEmail(valor: unknown): string | null {
  if (typeof valor !== "string") return null;
  const email = valor.trim().toLowerCase();
  return email.length <= 254 && /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(email) ? email : null;
}
