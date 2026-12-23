import { dataExiste, FORMAS_PAGAMENTO, type Resultado } from "./lerLinha.ts";

/**
 * Confere os campos recebidos ao corrigir um lançamento.
 * O tipo é `unknown` porque quem chama a API pode mandar qualquer coisa.
 */
export function validarLancamento(corpo: unknown): Resultado {
  if (typeof corpo !== "object" || corpo === null) {
    return { ok: false, erro: "Envie os dados do lançamento em JSON." };
  }
  const { tipo, valorCentavos, descricao, data, formaPagamento } =
    corpo as Record<string, unknown>;

  if (tipo !== "gasto" && tipo !== "ganho") {
    return { ok: false, erro: "O tipo precisa ser gasto ou ganho." };
  }
  if (
    typeof valorCentavos !== "number" ||
    !Number.isSafeInteger(valorCentavos) ||
    valorCentavos <= 0
  ) {
    return { ok: false, erro: "O valor precisa ser um número inteiro de centavos, maior que zero." };
  }
  if (typeof descricao !== "string" || descricao.trim() === "") {
    return { ok: false, erro: "Falta a descrição." };
  }
  if (typeof data !== "string" || !dataExiste(data)) {
    return { ok: false, erro: "A data não existe." };
  }
  const forma = FORMAS_PAGAMENTO.find((f) => f === formaPagamento) ?? null;
  if (forma === null && formaPagamento !== null) {
    return { ok: false, erro: "Forma de pagamento desconhecida." };
  }

  return {
    ok: true,
    lancamento: { tipo, valorCentavos, descricao: descricao.trim(), data, formaPagamento: forma },
  };
}
