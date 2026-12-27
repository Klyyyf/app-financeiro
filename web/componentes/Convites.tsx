import { type SyntheticEvent, useEffect, useState } from "react";
import type { Convidado } from "../../src/convidados.ts";
import { convites, mensagemDe } from "../api.ts";
import { endereco } from "../rota.ts";
import { confirmar } from "./Confirmacao.tsx";
import { Icone } from "./Icone.tsx";

export function Convites() {
  const [lista, setLista] = useState<Convidado[] | null>(null);
  const [novo, setNovo] = useState("");
  const [erro, setErro] = useState<string | null>(null);

  async function recarregar() {
    try {
      setLista(await convites.listar());
      setErro(null);
    } catch (e) {
      setErro(mensagemDe(e));
    }
  }

  useEffect(() => {
    void recarregar();
  }, []);

  async function adicionar(evento: SyntheticEvent) {
    evento.preventDefault();
    try {
      await convites.adicionar(novo);
      setNovo("");
      await recarregar();
    } catch (e) {
      setErro(mensagemDe(e));
    }
  }

  return (
    <section className="convites">
      <a className="voltar" href={endereco("perfil")}>
        <Icone nome="anterior" />
        Perfil
      </a>
      <h1>Convites</h1>
      <p className="dica">
        Só entra no app quem está nesta lista, usando a conta Google desse e-mail. O app não envia
        o convite: mande o endereço do site para a pessoa.
      </p>
      <form className="campo-e-botao painel" onSubmit={adicionar}>
        <label htmlFor="convite">E-mail do convidado</label>
        <div>
          <input
            id="convite"
            type="email"
            value={novo}
            onChange={(e) => setNovo(e.target.value)}
            placeholder="nome@gmail.com"
            autoComplete="off"
            required
            autoFocus
          />
          <button type="submit">Convidar</button>
        </div>
      </form>
      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}
      {lista?.length === 0 && <p className="vazio">Ninguém foi convidado ainda.</p>}
      {lista && lista.length > 0 && (
        <ul className="lista painel">
          {lista.map((convidado) => (
            <Item key={convidado.id} convidado={convidado} onMudar={recarregar} />
          ))}
        </ul>
      )}
    </section>
  );
}

function Item({ convidado, onMudar }: { convidado: Convidado; onMudar: () => Promise<void> }) {
  const { id, email, entrou } = convidado;
  // null quando não está editando.
  const [edicao, setEdicao] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  async function tentar(acao: () => Promise<unknown>) {
    try {
      await acao();
      setErro(null);
      setEdicao(null);
      await onMudar();
    } catch (e) {
      setErro(mensagemDe(e));
    }
  }

  async function remover() {
    const sim = await confirmar({
      titulo: entrou ? "Remover o acesso?" : "Remover o convite?",
      texto: entrou
        ? `${email} perde o acesso, mas os dados dessa pessoa continuam guardados.`
        : `${email} não vai mais poder entrar.`,
      acao: "Remover",
    });
    if (sim) await tentar(() => convites.remover(id));
  }

  return (
    <li>
      {edicao === null ? (
        <div className="convidado">
          <span className="descricao">
            {email} <small>{entrou ? "já entrou" : "ainda não entrou"}</small>
          </span>
          <span className="acoes">
            <button type="button" aria-label={`Editar ${email}`} onClick={() => setEdicao(email)}>
              Editar
            </button>
            <button type="button" aria-label={`Remover ${email}`} onClick={remover}>
              Remover
            </button>
          </span>
        </div>
      ) : (
        <form
          className="convidado"
          onSubmit={(evento) => {
            evento.preventDefault();
            void tentar(() => convites.editar(id, edicao));
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") setEdicao(null);
          }}
        >
          <input
            type="email"
            aria-label="Novo e-mail"
            value={edicao}
            onChange={(e) => setEdicao(e.target.value)}
            required
            autoFocus
          />
          <span className="acoes">
            <button type="submit">Salvar</button>
            <button type="button" onClick={() => setEdicao(null)}>
              Cancelar
            </button>
          </span>
        </form>
      )}
      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}
    </li>
  );
}
