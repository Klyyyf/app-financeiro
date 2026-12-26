import { expect, test } from "vitest";
import { ESSENCIAIS_PADRAO } from "../src/categorias.ts";
import type { LancamentoSalvo } from "../src/lancamentos.ts";
import { contarFiltros, type Filtro, filtrar, SEM_FILTRO } from "./filtro.ts";

const base = {
  valorCentavos: 100,
  data: "2026-12-01",
  formaPagamento: null,
  cartaoId: null,
  fatura: null,
  parcela: null,
  categoria: null,
  objetivoId: null,
  recebido: false,
};
const LISTA: LancamentoSalvo[] = [
  { ...base, id: 1, tipo: "gasto", descricao: "Pão", categoria: "Mercado", formaPagamento: "pix" },
  { ...base, id: 2, tipo: "gasto", descricao: "cinema", categoria: "Lazer" },
  { ...base, id: 3, tipo: "gasto", descricao: "padaria", categoria: "Outros", formaPagamento: "pix" },
  { ...base, id: 4, tipo: "ganho", descricao: "salário" },
  { ...base, id: 5, tipo: "reserva", descricao: "viagem", objetivoId: 1 },
];

test.each<[Partial<Filtro>, number[]]>([
  [{}, [1, 2, 3, 4, 5]],
  [{ texto: " PAO " }, [1]],
  [{ categoria: "Mercado" }, [1]],
  [{ categoria: "Outros" }, [3]],
  [{ categoria: "essenciais" }, [1]],
  [{ categoria: "não essenciais" }, [2]],
  [{ pagamento: "pix" }, [1, 3]],
  [{ pagamento: "nenhum" }, [2, 4]],
  [{ pagamento: "pix", categoria: "Outros", texto: "pad" }, [3]],
])("filtra por %j", (filtro, ids) => {
  const achados = filtrar(LISTA, { ...SEM_FILTRO, ...filtro }, ESSENCIAIS_PADRAO);
  expect(achados.map((l) => l.id)).toEqual(ids);
});

test("essencial é o que a pessoa definiu", () => {
  const essenciais = { ...ESSENCIAIS_PADRAO, Mercado: null, Lazer: true };
  const achar = (categoria: Filtro["categoria"]) =>
    filtrar(LISTA, { ...SEM_FILTRO, categoria }, essenciais).map((l) => l.id);
  expect(achar("essenciais")).toEqual([2]);
  expect(achar("não essenciais")).toEqual([]);
});

test("conta só os filtros preenchidos", () => {
  expect(contarFiltros({ texto: " ", categoria: "Mercado", pagamento: "" })).toBe(1);
});
