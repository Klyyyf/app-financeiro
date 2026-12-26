import type { Totais as TotaisDoMes } from "../../src/lancamentos.ts";
import { formatarCentavos } from "../formato.ts";

export function Totais({ totais }: { totais: TotaisDoMes }) {
  return (
    <dl className="totais painel">
      <div className="saldo">
        <dt>Saldo</dt>
        <dd className={totais.saldoCentavos < 0 ? "negativo" : undefined}>
          {formatarCentavos(totais.saldoCentavos)}
        </dd>
      </div>
      <div>
        <dt>Ganhos</dt>
        <dd className="ganho">{formatarCentavos(totais.ganhosCentavos)}</dd>
      </div>
      <div>
        <dt>Gastos</dt>
        <dd className="gasto">{formatarCentavos(totais.gastosCentavos)}</dd>
      </div>
      {totais.reservadoCentavos !== 0 && (
        <div>
          <dt>Reservado</dt>
          <dd>{formatarCentavos(totais.reservadoCentavos)}</dd>
        </div>
      )}
    </dl>
  );
}
