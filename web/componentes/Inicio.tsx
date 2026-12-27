import { useState } from "react";
import type { Cartao } from "../../src/cartoes.ts";
import { somarMeses } from "../../src/mes.ts";
import type { Objetivo } from "../../src/reservas.ts";
import { categorias, listarMes } from "../api.ts";
import { contarFiltros, filtrar, SEM_FILTRO } from "../filtro.ts";
import { formatarCentavos, formatarMes } from "../formato.ts";
import { mesAtual } from "../mes.ts";
import { endereco, trocarPeriodo } from "../rota.ts";
import { useDados } from "../useDados.ts";
import { Carregando } from "./Carregando.tsx";
import { Filtros } from "./Filtros.tsx";
import { Icone } from "./Icone.tsx";
import { Lista } from "./Lista.tsx";
import { NovaLinha } from "./NovaLinha.tsx";
import { SeletorPeriodo } from "./SeletorPeriodo.tsx";
import { Totais } from "./Totais.tsx";

type Props = {
  mes?: string;
  cartoes: Cartao[];
  /** Null enquanto carrega. */
  objetivos: Objetivo[] | null;
  onMudarReservas: () => void;
};

export function Inicio({ mes = mesAtual(), cartoes, objetivos, onMudarReservas }: Props) {
  const { dados, erro, carregando, recarregar } = useDados(mes, listarMes);
  const { dados: essenciais } = useDados("categorias", categorias.listar);
  // Continua valendo ao trocar de mês, para comparar um com o outro.
  const [filtro, setFiltro] = useState(SEM_FILTRO);
  const achados = filtrar(dados?.lancamentos ?? [], filtro, essenciais);
  const mudarMes = (quantidade: number) => trocarPeriodo("inicio", somarMeses(mes, quantidade));

  function mudou() {
    recarregar();
    onMudarReservas();
  }

  return (
    <>
      <h1 className="so-leitor">Início</h1>
      {/* Nas telas largas viram duas colunas. Nas outras, uma coisa embaixo da outra. */}
      <div className="inicio">
        <div className="inicio-resumo">
          <NovaLinha
            cartoes={cartoes}
            objetivos={objetivos}
            onSalvar={(salvo) => {
              // Mostra o mês do lançamento, que pode não ser o que está aberto.
              const mesDoSalvo = salvo.data.slice(0, 7);
              if (mesDoSalvo === mes) recarregar();
              else location.hash = endereco("inicio", mesDoSalvo);
              onMudarReservas();
            }}
          />
          <SeletorPeriodo
            titulo={formatarMes(mes)}
            unidade="mês"
            onAnterior={() => mudarMes(-1)}
            onProximo={() => mudarMes(1)}
          />
          {erro && (
            <p className="erro" role="alert">
              {erro}
            </p>
          )}
          {dados && (
            <div className="conteudo" inert={carregando}>
              <Totais totais={dados.totais} />
              {objetivos && <AtalhoReservas objetivos={objetivos} />}
            </div>
          )}
        </div>
        <div className="inicio-lista">
          {!dados && !erro && <Carregando />}
          {dados && (
            // inert impede mexer na lista do mês anterior enquanto a nova não chega.
            <div className="conteudo" inert={carregando}>
              {dados.lancamentos.length > 0 && (
                <Filtros
                  filtro={filtro}
                  achados={achados}
                  comEssenciais={essenciais !== null}
                  onMudar={setFiltro}
                />
              )}
              <Lista
                lancamentos={achados}
                cartoes={cartoes}
                objetivos={objetivos ?? []}
                vazio={
                  dados.lancamentos.length > 0 && contarFiltros(filtro) > 0
                    ? "Nada neste mês com esses filtros."
                    : undefined
                }
                onMudar={mudou}
              />
            </div>
          )}
        </div>
      </div>
    </>
  );
}

function AtalhoReservas({ objetivos }: { objetivos: Objetivo[] }) {
  const total = objetivos.reduce((soma, o) => soma + o.saldoCentavos, 0);
  return (
    <a className="atalho-reservas painel" href={endereco("reservas")}>
      <span>Reservas</span>
      <span className="valor">{formatarCentavos(total)}</span>
      <Icone nome="proximo" />
    </a>
  );
}
