import type { Categoria, Essenciais } from "../src/categorias.ts";
import type { Cartao, DadosDoCartao } from "../src/cartoes.ts";
import type { Convidado } from "../src/convidados.ts";
import type { LancamentoSalvo, Totais } from "../src/lancamentos.ts";
import type { Lancamento } from "../src/lerLinha.ts";
import type { DadosDoObjetivo, Objetivo } from "../src/reservas.ts";
import type { EstatisticasDoMes, ResumoDoAno } from "../src/resumo.ts";
import type { Notificacoes } from "../src/rotasNotificacoes.ts";

export type DadosDoMes = {
  mes: string;
  totais: Totais;
  lancamentos: LancamentoSalvo[];
};

export type DadosDaFatura = { totalCentavos: number; lancamentos: LancamentoSalvo[] };

export function listarMes(mes: string): Promise<DadosDoMes> {
  return chamar("GET", `lancamentos?mes=${mes}`);
}

export function buscarResumo(ano: string): Promise<ResumoDoAno> {
  return chamar("GET", `resumo?ano=${ano}`);
}

export function buscarResumoDoMes(mes: string): Promise<EstatisticasDoMes> {
  return chamar("GET", `resumo/${mes}`);
}

/** A chave é "cartão/fatura", como "3/2027-01". */
export function buscarFatura(chave: string): Promise<DadosDaFatura> {
  return chamar("GET", `faturas/${chave}`);
}

export function criar(linha: string): Promise<LancamentoSalvo> {
  // O servidor pode estar em outro país, então precisa saber o fuso daqui.
  const fuso = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return chamar("POST", "lancamentos", { linha, fuso });
}

export function corrigir(id: number, lancamento: Lancamento): Promise<LancamentoSalvo> {
  return chamar("PUT", `lancamentos/${id}`, lancamento);
}

/** Devolve quantas compras com o mesmo nome ficaram em outra categoria. */
export function mudarCategoria(
  id: number,
  categoria: Categoria,
  todos = false,
): Promise<{ outros: number }> {
  return chamar("PUT", `lancamentos/${id}/categoria`, { categoria, todos });
}

export const categorias = {
  listar: (): Promise<Essenciais> => chamar("GET", "categorias"),
  definir: (categoria: Categoria, essencial: boolean | null): Promise<void> =>
    chamar("PUT", "categorias", { categoria, essencial }),
};

export function excluir(id: number): Promise<void> {
  return chamar("DELETE", `lancamentos/${id}`);
}

export function buscarEu(): Promise<{ dono: boolean }> {
  return chamar("GET", "eu");
}

type CartaoEnviado = DadosDoCartao & { principal: boolean };

export const cartoes = {
  listar: (): Promise<Cartao[]> => chamar("GET", "cartoes"),
  criar: (dados: CartaoEnviado): Promise<void> => chamar("POST", "cartoes", dados),
  editar: (id: number, dados: CartaoEnviado): Promise<void> => chamar("PUT", `cartoes/${id}`, dados),
  excluir: (id: number): Promise<void> => chamar("DELETE", `cartoes/${id}`),
};

export const reservas = {
  listar: (): Promise<Objetivo[]> => chamar("GET", "reservas"),
  editar: (id: number, dados: DadosDoObjetivo): Promise<void> => chamar("PUT", `reservas/${id}`, dados),
  excluir: (id: number): Promise<void> => chamar("DELETE", `reservas/${id}`),
};

export type Acesso = { email: string; situacao: "nenhum" | "pedido" | "liberado" };

export const acesso = {
  consultar: (): Promise<Acesso> => chamar("GET", "acesso"),
  pedir: (): Promise<Acesso> => chamar("POST", "acesso"),
};

export const notificacoes = {
  listar: (): Promise<Notificacoes> => chamar("GET", "notificacoes"),
  marcarVistas: (): Promise<void> => chamar("POST", "notificacoes/vistas"),
  responder: (id: number, resposta: "aceitar" | "recusar"): Promise<void> =>
    chamar("POST", `notificacoes/pedidos/${id}/${resposta}`),
};

export const convites = {
  listar: (): Promise<Convidado[]> => chamar("GET", "convidados"),
  adicionar: (email: string): Promise<void> => chamar("POST", "convidados", { email }),
  editar: (id: number, email: string): Promise<void> => chamar("PUT", `convidados/${id}`, { email }),
  remover: (id: number): Promise<void> => chamar("DELETE", `convidados/${id}`),
};

/** O servidor reconheceu a pessoa, mas ela não está na lista de convidados. */
export class SemConvite extends Error {}

/** Faz a requisição e lança um Error com mensagem pronta para mostrar na tela. */
async function chamar<T>(metodo: string, caminho: string, corpo?: unknown): Promise<T> {
  let resposta: Response;
  try {
    resposta = await fetch(`/api/${caminho}`, {
      method: metodo,
      headers: { "Content-Type": "application/json" },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
    });
  } catch {
    throw new Error("O servidor não respondeu. Ele está ligado?");
  }
  if (resposta.status === 204) return undefined as T;

  // Se o Express estiver desligado, o Vite responde um erro que não é JSON.
  const dados = await resposta.json().catch(() => null);
  if (resposta.status === 403) throw new SemConvite(dados?.erro);
  if (!resposta.ok || dados === null) {
    throw new Error(dados?.erro ?? "O servidor não respondeu. Ele está ligado?");
  }
  return dados;
}

export function mensagemDe(erro: unknown): string {
  return erro instanceof Error ? erro.message : "Algo deu errado.";
}
