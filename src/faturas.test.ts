import { expect, test } from "vitest";
import { dataDoVencimento, faturaDaCompra, faturaPossivel, faturasPossiveis } from "./faturas.ts";

test.each([
  ["2026-12-04", 5, "2026-12"],
  ["2026-12-05", 5, "2027-01"],
  // Virando no dia 1, a fatura é o mês inteiro, tenha ele 28, 30 ou 31 dias.
  ["2026-12-01", 1, "2027-01"],
  ["2026-12-31", 1, "2027-01"],
  ["2027-01-01", 1, "2027-02"],
  ["2027-02-28", 1, "2027-03"],
  ["2027-04-30", 1, "2027-05"],
  // Vira dia 31, mas fevereiro acaba no 28.
  ["2027-02-27", 31, "2027-02"],
  ["2027-02-28", 31, "2027-03"],
])("compra em %s, virando dia %i, fica em %s", (data, diaVirada, fatura) => {
  expect(faturaDaCompra(data, { diaVirada })).toBe(fatura);
});

test.each([
  [1, 8, "2026-12-08"],
  [5, 12, "2026-12-12"],
  [25, 2, "2027-01-02"],
  [10, 10, "2026-12-10"],
  [28, 31, "2026-12-31"],
  [5, null, null],
])("vira dia %i e vence dia %s: %s", (diaVirada, diaVencimento, esperado) => {
  expect(dataDoVencimento("2026-12", { diaVirada, diaVencimento })).toBe(esperado);
});

test("a compra só pode ir para faturas próximas da data", () => {
  const possiveis = faturasPossiveis("2026-12-20");
  expect(possiveis).toEqual(["2026-11", "2026-12", "2027-01", "2027-02"]);
  expect(possiveis.every((f) => faturaPossivel("2026-12-20", f))).toBe(true);
  expect(faturaPossivel("2026-12-20", "2026-10")).toBe(false);
  expect(faturaPossivel("2026-12-20", "2027-03")).toBe(false);
});
