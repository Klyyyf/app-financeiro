import { expect, test } from "vitest";
import { lerRota } from "./rota.ts";

test.each([
  ["", { tela: "inicio" }],
  ["#/", { tela: "inicio" }],
  ["#/inicio/2026-11", { tela: "inicio", periodo: "2026-11" }],
  ["#/meses/2025", { tela: "meses", periodo: "2025" }],
  ["#/faturas/3", { tela: "faturas", periodo: "3" }],
  ["#/faturas/3/2027-01", { tela: "faturas", periodo: "3/2027-01" }],
  ["#/faturas/3/2027-13", { tela: "faturas" }],
  ["#/perfil", { tela: "perfil" }],
  ["#/inicio/2026-13", { tela: "inicio" }],
  ["#/meses/2026-11", { tela: "meses" }],
  ["#/estatisticas/2026", { tela: "estatisticas", periodo: "2026" }],
  ["#/estatisticas/2026-11", { tela: "estatisticas", periodo: "2026-11" }],
  ["#/estatisticas/2026-13", { tela: "estatisticas" }],
  ["#/perfil/2026", { tela: "perfil" }],
  ["#/nao-existe/2026", { tela: "inicio" }],
])("%j abre %j", (hash, rota) => {
  expect(lerRota(hash)).toEqual(rota);
});
