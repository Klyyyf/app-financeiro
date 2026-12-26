import { dataDeHoje } from "../src/dataDeHoje.ts";

/** Soma meses a um mês AAAA-MM: ("2026-12", 1) vira "2027-01". */
export function somarMeses(mes: string, quantidade: number): string {
  const [ano = 0, numero = 1] = mes.split("-").map(Number);
  const data = new Date(Date.UTC(ano, numero - 1 + quantidade, 1));
  return data.toISOString().slice(0, 7);
}

/** Soma anos a um ano AAAA: ("2026", -1) vira "2025". */
export function somarAnos(ano: string, quantidade: number): string {
  return String(Number(ano) + quantidade).padStart(4, "0");
}

/** Mês de hoje, no fuso deste aparelho. */
export function mesAtual(): string {
  return dataDeHoje().slice(0, 7);
}
