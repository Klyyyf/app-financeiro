import { expect, test } from "vitest";
import { lerValor } from "../src/lerLinha.ts";
import { centavosParaCampo, formatarCentavos, formatarData, formatarMes } from "./formato.ts";

test.each([
  [0, "R$ 0,00"],
  [5, "R$ 0,05"],
  [123456, "R$ 1.234,56"],
  [-3500, "-R$ 35,00"],
])("%i centavos viram %s", (centavos, esperado) => {
  // O Intl separa "R$" do número com um espaço que não quebra linha.
  expect(formatarCentavos(centavos).replace(/\u00a0/g, " ")).toBe(esperado);
});

test.each([5, 3590, 123456, 123456789])("o campo de valor preserva %i centavos", (centavos) => {
  expect(lerValor(centavosParaCampo(centavos))).toBe(centavos);
});

test("mostra a data no formato brasileiro", () => {
  expect(formatarData("2026-12-05")).toBe("05/12/2026");
});

test("mostra o mês por extenso, sem voltar um mês por causa do fuso", () => {
  expect(formatarMes("2026-12")).toBe("dezembro de 2026");
});
