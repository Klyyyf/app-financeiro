import { useEffect, useState } from "react";
import type { Acesso } from "../api.ts";
import { acesso as api, mensagemDe } from "../api.ts";

/** Aparece para quem entrou com o Google, mas não foi convidado. */
export function SolicitarAcesso() {
  const [acesso, setAcesso] = useState<Acesso | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  function mostrar(resposta: Promise<Acesso>) {
    resposta
      .then((dados) => {
        setAcesso(dados);
        setErro(null);
      })
      .catch((e: unknown) => setErro(mensagemDe(e)));
  }

  useEffect(() => mostrar(api.consultar()), []);

  return (
    <div className="painel" aria-live="polite">
      <p>Este app é só para convidados.</p>
      {acesso?.situacao === "nenhum" && (
        <>
          <button type="button" className="principal" onClick={() => mostrar(api.pedir())}>
            Solicitar acesso
          </button>
          <p className="dica">O dono do app vai receber seu nome e o e-mail {acesso.email}.</p>
        </>
      )}
      {acesso?.situacao === "pedido" && (
        <p>
          Seu pedido com {acesso.email} foi registrado. O app não manda e-mail: tente entrar de novo
          mais tarde.
        </p>
      )}
      {acesso?.situacao === "liberado" && <p>Seu acesso já foi liberado. É só entrar de novo.</p>}
      {erro && <p className="erro">{erro}</p>}
    </div>
  );
}
