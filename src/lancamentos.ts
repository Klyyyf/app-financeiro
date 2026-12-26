import { randomUUID } from "node:crypto";
import type { Banco } from "./banco.ts";
import type { Lancamento } from "./lerLinha.ts";
import { somarMeses } from "./mes.ts";
import { parcelar } from "./parcelar.ts";

export type LancamentoSalvo = Lancamento & { id: number };

export type Totais = {
  ganhosCentavos: number;
  gastosCentavos: number;
  saldoCentavos: number;
};

/** A parte que vai cifrada. Tipo e data ficam legíveis, para o banco filtrar. */
type Conteudo = Omit<Lancamento, "tipo" | "data">;

/** Lançamentos gravados antes dos cartões não têm estes campos. */
const SEM_CARTAO = { cartaoId: null, fatura: null, parcela: null };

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
  return linhas.map(({ conteudo, ...linha }) => ({
    ...linha,
    ...lerConteudo(banco, usuarioId, conteudo),
  }));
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
  let ganhosCentavos = 0;
  let gastosCentavos = 0;
  for (const { tipo, valorCentavos } of lancamentos) {
    if (tipo === "ganho") ganhosCentavos += valorCentavos;
    else gastosCentavos += valorCentavos;
  }
  return { ganhosCentavos, gastosCentavos, saldoCentavos: ganhosCentavos - gastosCentavos };
}

function cifrarConteudo(banco: Banco, usuarioId: string, lancamento: Lancamento): string {
  const { tipo: _tipo, data: _data, ...conteudo } = lancamento;
  return banco.cifra.cifrar(JSON.stringify(conteudo), usuarioId);
}

function lerConteudo(banco: Banco, usuarioId: string, conteudo: string): Conteudo {
  return { ...SEM_CARTAO, ...JSON.parse(banco.cifra.decifrar(conteudo, usuarioId)) };
}
