import type { ResumoDoAno } from "../../src/resumo.ts";
import { buscarResumo } from "../api.ts";
import { formatarCentavos, formatarData } from "../formato.ts";
import { mesAtual, somarAnos } from "../mes.ts";
import { endereco, trocarPeriodo } from "../rota.ts";
import { useDados } from "../useDados.ts";
import { GraficoEssenciais } from "./GraficoEssenciais.tsx";
import { GraficoMensal } from "./GraficoMensal.tsx";
import { SeletorPeriodo } from "./SeletorPeriodo.tsx";

export function Estatisticas({ ano = mesAtual().slice(0, 4) }: { ano?: string }) {
  const { dados, erro, carregando } = useDados(ano, buscarResumo);

  return (
    <>
      <h1>Estatísticas</h1>
      <SeletorPeriodo
        titulo={ano}
        unidade="ano"
        onAnterior={() => trocarPeriodo("estatisticas", somarAnos(ano, -1))}
        onProximo={() => trocarPeriodo("estatisticas", somarAnos(ano, 1))}
      />
      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}
      {dados && (
        <div className="conteudo" inert={carregando}>
          {dados.meses.every((m) => m.quantidade === 0) ? (
            <p className="painel vazio">Nenhum lançamento em {dados.ano}.</p>
          ) : (
            <Graficos resumo={dados} />
          )}
        </div>
      )}
    </>
  );
}

function Graficos({ resumo }: { resumo: ResumoDoAno }) {
  const { gastosPorCategoria, gastosPorPagamento, maioresGastos } = resumo;
  return (
    <>
      {/* A key volta a leitura para o ano inteiro quando o ano muda. */}
      <GraficoMensal key={resumo.ano} resumo={resumo} />
      {gastosPorCategoria.length > 0 && (
        <>
          <section className="painel">
            <h2>Gastos por categoria</h2>
            <Barras itens={gastosPorCategoria.map((g) => ({ ...g, nome: g.categoria }))} />
          </section>
          <GraficoEssenciais key={`e${resumo.ano}`} resumo={resumo} />
        </>
      )}
      {gastosPorPagamento.length > 0 && (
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
      )}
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
