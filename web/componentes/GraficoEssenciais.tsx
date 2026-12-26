import { useState } from "react";
import type { ResumoDoAno, ResumoDoMes } from "../../src/resumo.ts";
import { formatarCentavos, formatarMes } from "../formato.ts";
import { endereco } from "../rota.ts";
import { Colunas, type Serie } from "./Colunas.tsx";

// De baixo para cima na pilha, e na mesma ordem na legenda.
const SERIES: Serie[] = [
  { nome: "Essenciais", classe: "serie-essencial", valor: (m) => m.divisao.essencial },
  { nome: "Não essenciais", classe: "serie-nao-essencial", valor: (m) => m.divisao.naoEssencial },
  { nome: "Sem definição", classe: "serie-sem-definicao", valor: (m) => m.divisao.semDefinicao },
];

/** Gastos de cada mês, separados pelo que a pessoa considera essencial. */
export function GraficoEssenciais({ resumo }: { resumo: ResumoDoAno }) {
  const [mes, setMes] = useState<ResumoDoMes | null>(null);
  const { divisao } = mes ?? resumo;
  const valores = [divisao.essencial, divisao.naoEssencial, divisao.semDefinicao];
  const total = valores.reduce((a, b) => a + b, 0);

  return (
    <section className="painel">
      <h2>Essenciais e não essenciais</h2>
      <dl className="leitura">
        <div>
          <dt>Período</dt>
          <dd>{mes ? formatarMes(mes.mes) : `${resumo.ano} inteiro`}</dd>
        </div>
        {SERIES.map(({ nome, classe }, indice) => (
          <div key={nome}>
            <dt>
              <span className={`amostra ${classe}`} />
              {nome}
            </dt>
            <dd>
              {formatarCentavos(valores[indice]!)}{" "}
              {total > 0 && <small>{Math.round((valores[indice]! / total) * 100)}%</small>}
            </dd>
          </div>
        ))}
      </dl>
      <Colunas meses={resumo.meses} series={SERIES} empilhado apontado={mes} onApontar={setMes} />
      <p className="dica">
        <a href={endereco("categorias")}>Escolher o que é essencial</a>
      </p>
    </section>
  );
}
