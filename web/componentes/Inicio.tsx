import type { Cartao } from "../../src/cartoes.ts";
import { somarMeses } from "../../src/mes.ts";
import { listarMes } from "../api.ts";
import { formatarMes } from "../formato.ts";
import { mesAtual } from "../mes.ts";
import { endereco, trocarPeriodo } from "../rota.ts";
import { useDados } from "../useDados.ts";
import { Lista } from "./Lista.tsx";
import { NovaLinha } from "./NovaLinha.tsx";
import { SeletorPeriodo } from "./SeletorPeriodo.tsx";
import { Totais } from "./Totais.tsx";

export function Inicio({ mes = mesAtual(), cartoes }: { mes?: string; cartoes: Cartao[] }) {
  const { dados, erro, carregando, recarregar } = useDados(mes, listarMes);
  const mudarMes = (quantidade: number) => trocarPeriodo("inicio", somarMeses(mes, quantidade));

  return (
    <>
      <h1 className="so-leitor">Início</h1>
      <NovaLinha
        cartoes={cartoes}
        onSalvar={(salvo) => {
          // Mostra o mês do lançamento, que pode não ser o que está aberto.
          const mesDoSalvo = salvo.data.slice(0, 7);
          if (mesDoSalvo === mes) recarregar();
          else location.hash = endereco("inicio", mesDoSalvo);
        }}
      />
      <SeletorPeriodo
        titulo={formatarMes(mes)}
        unidade="mês"
        onAnterior={() => mudarMes(-1)}
        onProximo={() => mudarMes(1)}
      />
      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}
      {dados && (
        // inert impede mexer na lista do mês anterior enquanto a nova não chega.
        <div className="conteudo" inert={carregando}>
          <Totais totais={dados.totais} />
          <Lista lancamentos={dados.lancamentos} cartoes={cartoes} onMudar={recarregar} />
        </div>
      )}
    </>
  );
}
