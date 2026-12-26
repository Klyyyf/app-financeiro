import { randomUUID } from "node:crypto";
import type { Banco } from "./banco.ts";
import { type Categoria, chaveDe, classificar, lerCategoria } from "./categorias.ts";
import type { Lancamento } from "./lerLinha.ts";
import { somarMeses } from "./mes.ts";
import { parcelar } from "./parcelar.ts";

export type LancamentoSalvo = Lancamento & { id: number };

export type Totais = {
  ganhosCentavos: number;
  gastosCentavos: number;
  /** O que foi guardado menos o que foi retirado. Fica negativo se saiu mais. */
  reservadoCentavos: number;
  /** O que sobrou para usar: o dinheiro guardado já está descontado. */
  saldoCentavos: number;
};

/** A parte que vai cifrada. Tipo e data ficam legíveis, para o banco filtrar. */
type Conteudo = Omit<Lancamento, "tipo" | "data">;

/** Campos que faltam nos lançamentos gravados antes de eles existirem. */
const CAMPOS_NOVOS = {
  cartaoId: null,
  fatura: null,
  parcela: null,
  categoria: null,
  objetivoId: null,
  recebido: false,
};

type Linha = Pick<LancamentoSalvo, "id" | "tipo" | "data"> & { conteudo: string };

// Toda função recebe o dono e filtra por ele no próprio SQL. Assim, usar o id
// de um lançamento de outra pessoa dá o mesmo resultado de um que não existe.

/** Grava uma compra, com uma linha por parcela, e devolve a primeira. */
export async function salvar(
  banco: Banco,
  usuarioId: string,
  lancamento: Lancamento,
  totalDeParcelas = 1,
): Promise<LancamentoSalvo> {
  const parcelas = parcelar(lancamento, totalDeParcelas);
  const compra = parcelas.length > 1 ? randomUUID() : null;
  // Os "$1" mantêm os valores separados do SQL, o que evita SQL injection. As
  // parcelas vão num comando só, para nunca gravar uma compra pela metade.
  const linhas = parcelas.map((_, n) => `($1, $2, $${n * 3 + 3}, $${n * 3 + 4}, $${n * 3 + 5})`);
  const [primeira] = await banco.consultar<{ id: number }>(
    `INSERT INTO lancamentos (usuario_id, compra, tipo, data, conteudo)
     VALUES ${linhas.join(", ")}
     RETURNING id`,
    [
      usuarioId,
      compra,
      ...parcelas.flatMap((p) => [p.tipo, p.data, cifrarConteudo(banco, usuarioId, p)]),
    ],
  );
  return { id: primeira!.id, ...parcelas[0]! };
}

/** Lista os lançamentos de um mês (AAAA-MM), do mais recente ao mais antigo. */
export function listarDoMes(banco: Banco, usuarioId: string, mes: string) {
  return listarPeriodo(banco, usuarioId, `${mes}-01`, "1 month");
}

/** Lista os lançamentos de um ano (AAAA), do mais recente ao mais antigo. */
export function listarDoAno(banco: Banco, usuarioId: string, ano: string) {
  return listarPeriodo(banco, usuarioId, `${ano}-01-01`, "1 year");
}

/** Lista o que está numa fatura (AAAA-MM) de um cartão. */
export async function listarDaFatura(
  banco: Banco,
  usuarioId: string,
  cartaoId: number,
  fatura: string,
): Promise<LancamentoSalvo[]> {
  // O cartão e a fatura são cifrados. O banco filtra só o período possível, que
  // vem de faturaPossivel(), e o resto é filtrado aqui.
  const inicio = `${somarMeses(fatura, -2)}-01`;
  const candidatos = await listarPeriodo(banco, usuarioId, inicio, "4 months");
  return candidatos.filter((l) => l.cartaoId === cartaoId && l.fatura === fatura);
}

async function listarPeriodo(
  banco: Banco,
  usuarioId: string,
  inicio: string,
  duracao: string,
): Promise<LancamentoSalvo[]> {
  // to_char devolve a data como texto. Sem ele, o driver criaria um Date no
  // fuso do servidor, e o dia poderia mudar.
  const linhas = await banco.consultar<Linha>(
    `SELECT id, tipo, to_char(data, 'YYYY-MM-DD') AS data, conteudo
     FROM lancamentos
     WHERE usuario_id = $1
       AND lancamentos.data >= $2::date
       AND lancamentos.data < $2::date + $3::interval
     ORDER BY lancamentos.data DESC, id DESC`,
    [usuarioId, inicio, duracao],
  );
  return linhas.map((linha) => abrir(banco, usuarioId, linha));
}

/** Lista as reservas e retiradas de todos os meses. */
export async function listarReservas(banco: Banco, usuarioId: string): Promise<LancamentoSalvo[]> {
  const linhas = await banco.consultar<Linha>(
    `SELECT id, tipo, to_char(data, 'YYYY-MM-DD') AS data, conteudo
     FROM lancamentos
     WHERE usuario_id = $1 AND tipo IN ('reserva', 'retirada')`,
    [usuarioId],
  );
  return linhas.map((linha) => abrir(banco, usuarioId, linha));
}

/** Devolve null quando o lançamento não existe. */
export async function buscar(
  banco: Banco,
  usuarioId: string,
  id: number,
): Promise<LancamentoSalvo | null> {
  const [linha] = await banco.consultar<Linha>(
    `SELECT id, tipo, to_char(data, 'YYYY-MM-DD') AS data, conteudo
     FROM lancamentos
     WHERE id = $1 AND usuario_id = $2`,
    [id, usuarioId],
  );
  return linha ? abrir(banco, usuarioId, linha) : null;
}

function abrir(banco: Banco, usuarioId: string, { conteudo, ...linha }: Linha): LancamentoSalvo {
  const aberto = lerConteudo(banco, usuarioId, conteudo);
  // Gastos anteriores às categorias recebem a do dicionário.
  const categoria =
    linha.tipo === "gasto" ? (lerCategoria(aberto.categoria) ?? classificar(aberto.descricao)) : null;
  return { ...linha, ...aberto, categoria };
}

/**
 * Muda a categoria de um gasto e das outras parcelas dele. Com `todos`, muda
 * também os outros gastos com o mesmo nome. Devolve quantas compras com esse
 * nome continuam em outra categoria, ou null quando o gasto não existe.
 */
export async function mudarCategoria(
  banco: Banco,
  usuarioId: string,
  id: number,
  categoria: Categoria,
  todos = false,
): Promise<{ descricao: string; outros: number } | null> {
  // A descrição é cifrada, então a busca pelo nome é feita aqui.
  const linhas = await banco.consultar<Linha & { compra: string | null }>(
    `SELECT id, tipo, to_char(data, 'YYYY-MM-DD') AS data, conteudo, compra
     FROM lancamentos
     WHERE usuario_id = $1 AND tipo = 'gasto'`,
    [usuarioId],
  );
  const gastos = linhas.map(({ compra, ...linha }) => ({
    compra: compra ?? String(linha.id),
    gasto: abrir(banco, usuarioId, linha),
  }));
  const alvo = gastos.find((g) => g.gasto.id === id);
  if (!alvo) return null;

  const { descricao } = alvo.gasto;
  const mesmoNome = gastos.filter(
    (g) =>
      g.compra !== alvo.compra &&
      g.gasto.categoria !== categoria &&
      chaveDe(g.gasto.descricao) === chaveDe(descricao),
  );
  const mudam = [
    ...gastos.filter((g) => g.compra === alvo.compra),
    ...(todos ? mesmoNome : []),
  ].map((g) => g.gasto);

  // O unnest transforma as duas listas numa tabela, para mudar tudo num
  // comando só.
  await banco.consultar(
    `UPDATE lancamentos SET conteudo = novos.conteudo
     FROM unnest($2::integer[], $3::text[]) AS novos (id, conteudo)
     WHERE lancamentos.id = novos.id AND usuario_id = $1`,
    [
      usuarioId,
      mudam.map((g) => g.id),
      mudam.map((g) => cifrarConteudo(banco, usuarioId, { ...g, categoria })),
    ],
  );
  // Uma compra parcelada conta uma vez só.
  return { descricao, outros: todos ? 0 : new Set(mesmoNome.map((g) => g.compra)).size };
}

/** Corrige um lançamento, ou só uma parcela. Devolve null quando ele não existe. */
export async function corrigir(
  banco: Banco,
  usuarioId: string,
  id: number,
  mudancas: Lancamento,
): Promise<LancamentoSalvo | null> {
  const [atual] = await banco.consultar<{ conteudo: string }>(
    "SELECT conteudo FROM lancamentos WHERE id = $1 AND usuario_id = $2",
    [id, usuarioId],
  );
  if (!atual) return null;

  // O número da parcela não é editável.
  const { parcela } = lerConteudo(banco, usuarioId, atual.conteudo);
  const lancamento = { ...mudancas, parcela };
  const alterados = await banco.consultar(
    `UPDATE lancamentos
     SET tipo = $1, data = $2, conteudo = $3
     WHERE id = $4 AND usuario_id = $5
     RETURNING id`,
    [lancamento.tipo, lancamento.data, cifrarConteudo(banco, usuarioId, lancamento), id, usuarioId],
  );
  return alterados.length === 1 ? { id, ...lancamento } : null;
}

/** Exclui a compra inteira, com todas as parcelas. Devolve false se não existir. */
export async function excluir(banco: Banco, usuarioId: string, id: number): Promise<boolean> {
  // Sem parcelas, "compra" é nula, e a comparação com nulo nunca é verdadeira.
  const excluidos = await banco.consultar(
    `DELETE FROM lancamentos
     WHERE usuario_id = $2
       AND (id = $1 OR compra = (SELECT compra FROM lancamentos WHERE id = $1 AND usuario_id = $2))
     RETURNING id`,
    [id, usuarioId],
  );
  return excluidos.length > 0;
}

/** Soma aqui, e não no SQL, porque o banco não consegue ler os valores. */
export function somar(lancamentos: Lancamento[]): Totais {
  const somas = { gasto: 0, ganho: 0, reserva: 0, retirada: 0 };
  for (const { tipo, valorCentavos, recebido } of lancamentos) {
    somas[tipo] += valorCentavos;
    // Entra e já é guardado: soma nos dois, e o saldo não muda.
    if (recebido) somas.ganho += valorCentavos;
  }
  const reservadoCentavos = somas.reserva - somas.retirada;
  return {
    ganhosCentavos: somas.ganho,
    gastosCentavos: somas.gasto,
    reservadoCentavos,
    saldoCentavos: somas.ganho - somas.gasto - reservadoCentavos,
  };
}

function cifrarConteudo(
  banco: Banco,
  usuarioId: string,
  lancamento: Lancamento | LancamentoSalvo,
): string {
  const { id: _id, tipo: _tipo, data: _data, ...conteudo } = { id: 0, ...lancamento };
  return banco.cifra.cifrar(JSON.stringify(conteudo), usuarioId);
}

function lerConteudo(banco: Banco, usuarioId: string, conteudo: string): Conteudo {
  return { ...CAMPOS_NOVOS, ...JSON.parse(banco.cifra.decifrar(conteudo, usuarioId)) };
}
