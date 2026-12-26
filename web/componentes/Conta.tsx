import { useState } from "react";
import { login } from "../login.ts";

type Props = {
  nome: string;
  onAjuda: () => void;
};

export function Conta({ nome, onAjuda }: Props) {
  const [erro, setErro] = useState(false);

  async function sair() {
    // Ao dar certo, useSession percebe a mudança e o App volta para a entrada.
    const { error } = await login.signOut();
    setErro(error !== null);
  }

  return (
    <header className="conta">
      <span>{nome}</span>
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
