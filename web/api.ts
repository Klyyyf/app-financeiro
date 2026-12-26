import type { LancamentoSalvo, Totais } from "../src/lancamentos.ts";
import type { Lancamento } from "../src/lerLinha.ts";

export type DadosDoMes = {
  mes: string;
  totais: Totais;
  lancamentos: LancamentoSalvo[];
};

export function listarMes(mes: string): Promise<DadosDoMes> {
  return chamar("GET", `?mes=${mes}`);
}

export function criar(linha: string): Promise<LancamentoSalvo> {
  // O servidor pode estar em outro país, então precisa saber o fuso daqui.
  const fuso = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return chamar("POST", "", { linha, fuso });
}

export function corrigir(id: number, lancamento: Lancamento): Promise<LancamentoSalvo> {
  return chamar("PUT", `/${id}`, lancamento);
}

export function excluir(id: number): Promise<void> {
  return chamar("DELETE", `/${id}`);
}

/** Faz a requisição e lança um Error com mensagem pronta para mostrar na tela. */
async function chamar<T>(metodo: string, caminho: string, corpo?: unknown): Promise<T> {
  let resposta: Response;
  try {
    resposta = await fetch(`/api/lancamentos${caminho}`, {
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
  if (!resposta.ok || dados === null) {
    throw new Error(dados?.erro ?? "O servidor não respondeu. Ele está ligado?");
  }
  return dados;
}

export function mensagemDe(erro: unknown): string {
  return erro instanceof Error ? erro.message : "Algo deu errado.";
}
