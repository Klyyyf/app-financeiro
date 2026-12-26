import { expect, test } from "vitest";
import { dataDeHoje } from "./dataDeHoje.ts";

// 23/12 às 22h30 em São Paulo já é 24/12 em UTC.
const NOITE = new Date("2026-12-24T01:30:00Z");

test.each([
  ["America/Sao_Paulo", "2026-12-23"],
  ["UTC", "2026-12-24"],
  ["Asia/Tokyo", "2026-12-24"],
])("em %s é %s", (fuso, esperado) => {
  expect(dataDeHoje(NOITE, fuso)).toBe(esperado);
});

test("recusa um fuso que não existe", () => {
  expect(() => dataDeHoje(NOITE, "Lua/Cratera")).toThrow(RangeError);
});
