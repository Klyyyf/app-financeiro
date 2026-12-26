import type { Cartao } from "./cartoes.ts";
import { diaDoMes, mesesEntre, somarMeses } from "./mes.ts";

// Uma fatura é identificada pelo mês em que fecha, no formato AAAA-MM.

/** Diz em qual fatura entra uma compra feita na data. */
export function faturaDaCompra(
  data: string,
  { diaFechamento, fechamentoNaProxima }: Pick<Cartao, "diaFechamento" | "fechamentoNaProxima">,
): string {
  const mes = data.slice(0, 7);
  const fechamento = diaDoMes(mes, diaFechamento);
  // No próprio dia do fechamento, cada banco faz de um jeito.
  const entraNesta = data < fechamento || (data === fechamento && !fechamentoNaProxima);
  return entraNesta ? mes : somarMeses(mes, 1);
}

export function dataDoFechamento(fatura: string, cartao: Pick<Cartao, "diaFechamento">): string {
  return diaDoMes(fatura, cartao.diaFechamento);
}

/** O primeiro dia de vencimento depois do fechamento. Null se não foi cadastrado. */
export function dataDoVencimento(
  fatura: string,
  { diaFechamento, diaVencimento }: Pick<Cartao, "diaFechamento" | "diaVencimento">,
): string | null {
  if (diaVencimento === null) return null;
  return diaDoMes(diaVencimento > diaFechamento ? fatura : somarMeses(fatura, 1), diaVencimento);
}

/** Faturas que uma compra pode ter: a do cálculo e as vizinhas, para corrigir. */
export function faturasPossiveis(data: string): string[] {
  return [-1, 0, 1, 2].map((distancia) => somarMeses(data.slice(0, 7), distancia));
}

export function faturaPossivel(data: string, fatura: string): boolean {
  const distancia = mesesEntre(data.slice(0, 7), fatura);
  return distancia >= -1 && distancia <= 2;
}
