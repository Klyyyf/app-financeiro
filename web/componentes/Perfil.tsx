import { type SyntheticEvent, useState } from "react";
import { login } from "../login.ts";
import { endereco } from "../rota.ts";
import { lerTema, mudarTema, TEMAS, type Tema } from "../tema.ts";
import { confirmar } from "./Confirmacao.tsx";
import { Icone } from "./Icone.tsx";

const NOME_DO_TEMA: Record<Tema, string> = {
  sistema: "Igual ao aparelho",
  claro: "Claro",
  escuro: "Escuro",
};

type Props = { nome: string; email: string; ehDono: boolean };

export function Perfil({ nome, email, ehDono }: Props) {
  const [tema, setTema] = useState(lerTema);

  return (
    <>
      <h1>Perfil</h1>
      <section className="painel">
        <Nome atual={nome} />
        <p className="dica">Você entrou como {email}</p>
      </section>
      <fieldset className="painel temas">
        <legend>Tema</legend>
        {TEMAS.map((opcao) => (
          <label key={opcao}>
            <input
              type="radio"
              name="tema"
              checked={tema === opcao}
              onChange={() => {
                mudarTema(opcao);
                setTema(opcao);
              }}
            />
            {NOME_DO_TEMA[opcao]}
          </label>
        ))}
      </fieldset>
      <nav className="painel atalhos" aria-label="Mais opções">
        {ehDono && <Atalho href={endereco("convites")} texto="Convites" />}
        <Atalho href={endereco("ajuda")} texto="Como funciona" />
        <Atalho href="/privacidade.html" texto="Privacidade" />
      </nav>
      <Conta />
    </>
  );
}

function Atalho({ href, texto }: { href: string; texto: string }) {
  return (
    <a href={href}>
      {texto}
      <Icone nome="proximo" />
    </a>
  );
}

function Nome({ atual }: { atual: string }) {
  const [nome, setNome] = useState(atual);
  const [retorno, setRetorno] = useState<{ erro: boolean; texto: string } | null>(null);

  async function salvar(evento: SyntheticEvent) {
    evento.preventDefault();
    if (nome.trim() === "") {
      setRetorno({ erro: true, texto: "Escreva como quer ser chamado." });
      return;
    }
    const { error } = await login.updateUser({ name: nome.trim() });
    setRetorno(
      error
        ? { erro: true, texto: "Não foi possível salvar. Tente de novo." }
        : { erro: false, texto: "Nome salvo." },
    );
  }

  return (
    <form className="campo-e-botao" onSubmit={salvar}>
      <label htmlFor="nome">Nome</label>
      <div>
        <input
          id="nome"
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          maxLength={40}
          autoComplete="given-name"
        />
        <button type="submit">Salvar</button>
      </div>
      <p className={retorno?.erro ? "erro" : "dica"} aria-live="polite">
        {retorno?.texto}
      </p>
    </form>
  );
}

function Conta() {
  const [erro, setErro] = useState<string | null>(null);

  async function sair() {
    // Ao dar certo, useSession percebe a mudança e o App volta para a entrada.
    const { error } = await login.signOut();
    if (error) setErro("Não foi possível sair. Tente de novo.");
  }

  async function excluirConta() {
    const sim = await confirmar({
      titulo: "Excluir sua conta?",
      texto: "Todos os seus lançamentos são apagados. Isso não pode ser desfeito.",
      acao: "Excluir conta",
    });
    if (!sim) return;

    const { error } = await login.deleteUser();
    if (!error) {
      // Recarrega para não sobrar nada da conta na memória da página.
      location.assign("/");
    } else if (error.code === "SESSION_NOT_FRESH" || error.code === "SESSION_EXPIRED") {
      setErro("Por segurança, saia, entre de novo e repita a exclusão.");
    } else {
      setErro("Não foi possível excluir a conta. Tente de novo.");
    }
  }

  return (
    <div className="conta">
      <button type="button" onClick={sair}>
        Sair
      </button>
      <button type="button" className="perigo" onClick={excluirConta}>
        Excluir conta
      </button>
      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}
    </div>
  );
}
