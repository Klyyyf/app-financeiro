import { describe, expect, test } from "vitest";
import type { Cartao } from "./cartoes.ts";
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
    cartaoId: null,
    fatura: null,
    parcela: null,
    categoria: null,
    objetivoId: null,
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

describe("cartões e parcelas", () => {
  const cartao = (id: number, nome: string, principal = false): Cartao => ({
    id,
    nome,
    principal,
    diaVirada: 5,
    diaVencimento: null,
  });
  const CARTOES = [cartao(1, "Nubank", true), cartao(2, "Itaú"), cartao(3, "Nubank PJ")];

  function lerCompra(linha: string, cartoes = CARTOES) {
    const resultado = lerLinha(linha, HOJE, cartoes);
    if (!resultado.ok) throw new Error(resultado.erro);
    const { descricao, cartaoId } = resultado.lancamento;
    return [descricao, cartaoId, resultado.parcelas];
  }

  test.each([
    ["120 mercado crédito itau", "mercado", 2],
    ["120 mercado itaú credito", "mercado", 2],
    ["120 mercado crédito nubank pj", "mercado", 3],
    ["120 mercado crédito nubank", "mercado", 1],
    ["120 crédito itaú mercado", "mercado", 2],
    ["120 mercado crédito itaú ontem", "mercado", 2],
    ["120 mercado crédito", "mercado", 1],
    // Sem "crédito", ou longe dele, o nome é só descrição.
    ["120 anuidade itaú", "anuidade itaú", null],
    ["120 camisa do itaú crédito", "camisa do itaú", 1],
    ["120 itaú crédito", "itaú", 1],
    ["120 mercado pix", "mercado", null],
  ])("%s: %s, cartão %s", (linha, descricao, id) => {
    expect(lerCompra(linha)).toEqual([descricao, id, 1]);
  });

  test("a fatura segue o dia em que o cartão vira", () => {
    const fatura = (data: string) => {
      const resultado = lerLinha(`10 café crédito ${data}`, HOJE, CARTOES);
      return resultado.ok && resultado.lancamento.fatura;
    };
    expect(fatura("4/12")).toBe("2026-12");
    expect(fatura("5/12")).toBe("2027-01");
  });

  test("estorno só entra na fatura de um cartão citado", () => {
    expect(lerCompra("+50 estorno crédito")).toEqual(["estorno", null, 1]);
    expect(lerCompra("+50 estorno crédito itaú")).toEqual(["estorno", 2, 1]);
  });

  test.each([
    ["1200 notebook 10x crédito itaú", "notebook", 2, 10],
    ["1200 notebook crédito itaú 10x", "notebook", 2, 10],
    ["1200 notebook crédito 10x itaú", "notebook", 2, 10],
    ["1200 notebook em 10X crédito", "notebook", 1, 10],
    ["1200 notebook 1x crédito", "notebook", 1, 1],
    ["30 pizza 2x pix", "pizza 2x", null, 1],
  ])("%s: %s, cartão %s, %ix", (linha, ...esperado) => {
    expect(lerCompra(linha)).toEqual(esperado);
  });

  test("parcela sem cartão cadastrado", () => {
    expect(lerCompra("1200 notebook 10x crédito", [])).toEqual(["notebook", null, 10]);
  });

  test.each(["10 bala 0x crédito", "0,05 bala 10x crédito"])("recusa %s", (linha) => {
    expect(lerLinha(linha, HOJE)).toMatchObject({ ok: false });
  });
});

describe("categorias", () => {
  test.each([
    ["120 mercado essencial", "mercado", "essencial"],
    ["60 cinema não essencial ontem", "cinema", "não essencial"],
    ["60 cinema NAO ESSENCIAL pix", "cinema", "não essencial"],
    ["60 cinema", "cinema", null],
    // Só a última conta, então dá para escrever a palavra na descrição.
    ["30 óleo essencial não essencial", "óleo essencial", "não essencial"],
  ])("%s", (linha, descricao, categoria) => {
    expect(ler(linha)).toMatchObject({ descricao, categoria });
  });

  test("não atrapalha o cartão nem as parcelas", () => {
    const nubank: Cartao = { id: 1, nome: "nubank", diaVirada: 5, diaVencimento: null, principal: true };
    expect(lerLinha("1200 tv 10x crédito essencial nubank", HOJE, [nubank])).toMatchObject({
      parcelas: 10,
      lancamento: { descricao: "tv", cartaoId: 1, categoria: "essencial" },
    });
  });

  test("ganhos não têm categoria", () => {
    expect(ler("+50 bônus essencial")).toMatchObject({ descricao: "bônus essencial", categoria: null });
  });
});

describe("reservas", () => {
  test.each([
    ["200 reserva viagem", "reserva", "viagem", HOJE],
    ["200 Reserva para a viagem ontem", "reserva", "a viagem", "2026-12-22"],
    ["100 retirada da casa nova pix", "retirada", "casa nova", HOJE],
    ["+100 retirada viagem", "retirada", "viagem", HOJE],
    ["50 reserva dinheiro", "reserva", "dinheiro", HOJE],
  ])("%s", (linha, tipo, descricao, data) => {
    expect(ler(linha)).toMatchObject({ tipo, descricao, data, formaPagamento: null });
  });

  test("só vale logo depois do valor", () => {
    expect(ler("300 hotel reserva")).toMatchObject({ tipo: "gasto", descricao: "hotel reserva" });
  });

  test.each(["200 reserva", "200 retirada ontem", `200 reserva ${"a".repeat(31)}`])("recusa %s", (linha) => {
    expect(lerLinha(linha, HOJE)).toMatchObject({ ok: false, erro: expect.stringContaining("objetivo") });
  });
});
