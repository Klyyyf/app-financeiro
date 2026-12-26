import { expect, test } from "vitest";
import { dataDoVencimento, faturaDaCompra, faturaPossivel, faturasPossiveis } from "./faturas.ts";

test.each([
  ["2026-12-04", 5, true, "2026-12"],
  ["2026-12-05", 5, true, "2027-01"],
  ["2026-12-05", 5, false, "2026-12"],
  ["2026-12-06", 5, false, "2027-01"],
  // Fecha dia 31, mas fevereiro acaba no 28.
  ["2027-02-27", 31, true, "2027-02"],
  ["2027-02-28", 31, true, "2027-03"],
  ["2027-02-28", 31, false, "2027-02"],
])("compra em %s, fechando dia %i (próxima: %s), fica em %s", (data, dia, proxima, fatura) => {
  expect(faturaDaCompra(data, { diaFechamento: dia, fechamentoNaProxima: proxima })).toBe(fatura);
});

test.each([
  [5, 12, "2026-12-12"],
  [25, 2, "2027-01-02"],
  [10, 10, "2027-01-10"],
  [28, 31, "2026-12-31"],
  [5, null, null],
])("fecha dia %i e vence dia %s: %s", (diaFechamento, diaVencimento, esperado) => {
  expect(dataDoVencimento("2026-12", { diaFechamento, diaVencimento })).toBe(esperado);
});

test("a compra só pode ir para faturas próximas da data", () => {
  const possiveis = faturasPossiveis("2026-12-20");
  expect(possiveis).toEqual(["2026-11", "2026-12", "2027-01", "2027-02"]);
  expect(possiveis.every((f) => faturaPossivel("2026-12-20", f))).toBe(true);
  expect(faturaPossivel("2026-12-20", "2026-10")).toBe(false);
  expect(faturaPossivel("2026-12-20", "2027-03")).toBe(false);
});
