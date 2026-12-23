import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { abrirBanco } from "./banco.ts";
import { listarDoMes, salvar } from "./lancamentos.ts";

let pasta: string;

beforeEach(() => {
  pasta = mkdtempSync(join(tmpdir(), "app-financeiro-"));
});

afterEach(() => {
  rmSync(pasta, { recursive: true });
});

test("cria a pasta e mantém os lançamentos ao reabrir", () => {
  const caminho = join(pasta, "dados", "teste.db");

  const primeiro = abrirBanco(caminho);
  const salvo = salvar(primeiro, {
    tipo: "gasto",
    valorCentavos: 3500,
    descricao: "ifood",
    data: "2026-12-22",
    formaPagamento: "crédito",
  });
  primeiro.close();

  const segundo = abrirBanco(caminho);
  const lista = listarDoMes(segundo, "2026-12");
  segundo.close();

  expect(lista).toEqual([salvo]);
});

test("recusa um banco de uma versão mais nova do app", () => {
  const caminho = join(pasta, "teste.db");
  const banco = abrirBanco(caminho);
  banco.exec("PRAGMA user_version = 999");
  banco.close();

  expect(() => abrirBanco(caminho)).toThrow("versão mais nova");
});
