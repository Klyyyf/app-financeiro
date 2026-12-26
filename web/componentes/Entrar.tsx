import { useState } from "react";
import { login } from "../login.ts";

export function Entrar({ semServidor }: { semServidor: boolean }) {
  // Se o login falhar no Google, a volta para cá traz ?error= no endereço.
  const [falhou, setFalhou] = useState(() => new URLSearchParams(location.search).has("error"));
  const [abrindo, setAbrindo] = useState(false);

  async function entrar() {
    setAbrindo(true);
    // Quando dá certo, o navegador sai desta página e vai para o Google.
    const { error } = await login.signIn.social({
      provider: "google",
      callbackURL: "/",
      errorCallbackURL: "/",
    });
    if (error) {
      setFalhou(true);
      setAbrindo(false);
    }
  }

  return (
    <main className="entrar">
      <h1>Financeiro</h1>
      <p>Registre um gasto em uma linha: 35 ifood ontem crédito</p>
      <button type="button" className="principal" onClick={entrar} disabled={abrindo}>
        Entrar com Google
      </button>
      {(falhou || semServidor) && (
        <p className="erro" role="alert">
          {semServidor
            ? "O servidor não respondeu. Ele está ligado?"
            : "Não foi possível entrar. Tente de novo."}
        </p>
      )}
    </main>
  );
}
