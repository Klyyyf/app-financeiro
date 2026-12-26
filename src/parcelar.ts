import type { Lancamento } from "./lerLinha.ts";
import { diaDoMes, somarMeses } from "./mes.ts";

/** Divide uma compra em parcelas, uma por mês e por fatura. */
export function parcelar(compra: Lancamento, total: number): Lancamento[] {
  if (total === 1) return [compra];
  const valor = Math.floor(compra.valorCentavos / total);
  // A primeira leva os centavos que sobram, para a soma dar o valor exato.
  const sobra = compra.valorCentavos - valor * total;
  const mes = compra.data.slice(0, 7);
  const dia = Number(compra.data.slice(8));

  return Array.from({ length: total }, (_, indice) => ({
    ...compra,
    valorCentavos: indice === 0 ? valor + sobra : valor,
    data: diaDoMes(somarMeses(mes, indice), dia),
    fatura: compra.fatura && somarMeses(compra.fatura, indice),
    parcela: { numero: indice + 1, total },
  }));
}
