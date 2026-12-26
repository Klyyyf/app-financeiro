import type { Banco } from "./banco.ts";
import type { Lancamento } from "./lerLinha.ts";

export type LancamentoSalvo = Lancamento & { id: number };

export type Totais = {
  ganhosCentavos: number;
  gastosCentavos: number;
  saldoCentavos: number;
};

// Toda função recebe o dono e filtra por ele no próprio SQL. Assim, usar o id
// de um lançamento de outra pessoa dá o mesmo resultado de um que não existe.

export async function salvar(
  banco: Banco,
  usuarioId: string,
  lancamento: Lancamento,
): Promise<LancamentoSalvo> {
  // Os "$1" mantêm os valores separados do SQL, o que evita SQL injection.
  const [linha] = await banco.consultar<{ id: number }>(
    `INSERT INTO lancamentos (tipo, valor_centavos, descricao, data, forma_pagamento, usuario_id)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id`,
    [...valores(lancamento), usuarioId],
  );
  return { id: linha!.id, ...lancamento };
}

/** Lista os lançamentos de um mês (AAAA-MM), do mais recente ao mais antigo. */
export async function listarDoMes(
  banco: Banco,
  usuarioId: string,
  mes: string,
): Promise<LancamentoSalvo[]> {
  // to_char devolve a data como texto. Sem ele, o driver criaria um Date no
  // fuso do servidor, e o dia poderia mudar. As aspas preservam as maiúsculas.
  const linhas = await banco.consultar<LancamentoSalvo>(
    `SELECT id, tipo, valor_centavos AS "valorCentavos", descricao,
            to_char(data, 'YYYY-MM-DD') AS data,
            forma_pagamento AS "formaPagamento"
     FROM lancamentos
     WHERE ${DO_USUARIO_NO_MES}
     ORDER BY lancamentos.data DESC, id DESC`,
    [usuarioId, primeiroDia(mes)],
  );
  // BIGINT chega como texto, porque pode passar do limite do number.
  return linhas.map((l) => ({ ...l, valorCentavos: Number(l.valorCentavos) }));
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
     SET tipo = $1, valor_centavos = $2, descricao = $3, data = $4, forma_pagamento = $5
     WHERE id = $6 AND usuario_id = $7
     RETURNING id`,
    [...valores(lancamento), id, usuarioId],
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

export async function totaisDoMes(
  banco: Banco,
  usuarioId: string,
  mes: string,
): Promise<Totais> {
  const [linha] = await banco.consultar<{ ganhos: string; gastos: string }>(
    `SELECT COALESCE(SUM(CASE WHEN tipo = 'ganho' THEN valor_centavos ELSE 0 END), 0) AS ganhos,
            COALESCE(SUM(CASE WHEN tipo = 'gasto' THEN valor_centavos ELSE 0 END), 0) AS gastos
     FROM lancamentos
     WHERE ${DO_USUARIO_NO_MES}`,
    [usuarioId, primeiroDia(mes)],
  );
  const ganhos = Number(linha!.ganhos);
  const gastos = Number(linha!.gastos);

  return {
    ganhosCentavos: ganhos,
    gastosCentavos: gastos,
    saldoCentavos: ganhos - gastos,
  };
}

/** Filtro por intervalo, que consegue usar o índice da coluna data. */
const DO_USUARIO_NO_MES = `usuario_id = $1
  AND lancamentos.data >= $2::date AND lancamentos.data < $2::date + INTERVAL '1 month'`;

function primeiroDia(mes: string): string {
  return `${mes}-01`;
}

/** Na mesma ordem das colunas usada no INSERT e no UPDATE. */
function valores(l: Lancamento): unknown[] {
  return [l.tipo, l.valorCentavos, l.descricao, l.data, l.formaPagamento];
}
