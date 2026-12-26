import { useEffect, useState } from "react";
import { buscarEu, cartoes as apiCartoes, reservas as apiReservas } from "./api.ts";
import { Cartoes } from "./componentes/Cartoes.tsx";
import { Categorias } from "./componentes/Categorias.tsx";
import { Convites } from "./componentes/Convites.tsx";
import { Estatisticas } from "./componentes/Estatisticas.tsx";
import { Faturas } from "./componentes/Faturas.tsx";
import { Inicio } from "./componentes/Inicio.tsx";
import { Menu } from "./componentes/Menu.tsx";
import { Meses } from "./componentes/Meses.tsx";
import { Perfil } from "./componentes/Perfil.tsx";
import { Reservas } from "./componentes/Reservas.tsx";
import { Tutorial } from "./componentes/Tutorial.tsx";
import { endereco, useRota } from "./rota.ts";
import { useDados } from "./useDados.ts";

type Props = { nome: string; email: string };

/** O app de quem já entrou: o menu e a tela que o endereço pede. */
export function Painel({ nome, email }: Props) {
  const { tela, periodo } = useRota();
  const [ehDono, setEhDono] = useState(false);
  // Ficam aqui porque várias telas usam as mesmas listas.
  const { dados: cartoes, erro, recarregar } = useDados("cartoes", apiCartoes.listar);
  const reservas = useDados("reservas", apiReservas.listar);
  const objetivos = reservas.dados;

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
        return (
          <Inicio
            mes={periodo}
            cartoes={cartoes ?? []}
            objetivos={objetivos}
            onMudarReservas={reservas.recarregar}
          />
        );
      case "meses":
        return <Meses ano={periodo} />;
      case "estatisticas":
        return <Estatisticas ano={periodo} />;
      case "faturas":
        return cartoes && <Faturas periodo={periodo} cartoes={cartoes} />;
      case "cartoes":
        return cartoes && <Cartoes cartoes={cartoes} onMudar={recarregar} />;
      case "reservas":
        return objetivos && <Reservas objetivos={objetivos} onMudar={reservas.recarregar} />;
      case "categorias":
        return <Categorias />;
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
      <main>
        {erro && (
          <p className="erro" role="alert">
            Não foi possível carregar os cartões. {erro}
          </p>
        )}
        {reservas.erro && (
          <p className="erro" role="alert">
            Não foi possível carregar as reservas. {reservas.erro}
          </p>
        )}
        {conteudo()}
      </main>
    </div>
  );
}
