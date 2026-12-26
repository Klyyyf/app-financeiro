import type { Banco } from "./banco.ts";

// Quem não foi convidado não tem conta nem sessão. Quando o Google confirma o
// e-mail, ele vai cifrado num cookie, e só é gravado se a pessoa pedir acesso.

export const COOKIE_ACESSO = "pedido_de_acesso";
const VALIDADE = 30 * 60;
const DONO_DA_CIFRA = "pedido-de-acesso";

/** Pedidos sem resposta que cabem na fila, para ninguém conseguir enchê-la. */
const LIMITE = 50;

export type Pessoa = { email: string; nome: string };
export type Pedido = Pessoa & { id: number; data: string };

export function criarCookie(banco: Banco, { email, nome }: Pessoa, https: boolean) {
  const conteudo = { email: email.toLowerCase(), nome, expira: Date.now() + VALIDADE * 1000 };
  return {
    valor: banco.cifra.cifrar(JSON.stringify(conteudo), DONO_DA_CIFRA),
    opcoes: {
      httpOnly: true,
      secure: https,
      sameSite: "strict" as const,
      maxAge: VALIDADE,
      path: "/api/acesso",
    },
  };
}

/** Lê o cookie do cabeçalho. Devolve null se faltar, estiver vencido ou adulterado. */
export function lerCookie(banco: Banco, cabecalho: string | undefined): Pessoa | null {
  const valor = cabecalho
    ?.split("; ")
    .find((c) => c.startsWith(`${COOKIE_ACESSO}=`))
    ?.slice(COOKIE_ACESSO.length + 1);
  if (!valor) return null;
  try {
    const texto = banco.cifra.decifrar(decodeURIComponent(valor), DONO_DA_CIFRA);
    const { email, nome, expira } = JSON.parse(texto);
    return Date.now() < expira ? { email, nome } : null;
  } catch {
    return null;
  }
}

/** Um pedido recusado também conta: a pessoa não fica pedindo de novo. */
export async function jaPediu(banco: Banco, email: string): Promise<boolean> {
  const achados = await banco.consultar("SELECT 1 FROM pedidos_acesso WHERE email = $1", [
    email.toLowerCase(),
  ]);
  return achados.length === 1;
}

/** Devolve false quando a fila está cheia. Repetir o pedido não faz diferença. */
export async function pedirAcesso(banco: Banco, { email, nome }: Pessoa): Promise<boolean> {
  await banco.consultar(
    `INSERT INTO pedidos_acesso (email, nome)
     SELECT $1, $2
     WHERE (SELECT count(*) FROM pedidos_acesso WHERE NOT recusado) < ${LIMITE}
     ON CONFLICT (email) DO NOTHING`,
    [email.toLowerCase(), nome.slice(0, 100)],
  );
  return jaPediu(banco, email);
}

/** Lista os pedidos sem resposta, do mais recente ao mais antigo. */
export function listarPedidos(banco: Banco): Promise<Pedido[]> {
  return banco.consultar(
    `SELECT id, email, nome, to_char(criado_em, 'YYYY-MM-DD') AS data
     FROM pedidos_acesso p
     WHERE NOT recusado AND NOT EXISTS (SELECT 1 FROM convidados c WHERE c.email = p.email)
     ORDER BY id DESC`,
  );
}

/** Troca o pedido por um convite, num comando só. Devolve false se ele não existir. */
export async function aceitarPedido(banco: Banco, id: number): Promise<boolean> {
  const aceitos = await banco.consultar(
    `WITH aceito AS (DELETE FROM pedidos_acesso WHERE id = $1 RETURNING email),
       convite AS (INSERT INTO convidados (email) SELECT email FROM aceito ON CONFLICT DO NOTHING)
     SELECT email FROM aceito`,
    [id],
  );
  return aceitos.length === 1;
}

/** Devolve false quando o pedido não existe. */
export async function recusarPedido(banco: Banco, id: number): Promise<boolean> {
  const recusados = await banco.consultar(
    "UPDATE pedidos_acesso SET recusado = true WHERE id = $1 RETURNING id",
    [id],
  );
  return recusados.length === 1;
}
