import { useEffect, useState } from "react";
import { login } from "../login.ts";
import { Icone } from "./Icone.tsx";
import { SolicitarAcesso } from "./SolicitarAcesso.tsx";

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
      <img src="/icone.svg" alt="" width="72" height="72" />
      <h1>Financeiro</h1>
      <p>Registre um gasto em uma linha.</p>
      <Exemplo />
      <button type="button" className="google" onClick={entrar} disabled={abrindo}>
        <LogoDoGoogle />
        Entrar com Google
      </button>
      {codigo === "SEM_CONVITE" && !semServidor ? (
        <SolicitarAcesso />
      ) : (
        (codigo !== null || semServidor) && (
          <p className="erro" role="alert">
            {semServidor
              ? "O servidor não respondeu. Ele está ligado?"
              : "Não foi possível entrar. Tente de novo."}
          </p>
        )
      )}
      <p>
        <a href="/privacidade.html">Privacidade</a>
      </p>
    </main>
  );
}

/** A linha digitada e o lançamento que ela vira. */
function Exemplo() {
  return (
    <figure className="exemplo painel" aria-label="Exemplo">
      <code>35 ifood ontem crédito</code>
      <div>
        <span className="marca">
          <Icone nome="Restaurantes" />
        </span>
        <span>
          ifood
          <small>Restaurantes · crédito · ontem</small>
        </span>
        <span className="valor gasto">− R$ 35,00</span>
      </div>
    </figure>
  );
}

/** As cores são as da marca do Google e não mudam com o tema. */
function LogoDoGoogle() {
  return (
    <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}
