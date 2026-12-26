import { dataDeHoje } from "../src/dataDeHoje.ts";

/** Soma anos a um ano AAAA: ("2026", -1) vira "2025". */
export function somarAnos(ano: string, quantidade: number): string {
  return String(Number(ano) + quantidade).padStart(4, "0");
}

/** Mês de hoje, no fuso deste aparelho. */
export function mesAtual(): string {
  return dataDeHoje().slice(0, 7);
}
