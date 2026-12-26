import type { Cartao } from "./cartoes.ts";
import { faturaDaCompra } from "./faturas.ts";

export type FormaPagamento = "crédito" | "débito" | "pix" | "dinheiro" | "boleto" | "vale";

export type Categoria = "essencial" | "não essencial";

export const CATEGORIAS: readonly Categoria[] = ["essencial", "não essencial"];

export type Lancamento = {
  /** Reserva é dinheiro guardado; retirada é o que sai da reserva. */
  tipo: "gasto" | "ganho" | "reserva" | "retirada";
  valorCentavos: number;
  descricao: string;
  /** Formato AAAA-MM-DD, que ordena corretamente como texto. */
  data: string;
  formaPagamento: FormaPagamento | null;
  /** Só em compras no crédito, quando a pessoa cadastrou o cartão. */
  cartaoId: number | null;
  /** Mês (AAAA-MM) em que a fatura vira. Null quando não há cartão. */
  fatura: string | null;
  parcela: { numero: number; total: number } | null;
  /** Só em gastos. Null enquanto a pessoa não classificar. */
  categoria: Categoria | null;
  /** Para que é o dinheiro guardado. Só em reservas e retiradas. */
  objetivoId: number | null;
};

/** Limite dos nomes de cartões e objetivos. */
export const NOME_MAXIMO = 30;

export type Resultado =
  | { ok: true; lancamento: Lancamento; parcelas: number }
  | { ok: false; erro: string };

// As chaves não têm acento porque o texto digitado é normalizado antes da busca.
const FORMAS = new Map<string, FormaPagamento>([
  ["credito", "crédito"],
  ["debito", "débito"],
  ["pix", "pix"],
  ["dinheiro", "dinheiro"],
  ["boleto", "boleto"],
  ["vale", "vale"],
]);

export const FORMAS_PAGAMENTO: readonly FormaPagamento[] = [...FORMAS.values()];

/** Palavras entre "reserva" e o nome, como em "reserva para viagem". */
const LIGACOES = new Set(["de", "da", "do", "para", "pra", "pro", "na", "no"]);

const DIAS_ATRAS = new Map([
  ["hoje", 0],
  ["ontem", 1],
  ["anteontem", 2],
]);

/**
 * Transforma uma linha como "35 ifood ontem crédito" em um lançamento.
 * `hoje` (AAAA-MM-DD) vem de fora para que os testes não dependam do relógio.
 * O valor é o total da compra; quem divide em parcelas é parcelar().
 */
export function lerLinha(linha: string, hoje: string, cartoes: Cartao[] = []): Resultado {
  const partes = linha.trim().match(/^([+-]?)\s*(?:R\$)?\s*(\S+)\s*(.*)$/i);
  const valorCentavos = lerValor(partes?.[2] ?? "");
  if (valorCentavos === null) {
    return { ok: false, erro: "Comece pelo valor. Exemplo: 35 ifood" };
  }
  if (valorCentavos === 0) {
    return { ok: false, erro: "O valor precisa ser maior que zero." };
  }

  const palavras = (partes?.[3] ?? "").split(/\s+/).filter(Boolean);

  const palavraData = retirarUltima(palavras, pareceData);
  const data = palavraData === undefined ? hoje : lerData(palavraData, hoje);
  if (data === null) {
    return { ok: false, erro: `A data ${palavraData} não existe.` };
  }

  const movimento = normalizar(palavras[0] ?? "");
  if (movimento === "reserva" || movimento === "retirada") {
    return lerReserva(movimento, valorCentavos, palavras.slice(1), data);
  }

  const tipo = partes?.[1] === "+" ? "ganho" : "gasto";
  const categoria = tipo === "gasto" ? retirarCategoria(palavras) : null;
  const formaPagamento = FORMAS.get(normalizar(palavras.findLast(ehForma) ?? "")) ?? null;

  // Fora do crédito, "2x" faz parte da descrição: "30 pizza 2x pix".
  const parcelas = formaPagamento === "crédito" ? retirarParcelas(palavras) : 1;
  if (parcelas === 0 || valorCentavos < parcelas) {
    return { ok: false, erro: "Não dá para dividir esse valor nessas parcelas." };
  }

  let cartao: Cartao | undefined;
  const posicao = palavras.findLastIndex(ehForma);
  if (posicao !== -1) palavras.splice(posicao, 1);
  if (formaPagamento === "crédito") {
    cartao = retirarCartao(palavras, posicao, cartoes);
    // Um ganho no crédito é estorno, e só entra na fatura se disser o cartão.
    if (tipo === "gasto") cartao ??= cartoes.find((c) => c.principal);
  }

  const descricao = palavras.join(" ");
  if (descricao === "") {
    return { ok: false, erro: "Falta a descrição. Exemplo: 35 ifood" };
  }

  return {
    ok: true,
    lancamento: {
      tipo,
      valorCentavos,
      descricao,
      data,
      formaPagamento,
      cartaoId: cartao?.id ?? null,
      fatura: cartao ? faturaDaCompra(data, cartao) : null,
      parcela: null,
      categoria,
      objetivoId: null,
    },
    parcelas,
  };
}

/**
 * Lê o que vem depois de "reserva" ou "retirada", que é o nome do objetivo.
 * Quem procura ou cria o objetivo é ligarAoObjetivo().
 */
function lerReserva(
  tipo: "reserva" | "retirada",
  valorCentavos: number,
  palavras: string[],
  data: string,
): Resultado {
  // A forma de pagamento não importa aqui, mas não pode virar parte do nome.
  if (palavras.length > 1) retirarUltima(palavras, ehForma);
  if (palavras.length > 1 && LIGACOES.has(normalizar(palavras[0]!))) palavras.shift();
  const nome = palavras.join(" ");
  if (nome === "") {
    return { ok: false, erro: `Diga o objetivo. Exemplo: 200 ${tipo} viagem` };
  }
  if (nome.length > NOME_MAXIMO) {
    return { ok: false, erro: `O nome do objetivo pode ter até ${NOME_MAXIMO} letras.` };
  }
  return {
    ok: true,
    lancamento: {
      tipo,
      valorCentavos,
      descricao: nome,
      data,
      formaPagamento: null,
      cartaoId: null,
      fatura: null,
      parcela: null,
      categoria: null,
      objetivoId: null,
    },
    parcelas: 1,
  };
}

function ehForma(palavra: string): boolean {
  return FORMAS.has(normalizar(palavra));
}

/** Tira "essencial" ou "não essencial" da lista. */
function retirarCategoria(palavras: string[]): Categoria | null {
  const indice = palavras.findLastIndex((p) => normalizar(p) === "essencial");
  if (indice === -1) return null;
  const negada = normalizar(palavras[indice - 1] ?? "") === "nao";
  palavras.splice(negada ? indice - 1 : indice, negada ? 2 : 1);
  return negada ? "não essencial" : "essencial";
}

export function ehReserva({ tipo }: Pick<Lancamento, "tipo">): boolean {
  return tipo === "reserva" || tipo === "retirada";
}

/** Lê "35", "35,9", "35.90" ou "1.234,56" sem passar por número decimal. */
export function lerValor(texto: string): number | null {
  const partes =
    texto.match(/^(\d{1,3}(?:\.\d{3})+)(?:,(\d{1,2}))?$/) ??
    texto.match(/^(\d+)(?:[.,](\d{1,2}))?$/);
  if (!partes) return null;

  const reais = Number(partes[1]?.replaceAll(".", ""));
  const centavos = Number((partes[2] ?? "").padEnd(2, "0"));
  const total = reais * 100 + centavos;
  return Number.isSafeInteger(total) ? total : null;
}

function pareceData(palavra: string): boolean {
  return (
    DIAS_ATRAS.has(normalizar(palavra)) ||
    /^\d{1,2}\/\d{1,2}(\/(\d{2}|\d{4}))?$/.test(palavra)
  );
}

function lerData(palavra: string, hoje: string): string | null {
  const diasAtras = DIAS_ATRAS.get(normalizar(palavra));
  if (diasAtras !== undefined) {
    const data = new Date(`${hoje}T00:00:00Z`);
    data.setUTCDate(data.getUTCDate() - diasAtras);
    return data.toISOString().slice(0, 10);
  }

  const [dia = "", mes = "", ano] = palavra.split("/");
  if (ano !== undefined) {
    return montarData(ano.length === 2 ? `20${ano}` : ano, mes, dia);
  }

  // Sem ano, vale a data mais recente: em janeiro, "28/12" é do ano passado.
  const anoAtual = Number(hoje.slice(0, 4));
  const data = montarData(String(anoAtual), mes, dia);
  return data !== null && data > hoje
    ? montarData(String(anoAtual - 1), mes, dia)
    : data;
}

/** Devolve null quando o dia não existe, como 31/02. */
function montarData(ano: string, mes: string, dia: string): string | null {
  const texto = `${ano}-${mes.padStart(2, "0")}-${dia.padStart(2, "0")}`;
  return dataExiste(texto) ? texto : null;
}

/** Confere se o texto é uma data real no formato AAAA-MM-DD. */
export function dataExiste(texto: string): boolean {
  // O PostgreSQL não tem o ano 0000, que o JavaScript aceita.
  if (!/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(texto)) return false;
  const data = new Date(`${texto}T00:00:00Z`);
  // O JavaScript transforma 31/02 em 03/03; a comparação detecta essa troca.
  return !Number.isNaN(data.getTime()) && data.toISOString().slice(0, 10) === texto;
}

/** Tira "10x" ou "em 10x" da lista e devolve o número. Sem parcelas, é 1. */
function retirarParcelas(palavras: string[]): number {
  const indice = palavras.findLastIndex(pareceParcela);
  if (indice === -1) return 1;
  const [palavra = ""] = palavras.splice(indice, 1);
  if (normalizar(palavras[indice - 1] ?? "") === "em") palavras.splice(indice - 1, 1);
  return Number(palavra.slice(0, -1));
}

function pareceParcela(palavra: string): boolean {
  return /^\d{1,2}x$/i.test(palavra);
}

/**
 * Procura um cartão ao lado de onde estava a palavra "crédito", primeiro depois
 * e então antes, e tira o nome da lista. Em outro lugar, ele é descrição.
 */
function retirarCartao(palavras: string[], posicao: number, cartoes: Cartao[]): Cartao | undefined {
  const candidatos = cartoes
    .map((cartao) => ({ cartao, nome: normalizar(cartao.nome), tamanho: cartao.nome.split(" ").length }))
    // "nubank pj" antes de "nubank".
    .sort((a, b) => b.tamanho - a.tamanho);

  const ehNome = (inicio: number, nome: string, tamanho: number) =>
    normalizar(palavras.slice(inicio, inicio + tamanho).join(" ")) === nome;

  for (const { cartao, nome, tamanho } of candidatos) {
    if (ehNome(posicao, nome, tamanho)) {
      palavras.splice(posicao, tamanho);
      return cartao;
    }
  }
  for (const { cartao, nome, tamanho } of candidatos) {
    const inicio = posicao - tamanho;
    // Precisa sobrar descrição, e "camisa do inter" não fala do cartão.
    const anterior = normalizar(palavras[inicio - 1] ?? "");
    if (inicio > 0 && !["de", "da", "do"].includes(anterior) && ehNome(inicio, nome, tamanho)) {
      palavras.splice(inicio, tamanho);
      return cartao;
    }
  }
  return undefined;
}

/** Diz se um nome de cartão ou objetivo tem palavras que a linha usa para outra coisa. */
export function nomeConfunde(nome: string): boolean {
  return nome
    .split(" ")
    .some((p) => ehForma(p) || pareceData(p) || pareceParcela(p) || normalizar(p) === "essencial");
}

/** Remove da lista a última palavra que atende à condição e a devolve. */
function retirarUltima(
  palavras: string[],
  condicao: (palavra: string) => boolean,
): string | undefined {
  const indice = palavras.findLastIndex(condicao);
  return indice === -1 ? undefined : palavras.splice(indice, 1)[0];
}

export function normalizar(texto: string): string {
  return texto.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}
