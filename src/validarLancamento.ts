import type { Cartao } from "./cartoes.ts";
import { faturaDaCompra, faturaPossivel } from "./faturas.ts";
import { dataExiste, FORMAS_PAGAMENTO, type Lancamento } from "./lerLinha.ts";

type Resultado = { ok: true; lancamento: Lancamento } | { ok: false; erro: string };

/**
 * Confere os campos recebidos ao corrigir um lançamento.
 * O tipo é `unknown` porque quem chama a API pode mandar qualquer coisa.
 * `cartoes` são só os da própria pessoa.
 */
export function validarLancamento(corpo: unknown, cartoes: Cartao[] = []): Resultado {
  if (typeof corpo !== "object" || corpo === null) {
    return { ok: false, erro: "Envie os dados do lançamento em JSON." };
  }
  const { tipo, valorCentavos, descricao, data, formaPagamento, cartaoId, fatura } =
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

  // Fora do crédito não há cartão, mesmo que venha um.
  const temCartao = forma === "crédito" && cartaoId !== null && cartaoId !== undefined;
  const cartao = temCartao ? cartoes.find((c) => c.id === cartaoId) : undefined;
  if (temCartao && !cartao) {
    return { ok: false, erro: "Cartão não encontrado." };
  }
  const faturaCerta = cartao ? (fatura ?? faturaDaCompra(data, cartao)) : null;
  if (
    faturaCerta !== null &&
    (typeof faturaCerta !== "string" ||
      !/^\d{4}-(0[1-9]|1[0-2])$/.test(faturaCerta) ||
      !faturaPossivel(data, faturaCerta))
  ) {
    return { ok: false, erro: "Escolha uma fatura próxima da data da compra." };
  }

  return {
    ok: true,
    lancamento: {
      tipo,
      valorCentavos,
      descricao: descricao.trim(),
      data,
      formaPagamento: forma,
      cartaoId: cartao?.id ?? null,
      fatura: faturaCerta,
      parcela: null,
    },
  };
}
