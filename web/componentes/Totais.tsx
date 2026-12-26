import type { Totais as TotaisDoMes } from "../../src/lancamentos.ts";
import { formatarCentavos } from "../formato.ts";

export function Totais({ totais }: { totais: TotaisDoMes }) {
  return (
    <dl className="totais">
      <div>
        <dt>Ganhos</dt>
        <dd className="ganho">{formatarCentavos(totais.ganhosCentavos)}</dd>
      </div>
      <div>
        <dt>Gastos</dt>
        <dd>{formatarCentavos(totais.gastosCentavos)}</dd>
      </div>
      <div>
        <dt>Saldo</dt>
        <dd className={totais.saldoCentavos < 0 ? "negativo" : undefined}>
          {formatarCentavos(totais.saldoCentavos)}
        </dd>
      </div>
    </dl>
  );
}
