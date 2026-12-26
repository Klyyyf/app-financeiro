import { afterAll, beforeAll, beforeEach, describe, expect, test } from "vitest";
import { abrirLocal, type Banco } from "./banco.ts";
import { corrigir, excluir, listarDoMes, salvar, totaisDoMes } from "./lancamentos.ts";
import type { Lancamento } from "./lerLinha.ts";
import { criarUsuario } from "./testes/usuarios.ts";

const ANA = "ana";
const BIA = "bia";

let banco: Banco;

// Abrir o banco é lento, então os testes dividem um só, esvaziado a cada vez.
beforeAll(async () => {
  banco = await abrirLocal();
}, 30_000);

afterAll(() => banco.fechar());

beforeEach(async () => {
  await banco.executar('TRUNCATE "user" RESTART IDENTITY CASCADE');
  await criarUsuario(banco, ANA);
  await criarUsuario(banco, BIA);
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

async function descricoes(mes: string) {
  return (await listarDoMes(banco, ANA, mes)).map((l) => l.descricao);
}

test("lista só o mês pedido, do mais recente ao mais antigo", async () => {
  await salvar(banco, ANA, exemplo({ descricao: "novembro", data: "2026-11-30" }));
  await salvar(banco, ANA, exemplo({ descricao: "dia 1", data: "2026-12-01" }));
  await salvar(banco, ANA, exemplo({ descricao: "dia 31", data: "2026-12-31" }));
  await salvar(banco, ANA, exemplo({ descricao: "dia 31, depois", data: "2026-12-31" }));
  await salvar(banco, ANA, exemplo({ descricao: "janeiro", data: "2027-01-01" }));

  expect(await descricoes("2026-12")).toEqual(["dia 31, depois", "dia 31", "dia 1"]);
});

test("corrige só o lançamento indicado", async () => {
  const { id } = await salvar(banco, ANA, exemplo());
  const outro = await salvar(banco, ANA, exemplo({ descricao: "outro" }));
  const novo = exemplo({ tipo: "ganho", valorCentavos: 9, descricao: "novo", formaPagamento: "pix" });

  expect(await corrigir(banco, ANA, id, novo)).toBe(true);
  expect(await listarDoMes(banco, ANA, "2026-12")).toEqual([outro, { id, ...novo }]);
});

test("exclui só o lançamento indicado", async () => {
  const { id } = await salvar(banco, ANA, exemplo());
  await salvar(banco, ANA, exemplo({ descricao: "outro" }));

  expect(await excluir(banco, ANA, id)).toBe(true);
  expect(await descricoes("2026-12")).toEqual(["outro"]);
});

test("corrigir e excluir avisam quando o lançamento não existe", async () => {
  expect(await corrigir(banco, ANA, 123, exemplo())).toBe(false);
  expect(await excluir(banco, ANA, 123)).toBe(false);
});

test("guarda a descrição como texto, mesmo que pareça SQL", async () => {
  const descricao = "'); DROP TABLE lancamentos; --";
  await salvar(banco, ANA, exemplo({ descricao }));
  expect(await descricoes("2026-12")).toEqual([descricao]);
});

test.each([
  ["valor zero", { valorCentavos: 0 }],
  ["valor quebrado", { valorCentavos: 35.9 }],
  ["descrição vazia", { descricao: " " }],
  ["data que não existe", { data: "2026-02-31" }],
])("o banco recusa %s", async (_nome, mudancas) => {
  await expect(salvar(banco, ANA, exemplo(mudancas))).rejects.toThrow();
});

describe("totais do mês", () => {
  test("soma ganhos e gastos separados, só do mês pedido", async () => {
    await salvar(banco, ANA, exemplo({ tipo: "ganho", valorCentavos: 300000 }));
    await salvar(banco, ANA, exemplo({ valorCentavos: 3590 }));
    await salvar(banco, ANA, exemplo({ valorCentavos: 10 }));
    await salvar(banco, ANA, exemplo({ valorCentavos: 99999, data: "2026-11-30" }));

    expect(await totaisDoMes(banco, ANA, "2026-12")).toEqual({
      ganhosCentavos: 300000,
      gastosCentavos: 3600,
      saldoCentavos: 296400,
    });
  });

  test("mês sem lançamentos dá zero", async () => {
    expect(await totaisDoMes(banco, ANA, "2026-12")).toEqual({
      ganhosCentavos: 0,
      gastosCentavos: 0,
      saldoCentavos: 0,
    });
  });
});

describe("outro usuário", () => {
  test("não vê nem soma lançamentos alheios", async () => {
    await salvar(banco, ANA, exemplo());

    expect(await listarDoMes(banco, BIA, "2026-12")).toEqual([]);
    expect((await totaisDoMes(banco, BIA, "2026-12")).gastosCentavos).toBe(0);
  });

  test("não corrige nem exclui lançamentos alheios", async () => {
    const salvo = await salvar(banco, ANA, exemplo());

    expect(await corrigir(banco, BIA, salvo.id, exemplo({ descricao: "invadido" }))).toBe(false);
    expect(await excluir(banco, BIA, salvo.id)).toBe(false);
    expect(await listarDoMes(banco, ANA, "2026-12")).toEqual([salvo]);
  });
});

test("excluir o usuário exclui os lançamentos dele, e só os dele", async () => {
  await salvar(banco, ANA, exemplo());
  const daBia = await salvar(banco, BIA, exemplo());

  await banco.consultar('DELETE FROM "user" WHERE id = $1', [ANA]);

  expect(await listarDoMes(banco, ANA, "2026-12")).toEqual([]);
  expect(await listarDoMes(banco, BIA, "2026-12")).toEqual([daBia]);
});
