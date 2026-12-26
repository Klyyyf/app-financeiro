export type FormaPagamento = "crédito" | "débito" | "pix" | "dinheiro" | "boleto" | "vale";

export type Lancamento = {
  tipo: "gasto" | "ganho";
  valorCentavos: number;
  descricao: string;
  /** Formato AAAA-MM-DD, que ordena corretamente como texto. */
  data: string;
  formaPagamento: FormaPagamento | null;
};

export type Resultado =
  | { ok: true; lancamento: Lancamento }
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

const DIAS_ATRAS = new Map([
  ["hoje", 0],
  ["ontem", 1],
  ["anteontem", 2],
]);

/**
 * Transforma uma linha como "35 ifood ontem crédito" em um lançamento.
 * `hoje` (AAAA-MM-DD) vem de fora para que os testes não dependam do relógio.
 */
export function lerLinha(linha: string, hoje: string): Resultado {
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

  const palavraForma = retirarUltima(palavras, (p) => FORMAS.has(normalizar(p)));
  const formaPagamento = FORMAS.get(normalizar(palavraForma ?? "")) ?? null;

  const descricao = palavras.join(" ");
  if (descricao === "") {
    return { ok: false, erro: "Falta a descrição. Exemplo: 35 ifood" };
  }

  return {
    ok: true,
    lancamento: {
      tipo: partes?.[1] === "+" ? "ganho" : "gasto",
      valorCentavos,
      descricao,
      data,
      formaPagamento,
    },
  };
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

/** Remove da lista a última palavra que atende à condição e a devolve. */
function retirarUltima(
  palavras: string[],
  condicao: (palavra: string) => boolean,
): string | undefined {
  const indice = palavras.findLastIndex(condicao);
  return indice === -1 ? undefined : palavras.splice(indice, 1)[0];
}

function normalizar(texto: string): string {
  return texto.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}
