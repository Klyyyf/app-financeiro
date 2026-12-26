import { expect, test } from "vitest";
import { marcasDoEixo } from "./eixo.ts";

test.each([
  [0, [0, 100]],
  [350, [0, 100, 200, 300, 400]],
  [400, [0, 100, 200, 300, 400]],
  [401, [0, 200, 400, 600]],
  [300000, [0, 100000, 200000, 300000]],
  [410000, [0, 200000, 400000, 600000]],
])("máximo de %i centavos", (maximo, marcas) => {
  expect(marcasDoEixo(maximo)).toEqual(marcas);
});
