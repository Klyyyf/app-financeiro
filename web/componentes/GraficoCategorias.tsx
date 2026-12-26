import { useState } from "react";
import type { ResumoDoAno, ResumoDoMes } from "../../src/resumo.ts";
import { formatarCentavos, formatarMes } from "../formato.ts";
import { Colunas, type Serie } from "./Colunas.tsx";

// De baixo para cima na pilha, e na mesma ordem na legenda.
const SERIES = [
  { nome: "Essenciais", classe: "serie-essencial", valor: (m) => m.categorias.essencial },
  { nome: "Não essenciais", classe: "serie-nao-essencial", valor: (m) => m.categorias.naoEssencial },
  { nome: "Sem categoria", classe: "serie-sem-categoria", valor: (m) => m.categorias.semCategoria },
] satisfies Serie[];

/** Gastos de cada mês, empilhados por categoria. */
export function GraficoCategorias({ resumo }: { resumo: ResumoDoAno }) {
  const [mes, setMes] = useState<ResumoDoMes | null>(null);
  const { essencial, naoEssencial, semCategoria } = resumo.categorias;

  if (essencial + naoEssencial === 0) {
    return (
      <section className="painel">
        <h2>Essenciais e não essenciais</h2>
        <p className="vazio">
          Toque em “categoria” ao lado de um gasto, na lista do mês, para ver aqui quanto vai para
          cada tipo.
        </p>
      </section>
    );
  }

  const { categorias } = mes ?? resumo;
  const valores = [categorias.essencial, categorias.naoEssencial, categorias.semCategoria];
  const total = valores.reduce((a, b) => a + b, 0);
  return (
    <section className="painel">
      <h2>Essenciais e não essenciais</h2>
      <dl className="leitura">
        <div>
          <dt>Período</dt>
          <dd>{mes ? formatarMes(mes.mes) : `${resumo.ano} inteiro`}</dd>
        </div>
        {SERIES.map(({ nome, classe }, indice) =>
          // Sem categoria só interessa se houver algum no ano.
          classe === "serie-sem-categoria" && semCategoria === 0 ? null : (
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
          ),
        )}
      </dl>
      <Colunas meses={resumo.meses} series={SERIES} empilhado apontado={mes} onApontar={setMes} />
    </section>
  );
}
