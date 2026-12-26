import { expect, test } from "vitest";
import { diaDoMes, mesesEntre, somarMeses } from "./mes.ts";

test.each([
  ["2026-05", 1, "2026-06"],
  ["2026-05", -1, "2026-04"],
  ["2026-09", 1, "2026-10"],
  ["2026-12", 1, "2027-01"],
  ["2027-01", -1, "2026-12"],
])("%s somado a %i dá %s", (mes, quantidade, esperado) => {
  expect(somarMeses(mes, quantidade)).toBe(esperado);
});

test.each([
  ["2026-12", 5, "2026-12-05"],
  ["2026-04", 31, "2026-04-30"],
  ["2027-02", 30, "2027-02-28"],
  ["2028-02", 30, "2028-02-29"],
])("dia %s, %i é %s", (mes, dia, esperado) => {
  expect(diaDoMes(mes, dia)).toBe(esperado);
});

test("conta os meses entre dois, também para trás", () => {
  expect(mesesEntre("2026-11", "2027-02")).toBe(3);
  expect(mesesEntre("2027-01", "2026-12")).toBe(-1);
});
