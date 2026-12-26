import { useState } from "react";
import { CATEGORIAS, type Categoria } from "../../src/categorias.ts";
import { categorias as api, mensagemDe } from "../api.ts";
import { endereco } from "../rota.ts";
import { useDados } from "../useDados.ts";
import { Icone } from "./Icone.tsx";

/** Onde a pessoa diz quais categorias são essenciais para ela. */
export function Categorias() {
  const { dados, erro, recarregar } = useDados("categorias", api.listar);
  const [erroAoSalvar, setErroAoSalvar] = useState<string | null>(null);

  async function definir(categoria: Categoria, valor: string) {
    try {
      await api.definir(categoria, valor === "" ? null : valor === "sim");
      setErroAoSalvar(null);
      recarregar();
    } catch (e) {
      setErroAoSalvar(mensagemDe(e));
    }
  }

  return (
    <>
      <a className="voltar" href={endereco("estatisticas")}>
        <Icone nome="anterior" />
        Estatísticas
      </a>
      <h1>Categorias</h1>
      <p className="dica">
        Diga o que é essencial para você. Isso muda o gráfico e o filtro de essenciais, inclusive nos
        meses passados.
      </p>
      {(erro ?? erroAoSalvar) && (
        <p className="erro" role="alert">
          {erro ?? erroAoSalvar}
        </p>
      )}
      {dados && (
        <ul className="lista painel">
          {CATEGORIAS.map((categoria) => (
            <li key={categoria}>
              <label className="definicao">
                {categoria}
                <select
                  value={dados[categoria] === null ? "" : dados[categoria] ? "sim" : "nao"}
                  onChange={(e) => definir(categoria, e.target.value)}
                >
                  <option value="sim">essencial</option>
                  <option value="nao">não essencial</option>
                  <option value="">sem definição</option>
                </select>
              </label>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
