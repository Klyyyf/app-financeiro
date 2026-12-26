/** Soma meses a um mês AAAA-MM: ("2026-12", 1) vira "2027-01". */
export function somarMeses(mes: string, quantidade: number): string {
  const [ano = 0, numero = 1] = mes.split("-").map(Number);
  const data = new Date(Date.UTC(ano, numero - 1 + quantidade, 1));
  return data.toISOString().slice(0, 7);
}
