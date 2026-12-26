import { describe, expect, test } from "vitest";
import { lerLinha } from "./lerLinha.ts";

const HOJE = "2026-12-23";

function ler(linha: string, hoje = HOJE) {
  const resultado = lerLinha(linha, hoje);
  if (!resultado.ok) throw new Error(resultado.erro);
  return resultado.lancamento;
}

test("lê a linha completa", () => {
  expect(ler("35 ifood ontem crédito")).toEqual({
    tipo: "gasto",
    valorCentavos: 3500,
    descricao: "ifood",
    data: "2026-12-22",
    formaPagamento: "crédito",
  });
});

test("sem data vale hoje, e sem forma de pagamento fica null", () => {
  expect(ler("12 padaria do zé")).toMatchObject({
    descricao: "padaria do zé",
    data: HOJE,
    formaPagamento: null,
  });
});

test.each([
  ["+3000 salário", "ganho"],
  ["+ 3000 salário", "ganho"],
  ["3000 aluguel", "gasto"],
  ["-3000 aluguel", "gasto"],
])("%s é %s", (linha, tipo) => {
  expect(ler(linha)).toMatchObject({ tipo, valorCentavos: 300000 });
});

test.each([
  ["35", 3500],
  ["35,9", 3590],
  ["35,90", 3590],
  ["35.90", 3590],
  ["0,05", 5],
  ["1.234", 123400],
  ["1.234,56", 123456],
  ["1234,56", 123456],
  ["R$ 35,90", 3590],
  ["R$35,90", 3590],
])("valor %s vira %i centavos", (valor, centavos) => {
  expect(ler(`${valor} mercado`).valorCentavos).toBe(centavos);
});

describe("datas", () => {
  test.each([
    ["hoje", "2026-12-23"],
    ["Ontem", "2026-12-22"],
    ["anteontem", "2026-12-21"],
    ["5/12", "2026-12-05"],
    ["05/12/2025", "2025-12-05"],
    ["05/12/25", "2025-12-05"],
  ])("%s vira %s", (data, esperado) => {
    expect(ler(`10 café ${data}`).data).toBe(esperado);
  });

  test("ontem atravessa a virada do ano", () => {
    expect(ler("10 café ontem", "2027-01-01").data).toBe("2026-12-31");
  });

  test("dia e mês ainda por vir usam o ano anterior", () => {
    expect(ler("10 café 28/12", "2027-01-02").data).toBe("2026-12-28");
  });
});

test("forma de pagamento aceita falta de acento e maiúsculas", () => {
  expect(ler("10 café DEBITO").formaPagamento).toBe("débito");
});

test("data e pagamento podem vir antes da descrição", () => {
  expect(ler("35 ontem pix ifood")).toMatchObject({
    descricao: "ifood",
    data: "2026-12-22",
    formaPagamento: "pix",
  });
});

test("com duas formas de pagamento, vale a última", () => {
  expect(ler("30 crédito celular pix")).toMatchObject({
    descricao: "crédito celular",
    formaPagamento: "pix",
  });
});

test("reconhece vale como forma de pagamento", () => {
  expect(ler("30 almoço vale")).toMatchObject({
    descricao: "almoço",
    formaPagamento: "vale",
  });
});

test.each([
  ["", "Comece pelo valor"],
  ["ifood 35", "Comece pelo valor"],
  ["35,999 ifood", "Comece pelo valor"],
  ["0 ifood", "maior que zero"],
  ["35", "Falta a descrição"],
  ["35 ontem pix", "Falta a descrição"],
  ["35 ifood 31/02/2026", "não existe"],
  ["35 ifood 01/01/0000", "não existe"],
])("recusa %j", (linha, erro) => {
  expect(lerLinha(linha, HOJE)).toEqual({
    ok: false,
    erro: expect.stringContaining(erro),
  });
});
