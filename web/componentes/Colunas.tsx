import type { ResumoDoMes } from "../../src/resumo.ts";
import { marcasDoEixo } from "../eixo.ts";
import { formatarCentavos, formatarCompacto, formatarNomeDoMes } from "../formato.ts";

export type Serie = { nome: string; classe: string; valor: (mes: ResumoDoMes) => number };

type Props = {
  meses: ResumoDoMes[];
  series: Serie[];
  /** Uma série em cima da outra, em vez de lado a lado. */
  empilhado?: boolean;
  apontado: ResumoDoMes | null;
  onApontar: (mes: ResumoDoMes | null) => void;
};

/** As colunas de um gráfico mês a mês. São HTML, sem biblioteca. */
export function Colunas({ meses, series, empilhado = false, apontado, onApontar }: Props) {
  const alturaDoMes = (m: ResumoDoMes) => {
    const valores = series.map((s) => s.valor(m));
    return empilhado ? valores.reduce((a, b) => a + b, 0) : Math.max(...valores);
  };
  const marcas = marcasDoEixo(Math.max(...meses.map(alturaDoMes)));
  const topo = marcas.at(-1)!;

  return (
    <div className="grafico" onPointerLeave={() => onApontar(null)}>
      <div className="eixo" aria-hidden="true">
        {marcas.map((marca) => (
          <span key={marca} style={{ bottom: `${(marca / topo) * 100}%` }}>
            {formatarCompacto(marca)}
          </span>
        ))}
      </div>
      <div className="colunas">
        {meses.map((m) => {
          const nome = formatarNomeDoMes(m.mes);
          const valores = series.map((s) => `${s.nome} ${formatarCentavos(s.valor(m))}`);
          return (
            <button
              key={m.mes}
              type="button"
              className={m === apontado ? "coluna apontada" : "coluna"}
              aria-label={`${nome}: ${valores.join(", ")}`}
              onPointerEnter={() => onApontar(m)}
              onFocus={() => onApontar(m)}
              onBlur={() => onApontar(null)}
              onClick={() => onApontar(m)}
            >
              <span className={empilhado ? "pilha" : "par"}>
                {series
                  .filter((s) => s.valor(m) > 0)
                  .map((s) => (
                    <span
                      key={s.nome}
                      className={s.classe}
                      style={{ height: `${(s.valor(m) / topo) * 100}%` }}
                    />
                  ))}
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
  );
}
