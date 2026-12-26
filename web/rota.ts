import { useSyncExternalStore } from "react";

export const TELAS = [
  "inicio",
  "meses",
  "faturas",
  "estatisticas",
  "perfil",
  "cartoes",
  "reservas",
  "categorias",
  "convites",
  "ajuda",
] as const;
export type Tela = (typeof TELAS)[number];

export type Rota = {
  tela: Tela;
  /**
   * Mês (AAAA-MM) no início, ano (AAAA) em meses, um dos dois em estatísticas,
   * cartão e fatura ("3/2027-01") em faturas. Vazio é o atual.
   */
  periodo?: string;
};

const MES = /^(?!0000)\d{4}-(0[1-9]|1[0-2])$/;
const ANO = /^(?!0000)\d{4}$/;
const ANO_OU_MES = new RegExp(`${ANO.source}|${MES.source}`);
const FATURA = /^\d{1,10}(\/(?!0000)\d{4}-(0[1-9]|1[0-2]))?$/;
const PERIODOS: Partial<Record<Tela, RegExp>> = {
  inicio: MES,
  meses: ANO,
  faturas: FATURA,
  estatisticas: ANO_OU_MES,
};

/** Lê "#/meses/2026". Um endereço desconhecido leva ao início. */
export function lerRota(hash: string): Rota {
  const [nome, ...resto] = hash.replace(/^#\/?/, "").split("/");
  const periodo = resto.join("/");
  const tela = TELAS.find((t) => t === nome) ?? "inicio";
  return PERIODOS[tela]?.test(periodo) ? { tela, periodo } : { tela };
}

export function endereco(tela: Tela, periodo?: string): string {
  return periodo ? `#/${tela}/${periodo}` : `#/${tela}`;
}

/** Troca o período sem criar uma parada a mais no botão voltar. */
export function trocarPeriodo(tela: Tela, periodo: string): void {
  location.replace(endereco(tela, periodo));
}

/** Tela atual. O componente é redesenhado quando o endereço muda. */
export function useRota(): Rota {
  return lerRota(useSyncExternalStore(observar, () => location.hash));
}

function observar(avisar: () => void): () => void {
  addEventListener("hashchange", avisar);
  return () => removeEventListener("hashchange", avisar);
}
