import type { Cartao } from "./cartoes.ts";
import { diaDoMes, mesesEntre, somarMeses } from "./mes.ts";

// Uma fatura é identificada pelo mês em que vira, no formato AAAA-MM. O dia da
// virada é o primeiro da fatura seguinte. Ele é usado no lugar do fechamento
// porque não depende de o mês acabar em 28, 30 ou 31.

/** Diz em qual fatura entra uma compra feita na data. */
export function faturaDaCompra(data: string, cartao: Pick<Cartao, "diaVirada">): string {
  const mes = data.slice(0, 7);
  return data < dataDaVirada(mes, cartao) ? mes : somarMeses(mes, 1);
}

export function dataDaVirada(fatura: string, { diaVirada }: Pick<Cartao, "diaVirada">): string {
  return diaDoMes(fatura, diaVirada);
}

/** O primeiro dia de vencimento a partir da virada. Null se não foi cadastrado. */
export function dataDoVencimento(
  fatura: string,
  { diaVirada, diaVencimento }: Pick<Cartao, "diaVirada" | "diaVencimento">,
): string | null {
  if (diaVencimento === null) return null;
  return diaDoMes(diaVencimento >= diaVirada ? fatura : somarMeses(fatura, 1), diaVencimento);
}

/** Faturas que uma compra pode ter: a do cálculo e as vizinhas, para corrigir. */
export function faturasPossiveis(data: string): string[] {
  return [-1, 0, 1, 2].map((distancia) => somarMeses(data.slice(0, 7), distancia));
}

export function faturaPossivel(data: string, fatura: string): boolean {
  const distancia = mesesEntre(data.slice(0, 7), fatura);
  return distancia >= -1 && distancia <= 2;
}
