import type { LancamentoSalvo } from "../src/lancamentos.ts";
import type { Categoria, Essenciais } from "../src/categorias.ts";
import type { FormaPagamento } from "../src/lerLinha.ts";
import { normalizar } from "../src/texto.ts";

/** Vazio não filtra. "nenhum" acha o que ficou sem forma de pagamento. */
export type Filtro = {
  texto: string;
  categoria: Categoria | "essenciais" | "não essenciais" | "";
  pagamento: FormaPagamento | "nenhum" | "";
};

export const SEM_FILTRO: Filtro = { texto: "", categoria: "", pagamento: "" };

export function contarFiltros({ texto, categoria, pagamento }: Filtro): number {
  return [texto.trim(), categoria, pagamento].filter(Boolean).length;
}

/** `essenciais` é o que a pessoa definiu para cada categoria, ou null enquanto carrega. */
export function filtrar(
  lancamentos: LancamentoSalvo[],
  filtro: Filtro,
  essenciais: Essenciais | null,
): LancamentoSalvo[] {
  const texto = normalizar(filtro.texto.trim());
  return lancamentos.filter(({ tipo, descricao, categoria, formaPagamento }) => {
    if (filtro.categoria === "essenciais" || filtro.categoria === "não essenciais") {
      // Ganhos, reservas e categorias sem definição não são uma coisa nem outra.
      const essencial = categoria && essenciais?.[categoria];
      if (essencial !== (filtro.categoria === "essenciais")) return false;
    } else if (filtro.categoria && categoria !== filtro.categoria) {
      return false;
    }
    // Reservas não têm forma de pagamento, e não é por falta de preencher.
    const temPagamento = tipo === "gasto" || tipo === "ganho";
    if (filtro.pagamento && (!temPagamento || (formaPagamento ?? "nenhum") !== filtro.pagamento)) {
      return false;
    }
    return normalizar(descricao).includes(texto);
  });
}
