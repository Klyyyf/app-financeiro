import { type Categoria, ESSENCIAIS_PADRAO, type Essenciais } from "./categorias.ts";
import { type LancamentoSalvo, somar, type Totais } from "./lancamentos.ts";
import type { Lancamento } from "./lerLinha.ts";

const QUANTOS_MAIORES = 5;

/** Os gastos, em centavos, separados pelo que a pessoa considera essencial. */
export type Divisao = {
  essencial: number;
  naoEssencial: number;
  semDefinicao: number;
};

export type ResumoDoMes = {
  mes: string;
  quantidade: number;
  totais: Totais;
  divisao: Divisao;
};

export type ResumoDoAno = {
  ano: string;
  totais: Totais;
  divisao: Divisao;
  /** Sempre doze, de janeiro a dezembro, mesmo sem lançamentos. */
  meses: ResumoDoMes[];
  /** Do maior para o menor. A forma é null nos gastos sem pagamento informado. */
  gastosPorPagamento: { forma: Lancamento["formaPagamento"]; centavos: number }[];
  gastosPorCategoria: { categoria: Categoria; centavos: number }[];
  maioresGastos: LancamentoSalvo[];
};

/** Resume os lançamentos de um ano (AAAA). */
export function resumirAno(
  ano: string,
  lancamentos: LancamentoSalvo[],
  essenciais: Essenciais = ESSENCIAIS_PADRAO,
): ResumoDoAno {
  const meses = Array.from({ length: 12 }, (_, indice) => {
    const mes = `${ano}-${String(indice + 1).padStart(2, "0")}`;
    const doMes = lancamentos.filter((l) => l.data.startsWith(mes));
    return { mes, quantidade: doMes.length, totais: somar(doMes), divisao: dividir(doMes, essenciais) };
  });

  const gastos = lancamentos.filter((l) => l.tipo === "gasto");

  return {
    ano,
    totais: somar(lancamentos),
    divisao: dividir(lancamentos, essenciais),
    meses,
    gastosPorPagamento: agrupar(gastos, (g) => g.formaPagamento).map(([forma, centavos]) => ({
      forma,
      centavos,
    })),
    gastosPorCategoria: agrupar(gastos, (g) => g.categoria ?? "Outros").map(
      ([categoria, centavos]) => ({ categoria, centavos }),
    ),
    maioresGastos: [...gastos]
      .sort((a, b) => b.valorCentavos - a.valorCentavos)
      .slice(0, QUANTOS_MAIORES),
  };
}

/** Soma os gastos de cada grupo, do maior para o menor. */
function agrupar<T>(gastos: LancamentoSalvo[], grupoDe: (g: LancamentoSalvo) => T): [T, number][] {
  const somas = new Map<T, number>();
  for (const gasto of gastos) {
    const grupo = grupoDe(gasto);
    somas.set(grupo, (somas.get(grupo) ?? 0) + gasto.valorCentavos);
  }
  return [...somas].sort(([, a], [, b]) => b - a);
}

function dividir(lancamentos: LancamentoSalvo[], essenciais: Essenciais): Divisao {
  const divisao = { essencial: 0, naoEssencial: 0, semDefinicao: 0 };
  for (const { tipo, categoria, valorCentavos } of lancamentos) {
    if (tipo !== "gasto") continue;
    const essencial = essenciais[categoria ?? "Outros"];
    if (essencial === null) divisao.semDefinicao += valorCentavos;
    else divisao[essencial ? "essencial" : "naoEssencial"] += valorCentavos;
  }
  return divisao;
}
