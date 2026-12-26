import type { Banco } from "./banco.ts";
import {
  type Categoria,
  chaveDe,
  type Escolha,
  ESSENCIAIS_PADRAO,
  type Essenciais,
} from "./categorias.ts";

/** O que cada pessoa ensinou ao app. Vai cifrado, como os lançamentos. */
type Regra = Escolha | { categoria: Categoria; essencial: boolean | null };

export type Regras = { escolhas: Escolha[]; essenciais: Essenciais };

export async function listarRegras(banco: Banco, usuarioId: string): Promise<Regras> {
  const escolhas: Escolha[] = [];
  const essenciais = { ...ESSENCIAIS_PADRAO };
  for (const { regra } of await abrirRegras(banco, usuarioId)) {
    if ("texto" in regra) escolhas.push(regra);
    else essenciais[regra.categoria] = regra.essencial;
  }
  return { escolhas, essenciais };
}

/** Guarda uma regra no lugar da anterior sobre o mesmo texto ou categoria. */
export async function guardarRegra(banco: Banco, usuarioId: string, nova: Regra): Promise<void> {
  const antigas = (await abrirRegras(banco, usuarioId))
    .filter(({ regra }) => assunto(regra) === assunto(nova))
    .map(({ id }) => id);
  // Num comando só, para nunca apagar a antiga sem gravar a nova.
  await banco.consultar(
    `WITH apagadas AS (DELETE FROM regras WHERE usuario_id = $1 AND id = ANY($3::integer[]))
     INSERT INTO regras (usuario_id, conteudo) VALUES ($1, $2)`,
    [usuarioId, banco.cifra.cifrar(JSON.stringify(nova), usuarioId), antigas],
  );
}

function assunto(regra: Regra): string {
  return "texto" in regra ? `texto:${chaveDe(regra.texto)}` : `categoria:${regra.categoria}`;
}

async function abrirRegras(banco: Banco, usuarioId: string) {
  const linhas = await banco.consultar<{ id: number; conteudo: string }>(
    "SELECT id, conteudo FROM regras WHERE usuario_id = $1 ORDER BY id",
    [usuarioId],
  );
  return linhas.map(({ id, conteudo }) => ({
    id,
    regra: JSON.parse(banco.cifra.decifrar(conteudo, usuarioId)) as Regra,
  }));
}
