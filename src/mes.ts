/** Soma meses a um mês AAAA-MM: ("2026-12", 1) vira "2027-01". */
export function somarMeses(mes: string, quantidade: number): string {
  const [ano = 0, numero = 1] = mes.split("-").map(Number);
  const data = new Date(Date.UTC(ano, numero - 1 + quantidade, 1));
  return data.toISOString().slice(0, 7);
}

/** Monta a data. Se o mês for mais curto, vale o último dia: 31 de abril vira 30. */
export function diaDoMes(mes: string, dia: number): string {
  const [ano = 0, numero = 1] = mes.split("-").map(Number);
  // O dia zero do mês seguinte é o último deste.
  const ultimo = new Date(Date.UTC(ano, numero, 0)).getUTCDate();
  return `${mes}-${String(Math.min(dia, ultimo)).padStart(2, "0")}`;
}

/** Quantos meses há de um até o outro. Negativo se o segundo vier antes. */
export function mesesEntre(inicio: string, fim: string): number {
  const contar = (mes: string) => Number(mes.slice(0, 4)) * 12 + Number(mes.slice(5, 7));
  return contar(fim) - contar(inicio);
}
