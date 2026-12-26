import { useState } from "react";
import type { ResumoDoAno, ResumoDoMes } from "../../src/resumo.ts";
import { marcasDoEixo } from "../eixo.ts";
import { formatarCentavos, formatarCompacto, formatarMes, formatarNomeDoMes } from "../formato.ts";
import { endereco } from "../rota.ts";

/** Ganhos e gastos lado a lado, mês a mês. As barras são HTML, sem biblioteca. */
export function GraficoMensal({ resumo }: { resumo: ResumoDoAno }) {
  // Mês apontado com o mouse, o teclado ou o toque. Sem nenhum, mostra o ano.
  const [mes, setMes] = useState<ResumoDoMes | null>(null);
  const { ganhosCentavos, gastosCentavos, saldoCentavos } = (mes ?? resumo).totais;

  const marcas = marcasDoEixo(
    Math.max(...resumo.meses.flatMap((m) => [m.totais.ganhosCentavos, m.totais.gastosCentavos])),
  );
  const topo = marcas.at(-1)!;
  const altura = (centavos: number) => ({ height: `${(centavos / topo) * 100}%` });

  return (
    <section className="painel">
      <h2>Ganhos e gastos por mês</h2>
      {/* É a legenda e, ao mesmo tempo, a leitura dos valores. */}
      <dl className="leitura">
        <div>
          <dt>Período</dt>
          <dd>{mes ? formatarMes(mes.mes) : `${resumo.ano} inteiro`}</dd>
        </div>
        <div>
          <dt className="serie-ganhos">Ganhos</dt>
          <dd>{formatarCentavos(ganhosCentavos)}</dd>
        </div>
        <div>
          <dt className="serie-gastos">Gastos</dt>
          <dd>{formatarCentavos(gastosCentavos)}</dd>
        </div>
        <div>
          <dt>Saldo</dt>
          <dd>{formatarCentavos(saldoCentavos)}</dd>
        </div>
      </dl>
      <div className="grafico" onPointerLeave={() => setMes(null)}>
        <div className="eixo" aria-hidden="true">
          {marcas.map((marca) => (
            <span key={marca} style={{ bottom: `${(marca / topo) * 100}%` }}>
              {formatarCompacto(marca)}
            </span>
          ))}
        </div>
        <div className="colunas">
          {resumo.meses.map((m) => {
            const nome = formatarNomeDoMes(m.mes);
            return (
              <button
                key={m.mes}
                type="button"
                className={m === mes ? "coluna apontada" : "coluna"}
                aria-label={`${nome}: ganhos ${formatarCentavos(m.totais.ganhosCentavos)}, gastos ${formatarCentavos(m.totais.gastosCentavos)}`}
                onPointerEnter={() => setMes(m)}
                onFocus={() => setMes(m)}
                onBlur={() => setMes(null)}
                onClick={() => setMes(m)}
              >
                <span className="par">
                  <span className="barra-ganhos" style={altura(m.totais.ganhosCentavos)} />
                  <span className="barra-gastos" style={altura(m.totais.gastosCentavos)} />
                </span>
                <span className="rotulo">
                  {nome[0]}
                  <span>{nome.slice(1, 3)}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <p className="dica">
        Aponte ou toque em um mês para ver os valores, ou{" "}
        <a href={endereco("meses", resumo.ano)}>veja todos em números</a>.
      </p>
    </section>
  );
}
