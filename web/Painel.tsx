import { useEffect, useState } from "react";
import { buscarEu } from "./api.ts";
import { Convites } from "./componentes/Convites.tsx";
import { Estatisticas } from "./componentes/Estatisticas.tsx";
import { Inicio } from "./componentes/Inicio.tsx";
import { Menu } from "./componentes/Menu.tsx";
import { Meses } from "./componentes/Meses.tsx";
import { Perfil } from "./componentes/Perfil.tsx";
import { Tutorial } from "./componentes/Tutorial.tsx";
import { endereco, useRota } from "./rota.ts";

type Props = { nome: string; email: string };

/** O app de quem já entrou: o menu e a tela que o endereço pede. */
export function Painel({ nome, email }: Props) {
  const { tela, periodo } = useRota();
  const [ehDono, setEhDono] = useState(false);

  useEffect(() => {
    // Se falhar, só não aparece o botão de convites.
    buscarEu()
      .then(({ dono }) => setEhDono(dono))
      .catch(() => {});
  }, []);

  useEffect(() => {
    scrollTo(0, 0);
  }, [tela]);

  function conteudo() {
    switch (tela) {
      case "inicio":
        return <Inicio mes={periodo} />;
      case "meses":
        return <Meses ano={periodo} />;
      case "estatisticas":
        return <Estatisticas ano={periodo} />;
      case "convites":
        return ehDono ? <Convites /> : <p className="vazio">Só o dono do app gerencia os convites.</p>;
      case "ajuda":
        return <Tutorial textoFinal="Fechar" onTerminar={() => (location.hash = endereco("perfil"))} />;
      case "perfil":
        return <Perfil nome={nome} email={email} ehDono={ehDono} />;
    }
  }

  return (
    <div className="app">
      <Menu tela={tela} />
      <main>{conteudo()}</main>
    </div>
  );
}
