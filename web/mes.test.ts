import { describe, expect, test } from "vitest";
import { somarMeses } from "./mes.ts";

// EXERCÍCIO: apague o ".skip" para ligar estes testes.
describe.skip("somarMeses", () => {
  test.each([
    ["2026-05", 1, "2026-06"],
    ["2026-05", -1, "2026-04"],
    ["2026-09", 1, "2026-10"],
    ["2026-12", 1, "2027-01"],
    ["2027-01", -1, "2026-12"],
  ])("%s somado a %i dá %s", (mes, quantidade, esperado) => {
    expect(somarMeses(mes, quantidade)).toBe(esperado);
  });
});
