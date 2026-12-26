import { useCallback, useEffect, useState } from "react";
import { mensagemDe } from "./api.ts";

/**
 * Busca os dados de uma chave (um mês ou um ano) e busca de novo quando ela
 * muda. Enquanto isso, mantém os anteriores, para a tela não piscar.
 */
export function useDados<T>(chave: string, buscar: (chave: string) => Promise<T>) {
  const [resposta, setResposta] = useState<{ chave: string; dados: T } | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  // Só serve para o efeito abaixo rodar de novo depois de uma mudança.
  const [versao, setVersao] = useState(0);
  const recarregar = useCallback(() => setVersao((v) => v + 1), []);

  useEffect(() => {
    // Se a chave mudar antes da resposta chegar, a resposta antiga é ignorada.
    let atual = true;
    buscar(chave)
      .then((dados) => {
        if (!atual) return;
        setResposta({ chave, dados });
        setErro(null);
      })
      .catch((e: unknown) => {
        if (atual) setErro(mensagemDe(e));
      });
    return () => {
      atual = false;
    };
  }, [chave, buscar, versao]);

  const antigos = resposta?.chave !== chave;
  // Com erro, os dados de outro período só confundiriam.
  const dados = antigos && erro ? null : (resposta?.dados ?? null);
  return { dados, erro, carregando: antigos, recarregar };
}
