import { useEffect, useState } from "react";
import { buscarEu, cartoes as apiCartoes, reservas as apiReservas, SemConvite } from "./api.ts";
import { Carregando } from "./componentes/Carregando.tsx";
import { Cartoes } from "./componentes/Cartoes.tsx";
import { Categorias } from "./componentes/Categorias.tsx";
import { Convites } from "./componentes/Convites.tsx";
import { Estatisticas } from "./componentes/Estatisticas.tsx";
import { Faturas } from "./componentes/Faturas.tsx";
import { Inicio } from "./componentes/Inicio.tsx";
import { Menu } from "./componentes/Menu.tsx";
import { Meses } from "./componentes/Meses.tsx";
import { Notificacoes } from "./componentes/Notificacoes.tsx";
import { Perfil } from "./componentes/Perfil.tsx";
import { Reservas } from "./componentes/Reservas.tsx";
import { SolicitarAcesso } from "./componentes/SolicitarAcesso.tsx";
import { Tutorial } from "./componentes/Tutorial.tsx";
import { login } from "./login.ts";
import { endereco, useRota } from "./rota.ts";
import { useDados } from "./useDados.ts";

type Props = { nome: string; email: string };

/** O app de quem já entrou: o menu e a tela que o endereço pede. */
export function Painel({ nome, email }: Props) {
  const { tela, periodo } = useRota();
  const [ehDono, setEhDono] = useState(false);
  const [semConvite, setSemConvite] = useState(false);
  // Ficam aqui porque várias telas usam as mesmas listas.
  const { dados: cartoes, erro, recarregar } = useDados("cartoes", apiCartoes.listar);
  const reservas = useDados("reservas", apiReservas.listar);
  const objetivos = reservas.dados;

  useEffect(() => {
    // Se falhar por outro motivo, só não aparece o botão de convites.
    buscarEu()
      .then(({ dono }) => setEhDono(dono))
      .catch((e: unknown) => setSemConvite(e instanceof SemConvite));
  }, []);

  useEffect(() => {
    scrollTo(0, 0);
  }, [tela]);

  // Com erro, o aviso já está no alto da tela.
  const espera = (erroDaBusca: string | null) => !erroDaBusca && <Carregando />;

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
        return <Estatisticas periodo={periodo} />;
      case "faturas":
        return !cartoes ? espera(erro) : <Faturas periodo={periodo} cartoes={cartoes} />;
      case "cartoes":
        return !cartoes ? espera(erro) : <Cartoes cartoes={cartoes} onMudar={recarregar} />;
      case "reservas":
        return !objetivos ? (
          espera(reservas.erro)
        ) : (
          <Reservas objetivos={objetivos} onMudar={reservas.recarregar} />
        );
      case "categorias":
        return <Categorias />;
      case "convites":
        return ehDono ? <Convites /> : <p className="vazio">Só o dono do app gerencia os convites.</p>;
      case "ajuda":
        return <Tutorial textoFinal="Fechar" onTerminar={() => (location.hash = endereco("inicio"))} />;
      case "perfil":
        return <Perfil nome={nome} email={email} ehDono={ehDono} />;
    }
  }

  // Quem perdeu o convite ainda tem conta e sessão, mas não usa o app.
  if (semConvite) {
    return (
      <main className="entrar">
        <h1>Financeiro</h1>
        <SolicitarAcesso />
        <button type="button" onClick={() => login.signOut()}>
          Sair
        </button>
      </main>
    );
  }

  return (
    <div className="app">
      <header className={tela === "inicio" ? "topo" : "topo so-no-pc"}>
        <p>Financeiro</p>
        {tela === "inicio" && (
          <a
            className="ajuda"
            href={endereco("ajuda")}
            aria-label="Como funciona"
            title="Como funciona"
          >
            <span aria-hidden="true">?</span>
          </a>
        )}
        <Notificacoes />
      </header>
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
