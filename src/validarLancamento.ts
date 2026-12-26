import type { Cartao } from "./cartoes.ts";
import { faturaDaCompra, faturaPossivel } from "./faturas.ts";
import { lerCategoria } from "./categorias.ts";
import { dataExiste, FORMAS_PAGAMENTO, type Lancamento } from "./lerLinha.ts";
import type { Objetivo } from "./reservas.ts";

type Resultado = { ok: true; lancamento: Lancamento } | { ok: false; erro: string };

/**
 * Confere os campos recebidos ao corrigir um lançamento.
 * O tipo é `unknown` porque quem chama a API pode mandar qualquer coisa.
 * `cartoes` e `objetivos` são só os da própria pessoa.
 */
export function validarLancamento(
  corpo: unknown,
  cartoes: Cartao[] = [],
  objetivos: Objetivo[] = [],
): Resultado {
  if (typeof corpo !== "object" || corpo === null) {
    return { ok: false, erro: "Envie os dados do lançamento em JSON." };
  }
  const {
    tipo,
    valorCentavos,
    descricao,
    data,
    formaPagamento,
    cartaoId,
    fatura,
    categoria = null,
    objetivoId,
    recebido,
  } = corpo as Record<string, unknown>;

  if (tipo !== "gasto" && tipo !== "ganho" && tipo !== "reserva" && tipo !== "retirada") {
    return { ok: false, erro: "O tipo precisa ser gasto, ganho, reserva ou retirada." };
  }
  if (
    typeof valorCentavos !== "number" ||
    !Number.isSafeInteger(valorCentavos) ||
    valorCentavos <= 0
  ) {
    return { ok: false, erro: "O valor precisa ser um número inteiro de centavos, maior que zero." };
  }
  if (typeof data !== "string" || !dataExiste(data)) {
    return { ok: false, erro: "A data não existe." };
  }
  if (tipo === "reserva" || tipo === "retirada") {
    const objetivo = objetivos.find((o) => o.id === objetivoId);
    if (!objetivo) return { ok: false, erro: "Escolha o objetivo da reserva." };
    return {
      ok: true,
      lancamento: {
        tipo,
        valorCentavos,
        descricao: objetivo.nome,
        data,
        formaPagamento: null,
        cartaoId: null,
        fatura: null,
        parcela: null,
        categoria: null,
        objetivoId: objetivo.id,
        recebido: tipo === "reserva" && recebido === true,
      },
    };
  }
  if (typeof descricao !== "string" || descricao.trim() === "") {
    return { ok: false, erro: "Falta a descrição." };
  }
  // Um gasto sem categoria passa: quem chama escolhe pela descrição.
  const categoriaCerta = lerCategoria(categoria);
  if (categoriaCerta === null && categoria !== null) {
    return { ok: false, erro: "Categoria desconhecida." };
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
      categoria: tipo === "gasto" ? categoriaCerta : null,
      objetivoId: null,
      recebido: false,
    },
  };
}
