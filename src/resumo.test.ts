import { expect, test } from "vitest";
import type { LancamentoSalvo } from "./lancamentos.ts";
import { resumirAno, resumirMes } from "./resumo.ts";

let id = 0;
function exemplo(mudancas: Partial<LancamentoSalvo>): LancamentoSalvo {
  return {
    id: ++id,
    tipo: "gasto",
    valorCentavos: 1000,
    descricao: "x",
    data: "2026-03-10",
    formaPagamento: null,
    cartaoId: null,
    fatura: null,
    parcela: null,
    categoria: null,
    objetivoId: null,
    recebido: false,
    ...mudancas,
  };
}

test("separa os totais por mês e soma o ano", () => {
  const { meses, totais } = resumirAno("2026", [
    exemplo({ tipo: "ganho", valorCentavos: 300010, data: "2026-01-01" }),
    exemplo({ valorCentavos: 20, data: "2026-01-31" }),
    exemplo({ valorCentavos: 5, data: "2026-12-31" }),
  ]);

  expect(meses.map((m) => m.mes)).toHaveLength(12);
  expect(meses[0]).toEqual({
    mes: "2026-01",
    quantidade: 2,
    totais: { ganhosCentavos: 300010, gastosCentavos: 20, reservadoCentavos: 0, saldoCentavos: 299990 },
    divisao: { essencial: 0, naoEssencial: 0, semDefinicao: 20 },
  });
  expect(meses[1]!.quantidade).toBe(0);
  expect(meses[11]!.totais.saldoCentavos).toBe(-5);
  expect(totais).toEqual({ ganhosCentavos: 300010, gastosCentavos: 25, reservadoCentavos: 0, saldoCentavos: 299985 });
});

test("soma os gastos por forma de pagamento, do maior para o menor, sem os ganhos", () => {
  const { gastosPorPagamento } = resumirAno("2026", [
    exemplo({ formaPagamento: "pix", valorCentavos: 10 }),
    exemplo({ formaPagamento: "crédito", valorCentavos: 500 }),
    exemplo({ formaPagamento: "pix", valorCentavos: 20 }),
    exemplo({ valorCentavos: 100 }),
    exemplo({ tipo: "ganho", formaPagamento: "pix", valorCentavos: 9999 }),
  ]);

  expect(gastosPorPagamento).toEqual([
    { forma: "crédito", centavos: 500 },
    { forma: null, centavos: 100 },
    { forma: "pix", centavos: 30 },
  ]);
});

test("lista só os cinco maiores gastos", () => {
  const { maioresGastos } = resumirAno("2026", [
    ...[3, 7, 1, 9, 5, 8].map((valorCentavos) => exemplo({ valorCentavos })),
    exemplo({ tipo: "ganho", valorCentavos: 100 }),
  ]);
  expect(maioresGastos.map((l) => l.valorCentavos)).toEqual([9, 8, 7, 5, 3]);
});

test("separa os gastos por categoria e pelo que é essencial, e desconta do saldo só o que ficou guardado", () => {
  const { divisao, gastosPorCategoria, totais, meses } = resumirAno("2026", [
    exemplo({ categoria: "Lazer", valorCentavos: 30 }),
    exemplo({ categoria: "Mercado", valorCentavos: 60 }),
    exemplo({ categoria: "Mercado", valorCentavos: 40 }),
    exemplo({ categoria: "Outros", valorCentavos: 7 }),
    exemplo({ tipo: "ganho", valorCentavos: 1000 }),
    exemplo({ tipo: "reserva", valorCentavos: 500 }),
    exemplo({ tipo: "retirada", valorCentavos: 200, data: "2026-04-01" }),
  ]);

  expect(divisao).toEqual({ essencial: 100, naoEssencial: 30, semDefinicao: 7 });
  expect(gastosPorCategoria).toEqual([
    { categoria: "Mercado", centavos: 100 },
    { categoria: "Lazer", centavos: 30 },
    { categoria: "Outros", centavos: 7 },
  ]);
  expect(totais).toEqual({
    ganhosCentavos: 1000,
    gastosCentavos: 137,
    reservadoCentavos: 300,
    saldoCentavos: 563,
  });
  // Num mês que só teve retirada, o dinheiro volta para o saldo.
  expect(meses[3]!.totais).toMatchObject({ reservadoCentavos: -200, saldoCentavos: 200 });
});

test("o resumo do mês faz as mesmas contas do ano, só com os lançamentos dele", () => {
  const lancamentos = [
    exemplo({ categoria: "Lazer", valorCentavos: 30, formaPagamento: "pix" }),
    exemplo({ tipo: "ganho", valorCentavos: 100 }),
  ];
  const { ano: _ano, meses: _meses, ...contas } = resumirAno("2026", lancamentos);
  expect(resumirMes("2026-03", lancamentos)).toEqual({ mes: "2026-03", quantidade: 2, ...contas });
});
