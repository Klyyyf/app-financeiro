import { BoasVindas } from "./componentes/BoasVindas.tsx";
import { Carregando } from "./componentes/Carregando.tsx";
import { Entrar } from "./componentes/Entrar.tsx";
import { login } from "./login.ts";
import { Painel } from "./Painel.tsx";

/** Decide entre a tela de entrada e o app, conforme a sessão. */
export function App() {
  const { data: sessao, isPending, error } = login.useSession();

  if (sessao) {
    // A key impede que dados de uma conta sobrem na tela da outra.
    const { id, name, email, apresentado } = sessao.user;
    return apresentado ? (
      <Painel key={id} nome={name} email={email} />
    ) : (
      <BoasVindas key={id} nomeInicial={name} />
    );
  }
  if (isPending) {
    return (
      <main>
        <Carregando />
      </main>
    );
  }
  return <Entrar semServidor={error !== null} />;
}
