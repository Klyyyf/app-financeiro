import { useState } from "react";
import type { Cartao } from "../../src/cartoes.ts";
import { dataDeHoje } from "../../src/dataDeHoje.ts";
import { dataDaVirada } from "../../src/faturas.ts";
import { ehReserva, lerLinha } from "../../src/lerLinha.ts";
import { parcelar } from "../../src/parcelar.ts";
import { formatarCentavos, formatarData } from "../formato.ts";

/** Cartão de mentira, para o exemplo funcionar antes de a pessoa cadastrar um. */
const CARTAO_DE_EXEMPLO: Cartao = {
  id: 1,
  nome: "nubank",
  diaVirada: 5,
  diaVencimento: 12,
  principal: true,
};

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
    titulo: "Parcelas e cartões",
    texto:
      "Escreva o valor total e o número de parcelas, como 10x. Sem isso, vale 1x. Em Faturas, cadastre seus cartões e escreva o nome depois de crédito. Neste exemplo, a fatura do nubank vira no dia 5.",
    exemplo: "1200 notebook 10x crédito nubank",
    cartoes: [CARTAO_DE_EXEMPLO],
  },
  {
    titulo: "Ganhos começam com +",
    texto: "Sem o sinal, o lançamento é um gasto. Os totais do mês mostram quanto entrou, quanto saiu e o saldo.",
    exemplo: "+3000 salário",
  },
  {
    titulo: "Categorias e reservas",
    texto:
      "O app escolhe a categoria de cada gasto pela descrição. Se errar, toque nela na lista e escolha outra: ele aprende para a próxima. Para guardar dinheiro do saldo, escreva reserva e o objetivo. Se ele acabou de chegar, comece com +. Para usar o que guardou, escreva retirada.",
    exemplo: "200 reserva viagem",
  },
  {
    titulo: "Errou? É só corrigir",
    texto:
      "Na lista, o lápis corrige e a lixeira exclui. As setas trocam o mês, e o menu leva ao resumo do ano e aos gráficos. Para rever isto, toque no ? do Início.",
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
      {passo.exemplo && <Experimento key={indice} exemplo={passo.exemplo} cartoes={passo.cartoes} />}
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
function Experimento({ exemplo, cartoes }: { exemplo: string; cartoes?: Cartao[] }) {
  const [linha, setLinha] = useState(exemplo);
  const resultado = lerLinha(linha, dataDeHoje(), cartoes);
  const parcelas = resultado.ok ? parcelar(resultado.lancamento, resultado.parcelas) : [];
  const reserva = resultado.ok && ehReserva(resultado.lancamento);
  const cartao = cartoes?.find((c) => resultado.ok && c.id === resultado.lancamento.cartaoId);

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
            <dd>
              {resultado.lancamento.tipo}
              {resultado.lancamento.recebido && ", sem mexer no saldo"}
            </dd>
          </div>
          <div>
            <dt>Valor</dt>
            <dd>{formatarCentavos(resultado.lancamento.valorCentavos)}</dd>
          </div>
          <div>
            <dt>{reserva ? "Objetivo" : "Descrição"}</dt>
            <dd>{resultado.lancamento.descricao}</dd>
          </div>
          <div>
            <dt>Data</dt>
            <dd>{formatarData(resultado.lancamento.data)}</dd>
          </div>
          {!reserva && (
            <div>
              <dt>Pagamento</dt>
              <dd>{resultado.lancamento.formaPagamento ?? "não informado"}</dd>
            </div>
          )}
          {resultado.lancamento.categoria && (
            <div>
              <dt>Categoria</dt>
              <dd>{resultado.lancamento.categoria}</dd>
            </div>
          )}
          {parcelas.length > 1 && (
            <div>
              <dt>Parcelas</dt>
              <dd>
                {parcelas.length}x de {formatarCentavos(parcelas[1]!.valorCentavos)}
              </dd>
            </div>
          )}
          {cartao && resultado.lancamento.fatura && (
            <div>
              <dt>Fatura</dt>
              <dd>
                {cartao.nome}, vira em{" "}
                {formatarData(dataDaVirada(resultado.lancamento.fatura, cartao))}
              </dd>
            </div>
          )}
        </dl>
      ) : (
        <p className="erro">{resultado.erro}</p>
      )}
    </div>
  );
}
