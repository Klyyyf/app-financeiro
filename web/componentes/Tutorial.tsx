import { useState } from "react";
import { dataDeHoje } from "../../src/dataDeHoje.ts";
import { lerLinha } from "../../src/lerLinha.ts";
import { formatarCentavos, formatarData } from "../formato.ts";

const PASSOS = [
  {
    titulo: "Um lançamento é uma linha",
    texto: "Comece pelo valor e diga com o que foi. Mude o exemplo para ver como o app entende.",
    exemplo: "35,90 ifood",
  },
  {
    titulo: "Data e pagamento são opcionais",
    texto:
      "Sem data, vale hoje. Use ontem, anteontem ou 15/12. Para o pagamento, escreva crédito, débito, pix, dinheiro, boleto ou vale.",
    exemplo: "120 mercado ontem crédito",
  },
  {
    titulo: "Ganhos começam com +",
    texto: "Sem o sinal, o lançamento é um gasto. Os totais do mês mostram quanto entrou, quanto saiu e o saldo.",
    exemplo: "+3000 salário",
  },
  {
    titulo: "Errou? É só corrigir",
    texto:
      "Na lista, o lápis corrige e a lixeira exclui. As setas trocam o mês, e o menu leva ao resumo do ano e aos gráficos.",
    exemplo: null,
  },
];

type Props = {
  textoFinal: string;
  onTerminar: () => void;
  erro?: string | null;
};

export function Tutorial({ textoFinal, onTerminar, erro }: Props) {
  const [indice, setIndice] = useState(0);
  const passo = PASSOS[indice]!;
  const ultimo = indice === PASSOS.length - 1;

  return (
    <section className="cartao painel" aria-label="Como funciona">
      <p className="dica">
        Passo {indice + 1} de {PASSOS.length}
      </p>
      <div aria-live="polite">
        <h1>{passo.titulo}</h1>
        <p>{passo.texto}</p>
      </div>
      {/* A key recria o campo a cada passo, já com o novo exemplo. */}
      {passo.exemplo && <Experimento key={indice} exemplo={passo.exemplo} />}
      <div className="acoes">
        {indice > 0 && (
          <button type="button" onClick={() => setIndice(indice - 1)}>
            Voltar
          </button>
        )}
        <button
          type="button"
          className="principal"
          onClick={() => (ultimo ? onTerminar() : setIndice(indice + 1))}
        >
          {ultimo ? textoFinal : "Continuar"}
        </button>
        {!ultimo && (
          <button type="button" className="discreto" onClick={onTerminar}>
            Pular
          </button>
        )}
      </div>
      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}
    </section>
  );
}

/** Usa a mesma leitura do servidor, então mostra o resultado real sem salvar. */
function Experimento({ exemplo }: { exemplo: string }) {
  const [linha, setLinha] = useState(exemplo);
  const resultado = lerLinha(linha, dataDeHoje());

  return (
    <div className="experimento">
      <label>
        Experimente (nada será salvo)
        <input value={linha} onChange={(e) => setLinha(e.target.value)} autoComplete="off" />
      </label>
      {resultado.ok ? (
        <dl>
          <div>
            <dt>Tipo</dt>
            <dd>{resultado.lancamento.tipo}</dd>
          </div>
          <div>
            <dt>Valor</dt>
            <dd>{formatarCentavos(resultado.lancamento.valorCentavos)}</dd>
          </div>
          <div>
            <dt>Descrição</dt>
            <dd>{resultado.lancamento.descricao}</dd>
          </div>
          <div>
            <dt>Data</dt>
            <dd>{formatarData(resultado.lancamento.data)}</dd>
          </div>
          <div>
            <dt>Pagamento</dt>
            <dd>{resultado.lancamento.formaPagamento ?? "não informado"}</dd>
          </div>
        </dl>
      ) : (
        <p className="erro">{resultado.erro}</p>
      )}
    </div>
  );
}
