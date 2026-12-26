import type { LancamentoSalvo } from "../src/lancamentos.ts";
import { type Categoria, type FormaPagamento, normalizar } from "../src/lerLinha.ts";

/** Vazio não filtra. "nenhum" acha o que ficou sem preencher. */
export type Filtro = {
  texto: string;
  categoria: Categoria | "nenhum" | "";
  pagamento: FormaPagamento | "nenhum" | "";
};

export const SEM_FILTRO: Filtro = { texto: "", categoria: "", pagamento: "" };

export function contarFiltros({ texto, categoria, pagamento }: Filtro): number {
  return [texto.trim(), categoria, pagamento].filter(Boolean).length;
}

export function filtrar(lancamentos: LancamentoSalvo[], filtro: Filtro): LancamentoSalvo[] {
  const texto = normalizar(filtro.texto.trim());
  return lancamentos.filter(({ tipo, descricao, categoria, formaPagamento }) => {
    // Só gastos têm categoria, e reservas não têm forma de pagamento.
    if (filtro.categoria && (tipo !== "gasto" || (categoria ?? "nenhum") !== filtro.categoria)) {
      return false;
    }
    const temPagamento = tipo === "gasto" || tipo === "ganho";
    if (filtro.pagamento && (!temPagamento || (formaPagamento ?? "nenhum") !== filtro.pagamento)) {
      return false;
    }
    return normalizar(descricao).includes(texto);
  });
}
