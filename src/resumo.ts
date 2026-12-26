import { type LancamentoSalvo, somar, type Totais } from "./lancamentos.ts";
import type { Lancamento } from "./lerLinha.ts";

const QUANTOS_MAIORES = 5;

/** Quanto dos gastos, em centavos, está em cada categoria. */
export type GastosPorCategoria = {
  essencial: number;
  naoEssencial: number;
  semCategoria: number;
};

export type ResumoDoMes = {
  mes: string;
  quantidade: number;
  totais: Totais;
  categorias: GastosPorCategoria;
};

export type ResumoDoAno = {
  ano: string;
  totais: Totais;
  categorias: GastosPorCategoria;
  /** Sempre doze, de janeiro a dezembro, mesmo sem lançamentos. */
  meses: ResumoDoMes[];
  /** Do maior para o menor. A forma é null nos gastos sem pagamento informado. */
  gastosPorPagamento: { forma: Lancamento["formaPagamento"]; centavos: number }[];
  maioresGastos: LancamentoSalvo[];
};

/** Resume os lançamentos de um ano (AAAA). */
export function resumirAno(ano: string, lancamentos: LancamentoSalvo[]): ResumoDoAno {
  const meses = Array.from({ length: 12 }, (_, indice) => {
    const mes = `${ano}-${String(indice + 1).padStart(2, "0")}`;
    const doMes = lancamentos.filter((l) => l.data.startsWith(mes));
    return { mes, quantidade: doMes.length, totais: somar(doMes), categorias: porCategoria(doMes) };
  });

  const gastos = lancamentos.filter((l) => l.tipo === "gasto");
  const porForma = new Map<Lancamento["formaPagamento"], number>();
  for (const { formaPagamento, valorCentavos } of gastos) {
    porForma.set(formaPagamento, (porForma.get(formaPagamento) ?? 0) + valorCentavos);
  }

  return {
    ano,
    totais: somar(lancamentos),
    categorias: porCategoria(lancamentos),
    meses,
    gastosPorPagamento: [...porForma]
      .map(([forma, centavos]) => ({ forma, centavos }))
      .sort((a, b) => b.centavos - a.centavos),
    maioresGastos: [...gastos]
      .sort((a, b) => b.valorCentavos - a.valorCentavos)
      .slice(0, QUANTOS_MAIORES),
  };
}

function porCategoria(lancamentos: LancamentoSalvo[]): GastosPorCategoria {
  const somas = { essencial: 0, naoEssencial: 0, semCategoria: 0 };
  for (const { tipo, categoria, valorCentavos } of lancamentos) {
    if (tipo !== "gasto") continue;
    if (categoria === "essencial") somas.essencial += valorCentavos;
    else if (categoria === "não essencial") somas.naoEssencial += valorCentavos;
    else somas.semCategoria += valorCentavos;
  }
  return somas;
}
