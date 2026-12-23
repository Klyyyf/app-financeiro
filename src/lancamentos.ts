import type { DatabaseSync } from "node:sqlite";
import type { Lancamento } from "./lerLinha.ts";

export type LancamentoSalvo = Lancamento & { id: number };

export type Totais = {
  ganhosCentavos: number;
  gastosCentavos: number;
  saldoCentavos: number;
};

export function salvar(banco: DatabaseSync, lancamento: Lancamento): LancamentoSalvo {
  // Os "?" mantêm os valores separados do SQL, o que evita SQL injection.
  const { lastInsertRowid } = banco
    .prepare(
      `INSERT INTO lancamentos (tipo, valor_centavos, descricao, data, forma_pagamento)
       VALUES (?, ?, ?, ?, ?)`,
    )
    .run(...valores(lancamento));
  return { id: Number(lastInsertRowid), ...lancamento };
}

/** Lista os lançamentos de um mês (AAAA-MM), do mais recente ao mais antigo. */
export function listarDoMes(banco: DatabaseSync, mes: string): LancamentoSalvo[] {
  return banco
    .prepare(
      `SELECT id, tipo, valor_centavos AS valorCentavos, descricao, data,
              forma_pagamento AS formaPagamento
       FROM lancamentos
       WHERE data LIKE ? || '-%'
       ORDER BY data DESC, id DESC`,
    )
    .all(mes) as LancamentoSalvo[];
}

/** Devolve false quando o lançamento não existe. */
export function corrigir(banco: DatabaseSync, id: number, lancamento: Lancamento): boolean {
  const { changes } = banco
    .prepare(
      `UPDATE lancamentos
       SET tipo = ?, valor_centavos = ?, descricao = ?, data = ?, forma_pagamento = ?
       WHERE id = ?`,
    )
    .run(...valores(lancamento), id);
  return changes === 1;
}

/** Devolve false quando o lançamento não existe. */
export function excluir(banco: DatabaseSync, id: number): boolean {
  return banco.prepare("DELETE FROM lancamentos WHERE id = ?").run(id).changes === 1;
}

export function totaisDoMes(banco: DatabaseSync, mes: string): Totais {
  const { ganhos, gastos } = banco
    .prepare(
      `SELECT COALESCE(SUM(CASE WHEN tipo = 'ganho' THEN valor_centavos ELSE 0 END), 0) AS ganhos,
              COALESCE(SUM(CASE WHEN tipo = 'gasto' THEN valor_centavos ELSE 0 END), 0) AS gastos
       FROM lancamentos
       WHERE data LIKE ?1 || '-%'`,
    )
    .get(mes) as { ganhos: number; gastos: number };

  return {
    ganhosCentavos: ganhos,
    gastosCentavos: gastos,
    saldoCentavos: ganhos - gastos,
  };
}

/** Na mesma ordem das colunas usada no INSERT e no UPDATE. */
function valores(l: Lancamento) {
  return [l.tipo, l.valorCentavos, l.descricao, l.data, l.formaPagamento] as const;
}
