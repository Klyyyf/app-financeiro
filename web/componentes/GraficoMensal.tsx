import { useState } from "react";
import type { ResumoDoAno, ResumoDoMes } from "../../src/resumo.ts";
import { formatarCentavos, formatarMes } from "../formato.ts";
import { endereco } from "../rota.ts";
import { Colunas, type Serie } from "./Colunas.tsx";

const SERIES: Serie[] = [
  { nome: "ganhos", classe: "serie-ganhos", valor: (m) => m.totais.ganhosCentavos },
  { nome: "gastos", classe: "serie-gastos", valor: (m) => m.totais.gastosCentavos },
];

/** Ganhos e gastos lado a lado, mês a mês. */
export function GraficoMensal({ resumo }: { resumo: ResumoDoAno }) {
  // Mês apontado com o mouse, o teclado ou o toque. Sem nenhum, mostra o ano.
  const [mes, setMes] = useState<ResumoDoMes | null>(null);
  const { ganhosCentavos, gastosCentavos, reservadoCentavos, saldoCentavos } = (mes ?? resumo).totais;
  const temReserva = resumo.meses.some((m) => m.totais.reservadoCentavos !== 0);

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
          <dt>
            <span className="amostra serie-ganhos" />
            Ganhos
          </dt>
          <dd>{formatarCentavos(ganhosCentavos)}</dd>
        </div>
        <div>
          <dt>
            <span className="amostra serie-gastos" />
            Gastos
          </dt>
          <dd>{formatarCentavos(gastosCentavos)}</dd>
        </div>
        {temReserva && (
          <div>
            <dt>Reservado</dt>
            <dd>{formatarCentavos(reservadoCentavos)}</dd>
          </div>
        )}
        <div>
          <dt>Saldo</dt>
          <dd>{formatarCentavos(saldoCentavos)}</dd>
        </div>
      </dl>
      <Colunas meses={resumo.meses} series={SERIES} apontado={mes} onApontar={setMes} />
      <p className="dica">
        Aponte ou toque em um mês para ver os valores, ou{" "}
        <a href={endereco("meses", resumo.ano)}>veja todos em números</a>.
      </p>
    </section>
  );
}
