import { useState } from "react";
import { login } from "../login.ts";

type Props = {
  nome: string;
  onAjuda: () => void;
  /** Só existe para o dono do app. */
  onConvites?: () => void;
};

export function Conta({ nome, onAjuda, onConvites }: Props) {
  const [erro, setErro] = useState(false);

  async function sair() {
    // Ao dar certo, useSession percebe a mudança e o App volta para a entrada.
    const { error } = await login.signOut();
    setErro(error !== null);
  }

  return (
    <header className="conta">
      <span>{nome}</span>
      {onConvites && (
        <button type="button" onClick={onConvites}>
          Convites
        </button>
      )}
      <button type="button" onClick={onAjuda}>
        Como funciona
      </button>
      <button type="button" onClick={sair}>
        Sair
      </button>
      {erro && (
        <p className="erro" role="alert">
          Não foi possível sair. Tente de novo.
        </p>
      )}
    </header>
  );
}
