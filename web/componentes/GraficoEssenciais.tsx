import { useState } from "react";
import type { Divisao, EstatisticasDoMes, ResumoDoAno, ResumoDoMes } from "../../src/resumo.ts";
import { formatarCentavos, formatarMes } from "../formato.ts";
import { endereco } from "../rota.ts";
import { Colunas, type Serie } from "./Colunas.tsx";

// De baixo para cima na pilha, e na mesma ordem na legenda.
const PARTES: { nome: string; classe: string; parte: keyof Divisao }[] = [
  { nome: "Essenciais", classe: "serie-essencial", parte: "essencial" },
  { nome: "Não essenciais", classe: "serie-nao-essencial", parte: "naoEssencial" },
  { nome: "Sem definição", classe: "serie-sem-definicao", parte: "semDefinicao" },
];
const SERIES: Serie[] = PARTES.map(({ nome, classe, parte }) => ({
  nome,
  classe,
  valor: (m) => m.divisao[parte],
}));

/** Gastos de cada mês, separados pelo que a pessoa considera essencial. */
export function GraficoEssenciais({ resumo }: { resumo: ResumoDoAno }) {
  const [mes, setMes] = useState<ResumoDoMes | null>(null);

  return (
    <section className="painel">
      <h2>Essenciais e não essenciais</h2>
      <Leitura
        periodo={mes ? formatarMes(mes.mes) : `${resumo.ano} inteiro`}
        divisao={(mes ?? resumo).divisao}
      />
      <Colunas meses={resumo.meses} series={SERIES} empilhado apontado={mes} onApontar={setMes} />
      <Escolher />
    </section>
  );
}

/** Os gastos de um mês só, numa faixa dividida. */
export function EssenciaisDoMes({ resumo: { divisao } }: { resumo: EstatisticasDoMes }) {
  return (
    <section className="painel">
      <h2>Essenciais e não essenciais</h2>
      <Leitura divisao={divisao} />
      {/* Os valores já estão escritos acima. */}
      <div className="faixa" aria-hidden="true">
        {PARTES.filter(({ parte }) => divisao[parte] > 0).map(({ parte, classe }) => (
          <span key={parte} className={classe} style={{ flexGrow: divisao[parte] }} />
        ))}
      </div>
      <Escolher />
    </section>
  );
}

/** A legenda, já com o valor e a porcentagem de cada parte. */
function Leitura({ periodo, divisao }: { periodo?: string; divisao: Divisao }) {
  const total = divisao.essencial + divisao.naoEssencial + divisao.semDefinicao;
  return (
    <dl className="leitura">
      {periodo && (
        <div>
          <dt>Período</dt>
          <dd>{periodo}</dd>
        </div>
      )}
      {PARTES.map(({ nome, classe, parte }) => (
        <div key={parte}>
          <dt>
            <span className={`amostra ${classe}`} />
            {nome}
          </dt>
          <dd>
            {formatarCentavos(divisao[parte])}{" "}
            {total > 0 && <small>{Math.round((divisao[parte] / total) * 100)}%</small>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function Escolher() {
  return (
    <p className="dica">
      <a href={endereco("categorias")}>Escolher o que é essencial</a>
    </p>
  );
}
