import type { ReactNode } from "react";
import type { Estatisticas as Dados } from "../../src/resumo.ts";
import { somarMeses } from "../../src/mes.ts";
import { buscarResumo, buscarResumoDoMes } from "../api.ts";
import { formatarCentavos, formatarData, formatarMes } from "../formato.ts";
import { mesAtual, somarAnos } from "../mes.ts";
import { endereco, trocarPeriodo } from "../rota.ts";
import { useDados } from "../useDados.ts";
import { Carregando } from "./Carregando.tsx";
import { EssenciaisDoMes, GraficoEssenciais } from "./GraficoEssenciais.tsx";
import { GraficoMensal } from "./GraficoMensal.tsx";
import { SeletorPeriodo } from "./SeletorPeriodo.tsx";
import { Totais } from "./Totais.tsx";

/** O período é um ano (AAAA) ou um mês (AAAA-MM). */
export function Estatisticas({ periodo = mesAtual().slice(0, 4) }: { periodo?: string }) {
  const ano = periodo.slice(0, 4);
  const ehMes = periodo.length > 4;
  // Do ano atual, abre o mês de hoje. Dos outros, dezembro.
  const mes = ehMes ? periodo : ano === mesAtual().slice(0, 4) ? mesAtual() : `${ano}-12`;

  return (
    <>
      <h1>Estatísticas</h1>
      <nav className="opcoes" aria-label="Período">
        <a href={endereco("estatisticas", ano)} aria-current={ehMes ? undefined : "true"}>
          Ano
        </a>
        <a href={endereco("estatisticas", mes)} aria-current={ehMes ? "true" : undefined}>
          Mês
        </a>
      </nav>
      {ehMes ? <DoMes mes={mes} /> : <DoAno ano={ano} />}
    </>
  );
}

function DoAno({ ano }: { ano: string }) {
  const { dados, erro, carregando } = useDados(ano, buscarResumo);
  const mudar = (quantidade: number) => trocarPeriodo("estatisticas", somarAnos(ano, quantidade));

  return (
    <>
      <SeletorPeriodo
        titulo={ano}
        unidade="ano"
        onAnterior={() => mudar(-1)}
        onProximo={() => mudar(1)}
      />
      <Erro mensagem={erro} />
      {!dados && !erro && <Carregando />}
      {dados && (
        <div className="conteudo" inert={carregando}>
          {dados.meses.every((m) => m.quantidade === 0) ? (
            <p className="painel vazio">Nenhum lançamento em {dados.ano}.</p>
          ) : (
            <>
              {/* A key volta a leitura para o ano inteiro quando o ano muda. */}
              <GraficoMensal key={dados.ano} resumo={dados} />
              <Gastos dados={dados}>
                <GraficoEssenciais key={dados.ano} resumo={dados} />
              </Gastos>
            </>
          )}
        </div>
      )}
    </>
  );
}

function DoMes({ mes }: { mes: string }) {
  const { dados, erro, carregando } = useDados(mes, buscarResumoDoMes);
  const mudar = (quantidade: number) => trocarPeriodo("estatisticas", somarMeses(mes, quantidade));

  return (
    <>
      <SeletorPeriodo
        titulo={formatarMes(mes)}
        unidade="mês"
        onAnterior={() => mudar(-1)}
        onProximo={() => mudar(1)}
      />
      <Erro mensagem={erro} />
      {!dados && !erro && <Carregando />}
      {dados && (
        <div className="conteudo" inert={carregando}>
          {dados.quantidade === 0 ? (
            <p className="painel vazio">Nenhum lançamento em {formatarMes(dados.mes)}.</p>
          ) : (
            <>
              <Totais totais={dados.totais} />
              <Gastos dados={dados}>
                <EssenciaisDoMes resumo={dados} />
              </Gastos>
            </>
          )}
        </div>
      )}
    </>
  );
}

function Erro({ mensagem }: { mensagem: string | null }) {
  return (
    mensagem && (
      <p className="erro" role="alert">
        {mensagem}
      </p>
    )
  );
}

/** Os quadros iguais no ano e no mês. `children` é o de essenciais, que muda. */
function Gastos({ dados, children }: { dados: Dados; children: ReactNode }) {
  const { gastosPorCategoria, gastosPorPagamento, maioresGastos } = dados;
  if (gastosPorCategoria.length === 0) return null;
  return (
    <>
      <section className="painel">
        <h2>Gastos por categoria</h2>
        <Barras itens={gastosPorCategoria.map((g) => ({ ...g, nome: g.categoria }))} />
      </section>
      {children}
      <div className="lado-a-lado">
        <section className="painel">
          <h2>Gastos por forma de pagamento</h2>
          <Barras
            itens={gastosPorPagamento.map((g) => ({ ...g, nome: g.forma ?? "não informado" }))}
          />
        </section>
        <section className="painel">
          <h2>Maiores gastos</h2>
          <ol className="maiores">
            {maioresGastos.map((l) => (
              <li key={l.id}>
                <a href={endereco("inicio", l.data.slice(0, 7))}>
                  <span className="descricao">{l.descricao}</span>
                  <small>{formatarData(l.data)}</small>
                  <span className="valor">{formatarCentavos(l.valorCentavos)}</span>
                </a>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </>
  );
}

/** Barras deitadas, da maior para a menor, com quanto cada uma é do total. */
function Barras({ itens }: { itens: { nome: string; centavos: number }[] }) {
  const total = itens.reduce((soma, i) => soma + i.centavos, 0);
  return (
    <ul className="barras">
      {itens.map(({ nome, centavos }) => (
        <li key={nome}>
          <span className="nome">{nome}</span>
          <span className="valor">
            <small>{Math.round((centavos / total) * 100)}%</small> {formatarCentavos(centavos)}
          </span>
          <span className="barra" style={{ width: `${(centavos / itens[0]!.centavos) * 100}%` }} />
        </li>
      ))}
    </ul>
  );
}
