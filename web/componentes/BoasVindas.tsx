import { type SyntheticEvent, useState } from "react";
import { login } from "../login.ts";
import { Tutorial } from "./Tutorial.tsx";

const ERRO = "Não foi possível salvar. Tente de novo.";

/** Primeira entrada: escolher o nome e conhecer o app. */
export function BoasVindas({ nomeInicial }: { nomeInicial: string }) {
  const [nome, setNome] = useState(nomeInicial);
  const [nomeSalvo, setNomeSalvo] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function salvarNome(evento: SyntheticEvent) {
    evento.preventDefault();
    if (nome.trim() === "") {
      setErro("Escreva como quer ser chamado.");
      return;
    }
    const { error } = await login.updateUser({ name: nome.trim() });
    setErro(error ? ERRO : null);
    setNomeSalvo(!error);
  }

  async function terminar() {
    // Ao dar certo, a sessão é atualizada e o App abre o painel.
    const { error } = await login.updateUser({ apresentado: true });
    if (error) setErro(ERRO);
  }

  if (nomeSalvo) {
    return (
      <main>
        <Tutorial textoFinal="Começar" onTerminar={terminar} erro={erro} />
      </main>
    );
  }

  return (
    <main>
      <form className="cartao painel" onSubmit={salvarNome}>
        <h1>Boas-vindas!</h1>
        <label htmlFor="nome">Como você quer ser chamado?</label>
        <input
          id="nome"
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          maxLength={40}
          autoComplete="given-name"
          autoFocus
        />
        <div className="acoes">
          <button type="submit">Continuar</button>
        </div>
        {erro && (
          <p className="erro" role="alert">
            {erro}
          </p>
        )}
      </form>
    </main>
  );
}
