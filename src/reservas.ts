import type { Banco } from "./banco.ts";
import { listarReservas } from "./lancamentos.ts";
import { type Lancamento, NOME_MAXIMO, nomeConfunde } from "./lerLinha.ts";
import { normalizar } from "./texto.ts";

export type DadosDoObjetivo = { nome: string; metaCentavos: number | null };

/** Para que serve um dinheiro guardado, como uma viagem. */
export type Objetivo = DadosDoObjetivo & { id: number; saldoCentavos: number };

/** Lista os objetivos com o que há guardado em cada um, somando todos os meses. */
export async function listarObjetivos(banco: Banco, usuarioId: string): Promise<Objetivo[]> {
  const [linhas, movimentos] = await Promise.all([
    banco.consultar<{ id: number; conteudo: string }>(
      "SELECT id, conteudo FROM objetivos WHERE usuario_id = $1 ORDER BY id",
      [usuarioId],
    ),
    listarReservas(banco, usuarioId),
  ]);
  return linhas.map(({ id, conteudo }) => ({
    id,
    ...(JSON.parse(banco.cifra.decifrar(conteudo, usuarioId)) as DadosDoObjetivo),
    saldoCentavos: movimentos
      .filter((l) => l.objetivoId === id)
      .reduce((soma, l) => soma + efeito(l), 0),
  }));
}

/** Quanto o lançamento muda o que há guardado. */
function efeito({ tipo, valorCentavos }: Lancamento): number {
  return tipo === "reserva" ? valorCentavos : -valorCentavos;
}

/**
 * Procura um objetivo que ficaria com menos que zero se `antes` fosse trocado
 * por `depois`. Sem `antes`, é um lançamento novo; sem `depois`, uma exclusão.
 */
export function objetivoSemSaldo(
  objetivos: Objetivo[],
  antes: Lancamento | null,
  depois: Lancamento | null,
): Objetivo | undefined {
  return objetivos.find(({ id, saldoCentavos }) => {
    const sai = antes?.objetivoId === id ? efeito(antes) : 0;
    const entra = depois?.objetivoId === id ? efeito(depois) : 0;
    const mudanca = entra - sai;
    return mudanca < 0 && saldoCentavos + mudanca < 0;
  });
}

type Ligacao = { ok: true; lancamento: Lancamento } | { ok: false; erro: string };

/**
 * Liga uma reserva ou retirada, que chega da linha só com o nome, ao objetivo.
 * Guardar num nome novo cria o objetivo; retirar exige que ele exista.
 */
export async function ligarAoObjetivo(
  banco: Banco,
  usuarioId: string,
  lancamento: Lancamento,
): Promise<Ligacao> {
  const objetivos = await listarObjetivos(banco, usuarioId);
  const nome = lancamento.descricao;
  const objetivo = objetivos.find((o) => normalizar(o.nome) === normalizar(nome));

  if (objetivo) {
    const ligado = { ...lancamento, descricao: objetivo.nome, objetivoId: objetivo.id };
    return objetivoSemSaldo(objetivos, null, ligado)
      ? { ok: false, erro: `Não há tanto guardado em ${objetivo.nome}.` }
      : { ok: true, lancamento: ligado };
  }
  if (lancamento.tipo === "retirada") {
    const nomes = objetivos.map((o) => o.nome).join(", ");
    const dica = nomes ? ` Você tem: ${nomes}.` : "";
    return { ok: false, erro: `Não há reserva chamada ${nome}.${dica}` };
  }
  const [linha] = await banco.consultar<{ id: number }>(
    "INSERT INTO objetivos (usuario_id, conteudo) VALUES ($1, $2) RETURNING id",
    [usuarioId, cifrar(banco, usuarioId, { nome, metaCentavos: null })],
  );
  return { ok: true, lancamento: { ...lancamento, objetivoId: linha!.id } };
}

/** Devolve false quando o objetivo não existe. */
export async function editarObjetivo(
  banco: Banco,
  usuarioId: string,
  id: number,
  dados: DadosDoObjetivo,
): Promise<boolean> {
  const alterados = await banco.consultar(
    "UPDATE objetivos SET conteudo = $1 WHERE id = $2 AND usuario_id = $3 RETURNING id",
    [cifrar(banco, usuarioId, dados), id, usuarioId],
  );
  return alterados.length === 1;
}

/** Devolve false quando não existe. As reservas e retiradas dele continuam nos meses. */
export async function excluirObjetivo(banco: Banco, usuarioId: string, id: number): Promise<boolean> {
  const excluidos = await banco.consultar(
    "DELETE FROM objetivos WHERE id = $1 AND usuario_id = $2 RETURNING id",
    [id, usuarioId],
  );
  return excluidos.length === 1;
}

type Validacao = { ok: true; dados: DadosDoObjetivo } | { ok: false; erro: string };

export function validarObjetivo(corpo: unknown, atual: Objetivo, outros: Objetivo[]): Validacao {
  const { nome, metaCentavos } = (corpo ?? {}) as Record<string, unknown>;
  const limpo = typeof nome === "string" ? nome.trim().replace(/\s+/g, " ") : "";
  if (limpo === "" || limpo.length > NOME_MAXIMO) {
    return { ok: false, erro: `Dê um nome ao objetivo, com até ${NOME_MAXIMO} letras.` };
  }
  if (limpo !== atual.nome && nomeConfunde(limpo)) {
    return { ok: false, erro: "Use um nome sem data, parcelas ou forma de pagamento, como viagem." };
  }
  if (outros.some((o) => normalizar(o.nome) === normalizar(limpo))) {
    return { ok: false, erro: "Você já tem um objetivo com esse nome." };
  }
  if (
    metaCentavos !== null &&
    (typeof metaCentavos !== "number" || !Number.isSafeInteger(metaCentavos) || metaCentavos <= 0)
  ) {
    return { ok: false, erro: "A meta precisa ser maior que zero, ou ficar vazia." };
  }
  return { ok: true, dados: { nome: limpo, metaCentavos } };
}

function cifrar(banco: Banco, usuarioId: string, dados: DadosDoObjetivo): string {
  return banco.cifra.cifrar(JSON.stringify(dados), usuarioId);
}
