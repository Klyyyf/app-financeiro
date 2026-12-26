import { expect, test } from "vitest";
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
  [{ pagamento: "pix" }, [1, 3]],
  [{ pagamento: "nenhum" }, [2, 4]],
  [{ pagamento: "pix", categoria: "Outros", texto: "pad" }, [3]],
])("filtra por %j", (filtro, ids) => {
  expect(filtrar(LISTA, { ...SEM_FILTRO, ...filtro }).map((l) => l.id)).toEqual(ids);
});

test("conta só os filtros preenchidos", () => {
  expect(contarFiltros({ texto: " ", categoria: "Mercado", pagamento: "" })).toBe(1);
});
