import { useEffect, useRef, useState } from "react";

export type Pergunta = {
  titulo: string;
  texto: string;
  /** O texto do botão que confirma, dizendo a ação: "Excluir", "Recusar". */
  acao: string;
  /** Falso quando a ação não apaga nem bloqueia nada. */
  perigo?: boolean;
};

type Aberta = Pergunta & { responder: (sim: boolean) => void };

let abrir: ((pergunta: Aberta) => void) | null = null;

/** Faz o papel do window.confirm, com a cara do app. Resolve com true se a pessoa confirmar. */
export function confirmar(pergunta: Pergunta): Promise<boolean> {
  return new Promise((responder) => {
    if (abrir) abrir({ ...pergunta, responder });
    else responder(false);
  });
}

/** A janela das perguntas. Fica uma vez só, na raiz do app. */
export function Confirmacao() {
  const [aberta, setAberta] = useState<Aberta | null>(null);
  const janela = useRef<HTMLDialogElement>(null);
  const cancelar = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    abrir = setAberta;
    return () => {
      abrir = null;
    };
  }, []);

  useEffect(() => {
    if (!aberta) return;
    // showModal prende o foco, escurece o fundo e fecha com Esc.
    if (!janela.current?.open) janela.current?.showModal();
    // O foco começa no que não faz nada, para um Enter distraído não apagar.
    cancelar.current?.focus();
    // O botão voltar do celular troca de tela, e a pergunta não vale mais.
    const desistir = () => janela.current?.close();
    addEventListener("hashchange", desistir);
    return () => removeEventListener("hashchange", desistir);
  }, [aberta]);

  if (!aberta) return null;
  const { titulo, texto, acao, perigo = true, responder } = aberta;

  return (
    <dialog
      ref={janela}
      className="confirmacao"
      aria-labelledby="confirmacao-titulo"
      aria-describedby="confirmacao-texto"
      onClose={(e) => {
        responder(e.currentTarget.returnValue === "sim");
        setAberta(null);
      }}
      // Um clique no fundo escuro chega como clique no próprio dialog.
      onClick={(e) => {
        if (e.target === e.currentTarget) e.currentTarget.close();
      }}
    >
      <form method="dialog">
        <h2 id="confirmacao-titulo">{titulo}</h2>
        <p id="confirmacao-texto">{texto}</p>
        <button value="sim" className={perigo ? "apagar" : "principal"}>
          {acao}
        </button>
        <button ref={cancelar} value="nao">
          Cancelar
        </button>
      </form>
    </dialog>
  );
}
