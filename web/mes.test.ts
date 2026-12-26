import { expect, test } from "vitest";
import { somarAnos } from "./mes.ts";

test("somarAnos mantém os quatro dígitos", () => {
  expect(somarAnos("2026", -1)).toBe("2025");
  expect(somarAnos("0999", 1)).toBe("1000");
});
