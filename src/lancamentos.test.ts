import { afterAll, beforeAll, beforeEach, describe, expect, test } from "vitest";
import { abrirLocal, type Banco } from "./banco.ts";
import { corrigir, excluir, listarDoAno, listarDoMes, salvar, somar } from "./lancamentos.ts";
import type { Lancamento } from "./lerLinha.ts";
import { CIFRA, criarUsuario } from "./testes/usuarios.ts";

const ANA = "ana";
const BIA = "bia";

let banco: Banco;

// Abrir o banco é lento, então os testes dividem um só, esvaziado a cada vez.
beforeAll(async () => {
  banco = await abrirLocal(CIFRA);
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
    cartaoId: null,
    fatura: null,
    parcela: null,
    categoria: "Restaurantes",
    objetivoId: null,
    recebido: false,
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

test("lista só o ano pedido", async () => {
  for (const data of ["2025-12-31", "2026-01-01", "2026-12-31", "2027-01-01"]) {
    await salvar(banco, ANA, exemplo({ data }));
  }
  const doAno = await listarDoAno(banco, ANA, "2026");
  expect(doAno.map((l) => l.data)).toEqual(["2026-12-31", "2026-01-01"]);
});

test("corrige só o lançamento indicado", async () => {
  const { id } = await salvar(banco, ANA, exemplo());
  const outro = await salvar(banco, ANA, exemplo({ descricao: "outro" }));
  const novo = exemplo({ valorCentavos: 9, descricao: "novo", formaPagamento: "pix" });

  expect(await corrigir(banco, ANA, id, novo)).toEqual({ id, ...novo });
  expect(await listarDoMes(banco, ANA, "2026-12")).toEqual([outro, { id, ...novo }]);
});

test("exclui só o lançamento indicado", async () => {
  const { id } = await salvar(banco, ANA, exemplo());
  await salvar(banco, ANA, exemplo({ descricao: "outro" }));

  expect(await excluir(banco, ANA, id)).toBe(true);
  expect(await descricoes("2026-12")).toEqual(["outro"]);
});

test("corrigir e excluir avisam quando o lançamento não existe", async () => {
  expect(await corrigir(banco, ANA, 123, exemplo())).toBeNull();
  expect(await excluir(banco, ANA, 123)).toBe(false);
});

test("guarda a descrição como texto, mesmo que pareça SQL", async () => {
  const descricao = "'); DROP TABLE lancamentos; --";
  await salvar(banco, ANA, exemplo({ descricao }));
  expect(await descricoes("2026-12")).toEqual([descricao]);
});

test("o banco recusa data que não existe", async () => {
  await expect(salvar(banco, ANA, exemplo({ data: "2026-02-31" }))).rejects.toThrow();
});

test("quem abre o banco não lê valor, descrição nem pagamento", async () => {
  const { id } = await salvar(
    banco,
    ANA,
    exemplo({ valorCentavos: 987654, descricao: "farmácia", formaPagamento: "pix" }),
  );
  const ler = async () => JSON.stringify(await banco.consultar("SELECT * FROM lancamentos"));
  expect(await ler()).not.toMatch(/987654|farm|pix/);

  await corrigir(banco, ANA, id, exemplo({ valorCentavos: 123456, descricao: "dentista" }));
  expect(await ler()).not.toMatch(/123456|dentista/);
});

test("soma ganhos e gastos separados", () => {
  const lancamentos = [
    exemplo({ tipo: "ganho", valorCentavos: 300000 }),
    exemplo({ valorCentavos: 3590 }),
    exemplo({ valorCentavos: 10 }),
  ];
  expect(somar(lancamentos)).toEqual({
    ganhosCentavos: 300000,
    gastosCentavos: 3600,
    reservadoCentavos: 0,
    saldoCentavos: 296400,
  });
});

test("sem lançamentos, a soma é zero", () => {
  expect(somar([])).toEqual({ ganhosCentavos: 0, gastosCentavos: 0, reservadoCentavos: 0, saldoCentavos: 0 });
});

describe("outro usuário", () => {
  test("não vê lançamentos alheios", async () => {
    await salvar(banco, ANA, exemplo());

    expect(await listarDoMes(banco, BIA, "2026-12")).toEqual([]);
    expect(await listarDoAno(banco, BIA, "2026")).toEqual([]);
  });

  test("não corrige nem exclui lançamentos alheios", async () => {
    const salvo = await salvar(banco, ANA, exemplo());

    expect(await corrigir(banco, BIA, salvo.id, exemplo({ descricao: "invadido" }))).toBeNull();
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

test("lê lançamentos gravados antes de existirem cartões", async () => {
  const antigo = { valorCentavos: 3500, descricao: "ifood", formaPagamento: "crédito" };
  await banco.consultar(
    "INSERT INTO lancamentos (usuario_id, tipo, data, conteudo) VALUES ($1, 'gasto', '2026-12-22', $2)",
    [ANA, CIFRA.cifrar(JSON.stringify(antigo), ANA)],
  );
  expect(await listarDoMes(banco, ANA, "2026-12")).toEqual([
    { id: 1, ...exemplo({ formaPagamento: "crédito" }) },
  ]);
});
