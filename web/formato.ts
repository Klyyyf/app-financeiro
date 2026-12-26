const REAIS = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const DECIMAL = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2 });
const MES = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" });

// Dividir por 100 aqui é seguro: o resultado só vai para a tela, nunca é somado.

/** 123456 vira "R$ 1.234,56". */
export function formatarCentavos(centavos: number): string {
  return REAIS.format(centavos / 100);
}

/** 123456 vira "1.234,56", o formato que lerValor entende. */
export function centavosParaCampo(centavos: number): string {
  return DECIMAL.format(centavos / 100);
}

/** "2026-12-05" vira "05/12/2026". */
export function formatarData(data: string): string {
  return data.split("-").reverse().join("/");
}

/** "2026-12" vira "dezembro de 2026". */
export function formatarMes(mes: string): string {
  return MES.format(new Date(`${mes}-01T00:00:00Z`));
}
