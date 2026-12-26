import type { Banco } from "./banco.ts";
import type { Lancamento } from "./lerLinha.ts";

export type LancamentoSalvo = Lancamento & { id: number };

export type Totais = {
  ganhosCentavos: number;
  gastosCentavos: number;
  saldoCentavos: number;
};

/** A parte que vai cifrada. Tipo e data ficam legíveis, para o banco filtrar. */
type Conteudo = Pick<Lancamento, "valorCentavos" | "descricao" | "formaPagamento">;

type Linha = Pick<LancamentoSalvo, "id" | "tipo" | "data"> & { conteudo: string };

// Toda função recebe o dono e filtra por ele no próprio SQL. Assim, usar o id
// de um lançamento de outra pessoa dá o mesmo resultado de um que não existe.

export async function salvar(
  banco: Banco,
  usuarioId: string,
  lancamento: Lancamento,
): Promise<LancamentoSalvo> {
  // Os "$1" mantêm os valores separados do SQL, o que evita SQL injection.
  const [linha] = await banco.consultar<{ id: number }>(
    `INSERT INTO lancamentos (tipo, data, conteudo, usuario_id)
     VALUES ($1, $2, $3, $4)
     RETURNING id`,
    [lancamento.tipo, lancamento.data, cifrarConteudo(banco, usuarioId, lancamento), usuarioId],
  );
  return { id: linha!.id, ...lancamento };
}

/** Lista os lançamentos de um mês (AAAA-MM), do mais recente ao mais antigo. */
export function listarDoMes(banco: Banco, usuarioId: string, mes: string) {
  return listarPeriodo(banco, usuarioId, `${mes}-01`, "1 month");
}

/** Lista os lançamentos de um ano (AAAA), do mais recente ao mais antigo. */
export function listarDoAno(banco: Banco, usuarioId: string, ano: string) {
  return listarPeriodo(banco, usuarioId, `${ano}-01-01`, "1 year");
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
  return linhas.map(({ conteudo, ...linha }) => ({
    ...linha,
    ...(JSON.parse(banco.cifra.decifrar(conteudo, usuarioId)) as Conteudo),
  }));
}

/** Devolve false quando o lançamento não existe. */
export async function corrigir(
  banco: Banco,
  usuarioId: string,
  id: number,
  lancamento: Lancamento,
): Promise<boolean> {
  const alterados = await banco.consultar(
    `UPDATE lancamentos
     SET tipo = $1, data = $2, conteudo = $3
     WHERE id = $4 AND usuario_id = $5
     RETURNING id`,
    [lancamento.tipo, lancamento.data, cifrarConteudo(banco, usuarioId, lancamento), id, usuarioId],
  );
  return alterados.length === 1;
}

/** Devolve false quando o lançamento não existe. */
export async function excluir(banco: Banco, usuarioId: string, id: number): Promise<boolean> {
  const excluidos = await banco.consultar(
    "DELETE FROM lancamentos WHERE id = $1 AND usuario_id = $2 RETURNING id",
    [id, usuarioId],
  );
  return excluidos.length === 1;
}

/** Soma aqui, e não no SQL, porque o banco não consegue ler os valores. */
export function somar(lancamentos: Lancamento[]): Totais {
  let ganhosCentavos = 0;
  let gastosCentavos = 0;
  for (const { tipo, valorCentavos } of lancamentos) {
    if (tipo === "ganho") ganhosCentavos += valorCentavos;
    else gastosCentavos += valorCentavos;
  }
  return { ganhosCentavos, gastosCentavos, saldoCentavos: ganhosCentavos - gastosCentavos };
}

function cifrarConteudo(banco: Banco, usuarioId: string, lancamento: Lancamento): string {
  const { valorCentavos, descricao, formaPagamento } = lancamento;
  const conteudo: Conteudo = { valorCentavos, descricao, formaPagamento };
  return banco.cifra.cifrar(JSON.stringify(conteudo), usuarioId);
}
