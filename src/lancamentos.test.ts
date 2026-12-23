import type { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { abrirBanco } from "./banco.ts";
import { corrigir, excluir, listarDoMes, salvar, totaisDoMes } from "./lancamentos.ts";
import type { Lancamento } from "./lerLinha.ts";

let banco: DatabaseSync;

// Cada teste recebe um banco novo e vazio, só na memória.
beforeEach(() => {
  banco = abrirBanco(":memory:");
});

afterEach(() => {
  banco.close();
});

/** Lançamento válido; cada teste troca só o que importa para ele. */
function exemplo(mudancas: Partial<Lancamento> = {}): Lancamento {
  return {
    tipo: "gasto",
    valorCentavos: 3500,
    descricao: "ifood",
    data: "2026-12-22",
    formaPagamento: null,
    ...mudancas,
  };
}

function descricoes(mes: string) {
  return listarDoMes(banco, mes).map((l) => l.descricao);
}

test("lista só o mês pedido, do mais recente ao mais antigo", () => {
  salvar(banco, exemplo({ descricao: "novembro", data: "2026-11-30" }));
  salvar(banco, exemplo({ descricao: "dia 1", data: "2026-12-01" }));
  salvar(banco, exemplo({ descricao: "dia 31", data: "2026-12-31" }));
  salvar(banco, exemplo({ descricao: "dia 31, depois", data: "2026-12-31" }));
  salvar(banco, exemplo({ descricao: "janeiro", data: "2027-01-01" }));

  expect(descricoes("2026-12")).toEqual(["dia 31, depois", "dia 31", "dia 1"]);
});

test("corrige só o lançamento indicado", () => {
  const { id } = salvar(banco, exemplo());
  const outro = salvar(banco, exemplo({ descricao: "outro" }));
  const novo = exemplo({ tipo: "ganho", valorCentavos: 9, descricao: "novo", formaPagamento: "pix" });

  expect(corrigir(banco, id, novo)).toBe(true);
  expect(listarDoMes(banco, "2026-12")).toEqual([outro, { id, ...novo }]);
});

test("exclui só o lançamento indicado", () => {
  const { id } = salvar(banco, exemplo());
  salvar(banco, exemplo({ descricao: "outro" }));

  expect(excluir(banco, id)).toBe(true);
  expect(descricoes("2026-12")).toEqual(["outro"]);
});

test("corrigir e excluir avisam quando o lançamento não existe", () => {
  expect(corrigir(banco, 123, exemplo())).toBe(false);
  expect(excluir(banco, 123)).toBe(false);
});

test("guarda a descrição como texto, mesmo que pareça SQL", () => {
  const descricao = "'); DROP TABLE lancamentos; --";
  salvar(banco, exemplo({ descricao }));
  expect(descricoes("2026-12")).toEqual([descricao]);
});

test.each([
  ["valor zero", { valorCentavos: 0 }],
  ["valor quebrado", { valorCentavos: 35.9 }],
  ["descrição vazia", { descricao: " " }],
  ["data que não existe", { data: "2026-02-31" }],
])("o banco recusa %s", (_nome, mudancas) => {
  expect(() => salvar(banco, exemplo(mudancas))).toThrow();
});

// EXERCÍCIO: apague o ".skip" para ligar estes testes.
describe.skip("totais do mês", () => {
  test("soma ganhos e gastos separados, só do mês pedido", () => {
    salvar(banco, exemplo({ tipo: "ganho", valorCentavos: 300000 }));
    salvar(banco, exemplo({ valorCentavos: 3590 }));
    salvar(banco, exemplo({ valorCentavos: 10 }));
    salvar(banco, exemplo({ valorCentavos: 99999, data: "2026-11-30" }));

    expect(totaisDoMes(banco, "2026-12")).toEqual({
      ganhosCentavos: 300000,
      gastosCentavos: 3600,
      saldoCentavos: 296400,
    });
  });

  test("mês sem lançamentos dá zero", () => {
    expect(totaisDoMes(banco, "2026-12")).toEqual({
      ganhosCentavos: 0,
      gastosCentavos: 0,
      saldoCentavos: 0,
    });
  });
});
