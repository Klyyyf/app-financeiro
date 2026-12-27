import type { ResumoDoMes } from "../../src/resumo.ts";
import { buscarResumo } from "../api.ts";
import { formatarCentavos, formatarNomeDoMes } from "../formato.ts";
import { mesAtual, somarAnos } from "../mes.ts";
import { endereco, trocarPeriodo } from "../rota.ts";
import { useDados } from "../useDados.ts";
import { Carregando } from "./Carregando.tsx";
import { SeletorPeriodo } from "./SeletorPeriodo.tsx";
import { Totais } from "./Totais.tsx";

export function Meses({ ano = mesAtual().slice(0, 4) }: { ano?: string }) {
  const { dados, erro, carregando } = useDados(ano, buscarResumo);

  return (
    <>
      <h1>Meses</h1>
      <SeletorPeriodo
        titulo={ano}
        unidade="ano"
        onAnterior={() => trocarPeriodo("meses", somarAnos(ano, -1))}
        onProximo={() => trocarPeriodo("meses", somarAnos(ano, 1))}
      />
      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}
      {!dados && !erro && <Carregando />}
      {dados && (
        <div className="conteudo" inert={carregando}>
          <Totais totais={dados.totais} />
          <ul className="lista meses painel">
            {dados.meses.map((resumo) => (
              <Mes key={resumo.mes} resumo={resumo} />
            ))}
          </ul>
        </div>
      )}
    </>
  );
}

function Mes({ resumo: { mes, quantidade, totais } }: { resumo: ResumoDoMes }) {
  return (
    <li>
      <a
        href={endereco("inicio", mes)}
        className={quantidade === 0 ? "sem-nada" : undefined}
        aria-current={mes === mesAtual() ? "date" : undefined}
      >
        <span className="nome">{formatarNomeDoMes(mes)}</span>
        {quantidade === 0 ? (
          <span className="vazio">sem lançamentos</span>
        ) : (
          <>
            <span className="detalhe">
              <small>Ganhos</small> {formatarCentavos(totais.ganhosCentavos)}
            </span>
            <span className="detalhe">
              <small>Gastos</small> {formatarCentavos(totais.gastosCentavos)}
            </span>
            {totais.reservadoCentavos !== 0 && (
              <span className="detalhe reservado">
                <small>Reservado</small> {formatarCentavos(totais.reservadoCentavos)}
              </span>
            )}
            <span className={totais.saldoCentavos < 0 ? "valor negativo" : "valor"}>
              <small>Saldo</small> {formatarCentavos(totais.saldoCentavos)}
            </span>
          </>
        )}
      </a>
    </li>
  );
}
