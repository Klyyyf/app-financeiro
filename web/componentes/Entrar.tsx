import { useEffect, useState } from "react";
import { login } from "../login.ts";

export function Entrar({ semServidor }: { semServidor: boolean }) {
  // Se o login falhar, a volta para cá traz ?error= no endereço.
  const [codigo, setCodigo] = useState(() => new URLSearchParams(location.search).get("error"));
  const [abrindo, setAbrindo] = useState(false);

  useEffect(() => {
    // Tira a tela de quem saiu do endereço: a próxima pessoa começa pelo início.
    if (location.hash) history.replaceState(null, "", location.pathname + location.search);
  }, []);

  async function entrar() {
    setAbrindo(true);
    // Quando dá certo, o navegador sai desta página e vai para o Google.
    const { error } = await login.signIn.social({
      provider: "google",
      callbackURL: "/",
      errorCallbackURL: "/",
    });
    if (error) {
      setCodigo("falha");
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
      {(codigo !== null || semServidor) && (
        <p className="erro" role="alert">
          {semServidor ? "O servidor não respondeu. Ele está ligado?" : mensagemDoErro(codigo)}
        </p>
      )}
      <p>
        <a href="/privacidade.html">Privacidade</a>
      </p>
    </main>
  );
}

function mensagemDoErro(codigo: string | null): string {
  return codigo === "SEM_CONVITE"
    ? "Este app é só para convidados. Peça um convite com o e-mail da sua conta Google."
    : "Não foi possível entrar. Tente de novo.";
}
