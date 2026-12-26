import type { Banco } from "./banco.ts";
import { nomeConfunde, normalizar } from "./lerLinha.ts";

export type DadosDoCartao = {
  nome: string;
  diaFechamento: number;
  diaVencimento: number | null;
  /** Se a compra no dia do fechamento já fica para a fatura seguinte. */
  fechamentoNaProxima: boolean;
};

export type Cartao = DadosDoCartao & {
  id: number;
  /** Vale quando a linha diz só "crédito". Há sempre um, se houver cartões. */
  principal: boolean;
};

export async function listarCartoes(banco: Banco, usuarioId: string): Promise<Cartao[]> {
  const linhas = await banco.consultar<{ id: number; principal: boolean; conteudo: string }>(
    "SELECT id, principal, conteudo FROM cartoes WHERE usuario_id = $1 ORDER BY id",
    [usuarioId],
  );
  // Sem nenhum marcado, como depois de excluir o principal, vale o primeiro.
  const principal = (linhas.find((l) => l.principal) ?? linhas[0])?.id;
  return linhas.map(({ id, conteudo }) => ({
    id,
    principal: id === principal,
    ...(JSON.parse(banco.cifra.decifrar(conteudo, usuarioId)) as DadosDoCartao),
  }));
}

export async function criarCartao(
  banco: Banco,
  usuarioId: string,
  dados: DadosDoCartao,
): Promise<number> {
  const [linha] = await banco.consultar<{ id: number }>(
    "INSERT INTO cartoes (usuario_id, conteudo) VALUES ($1, $2) RETURNING id",
    [usuarioId, banco.cifra.cifrar(JSON.stringify(dados), usuarioId)],
  );
  return linha!.id;
}

/** Devolve false quando o cartão não existe. */
export async function editarCartao(
  banco: Banco,
  usuarioId: string,
  id: number,
  dados: DadosDoCartao,
): Promise<boolean> {
  const alterados = await banco.consultar(
    "UPDATE cartoes SET conteudo = $1 WHERE id = $2 AND usuario_id = $3 RETURNING id",
    [banco.cifra.cifrar(JSON.stringify(dados), usuarioId), id, usuarioId],
  );
  return alterados.length === 1;
}

/** Marca um cartão como principal e desmarca os outros, num comando só. */
export async function tornarPrincipal(banco: Banco, usuarioId: string, id: number): Promise<void> {
  await banco.consultar("UPDATE cartoes SET principal = (id = $1) WHERE usuario_id = $2", [
    id,
    usuarioId,
  ]);
}

/** Devolve false quando o cartão não existe. As compras dele continuam na lista. */
export async function excluirCartao(banco: Banco, usuarioId: string, id: number): Promise<boolean> {
  const excluidos = await banco.consultar(
    "DELETE FROM cartoes WHERE id = $1 AND usuario_id = $2 RETURNING id",
    [id, usuarioId],
  );
  return excluidos.length === 1;
}

type Validacao = { ok: true; dados: DadosDoCartao } | { ok: false; erro: string };

/** `outros` são os demais cartões da pessoa, para o nome não se repetir. */
export function validarCartao(corpo: unknown, outros: Cartao[]): Validacao {
  const { nome, diaFechamento, diaVencimento, fechamentoNaProxima } = (corpo ?? {}) as Record<
    string,
    unknown
  >;
  const limpo = typeof nome === "string" ? nome.trim().replace(/\s+/g, " ") : "";
  if (limpo === "" || limpo.length > 30) {
    return { ok: false, erro: "Dê um nome ao cartão, com até 30 letras." };
  }
  if (nomeConfunde(limpo)) {
    return { ok: false, erro: "Use um nome sem data, parcelas ou forma de pagamento, como nubank." };
  }
  if (outros.some((c) => normalizar(c.nome) === normalizar(limpo))) {
    return { ok: false, erro: "Você já tem um cartão com esse nome." };
  }
  if (!ehDia(diaFechamento)) {
    return { ok: false, erro: "O dia do fechamento precisa ser de 1 a 31." };
  }
  if (diaVencimento !== null && !ehDia(diaVencimento)) {
    return { ok: false, erro: "O dia do vencimento precisa ser de 1 a 31, ou ficar vazio." };
  }
  if (typeof fechamentoNaProxima !== "boolean") {
    return { ok: false, erro: "Diga em qual fatura entra a compra no dia do fechamento." };
  }
  return { ok: true, dados: { nome: limpo, diaFechamento, diaVencimento, fechamentoNaProxima } };
}

function ehDia(valor: unknown): valor is number {
  return typeof valor === "number" && Number.isInteger(valor) && valor >= 1 && valor <= 31;
}
