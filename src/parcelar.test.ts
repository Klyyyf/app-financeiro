import { expect, test } from "vitest";
import type { Lancamento } from "./lerLinha.ts";
import { parcelar } from "./parcelar.ts";

const COMPRA: Lancamento = {
  tipo: "gasto",
  valorCentavos: 10000,
  descricao: "tênis",
  data: "2026-12-31",
  formaPagamento: "crédito",
  cartaoId: 1,
  fatura: "2027-01",
  parcela: null,
  categoria: null,
  objetivoId: null,
  recebido: false,
};

test("divide sem perder centavos, uma parcela por mês e por fatura", () => {
  const parcelas = parcelar(COMPRA, 3);
  expect(parcelas.map((p) => p.valorCentavos)).toEqual([3334, 3333, 3333]);
  expect(parcelas.map((p) => p.data)).toEqual(["2026-12-31", "2027-01-31", "2027-02-28"]);
  expect(parcelas.map((p) => p.fatura)).toEqual(["2027-01", "2027-02", "2027-03"]);
  expect(parcelas.map((p) => p.parcela)).toEqual([
    { numero: 1, total: 3 },
    { numero: 2, total: 3 },
    { numero: 3, total: 3 },
  ]);
});

test("sem cartão, as parcelas ficam sem fatura", () => {
  const parcelas = parcelar({ ...COMPRA, cartaoId: null, fatura: null }, 2);
  expect(parcelas.map((p) => p.fatura)).toEqual([null, null]);
});

test("em 1x, a compra não muda", () => {
  expect(parcelar(COMPRA, 1)).toEqual([COMPRA]);
});
