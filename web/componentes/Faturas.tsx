import type { Cartao } from "../../src/cartoes.ts";
import { dataDeHoje } from "../../src/dataDeHoje.ts";
import { dataDaVirada, dataDoVencimento, faturaDaCompra } from "../../src/faturas.ts";
import { mesesEntre, somarMeses } from "../../src/mes.ts";
import { buscarFatura } from "../api.ts";
import { formatarCentavos, formatarData } from "../formato.ts";
import { endereco, trocarPeriodo } from "../rota.ts";
import { useDados } from "../useDados.ts";
import { Carregando } from "./Carregando.tsx";
import { Lista } from "./Lista.tsx";
import { SeletorPeriodo } from "./SeletorPeriodo.tsx";

type Props = {
  cartoes: Cartao[];
  /** "3" ou "3/2027-01": o cartão e a fatura. */
  periodo?: string;
};

export function Faturas({ cartoes, periodo = "" }: Props) {
  const [id, fatura] = periodo.split("/");
  const cartao = cartoes.find((c) => c.id === Number(id)) ?? cartoes.find((c) => c.principal);

  if (!cartao) {
    return (
      <>
        <h1>Faturas</h1>
        <div className="painel">
          <p>
            Cadastre seus cartões para ver em qual fatura fica cada compra no crédito. Só precisa
            de um nome e do dia em que a fatura vira.
          </p>
          <a className="botao principal" href={endereco("cartoes")}>
            Cadastrar cartão
          </a>
        </div>
      </>
    );
  }

  const aberta = faturaDaCompra(dataDeHoje(), cartao);
  return (
    <>
      <h1>Faturas</h1>
      <nav className="opcoes" aria-label="Cartões">
        {cartoes.map((c) => (
          <a
            key={c.id}
            href={endereco("faturas", String(c.id))}
            aria-current={c.id === cartao.id ? "true" : undefined}
          >
            {c.nome}
          </a>
        ))}
        <a className="gerenciar" href={endereco("cartoes")}>
          Gerenciar
        </a>
      </nav>
      <Fatura cartao={cartao} fatura={fatura ?? aberta} aberta={aberta} cartoes={cartoes} />
    </>
  );
}

type FaturaProps = { cartao: Cartao; fatura: string; aberta: string; cartoes: Cartao[] };

function Fatura({ cartao, fatura, aberta, cartoes }: FaturaProps) {
  const { id } = cartao;
  const { dados, erro, carregando, recarregar } = useDados(`${id}/${fatura}`, buscarFatura);
  const ir = (quantidade: number) =>
    trocarPeriodo("faturas", `${id}/${somarMeses(fatura, quantidade)}`);

  const distancia = mesesEntre(aberta, fatura);
  const situacao = distancia === 0 ? "aberta" : distancia < 0 ? "fechada" : "futura";
  const vencimento = dataDoVencimento(fatura, cartao);

  return (
    <>
      <SeletorPeriodo
        titulo={`${distancia < 0 ? "Virou" : "Vira"} em ${formatarData(dataDaVirada(fatura, cartao))}`}
        unidade="fatura"
        onAnterior={() => ir(-1)}
        onProximo={() => ir(1)}
      />
      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}
      {!dados && !erro && <Carregando />}
      {dados && (
        <div className="conteudo" inert={carregando}>
          <dl className="totais painel">
            <div className="saldo">
              <dt>Total da fatura {situacao}</dt>
              <dd>{formatarCentavos(dados.totalCentavos)}</dd>
            </div>
            {vencimento && (
              <div>
                <dt>Vencimento</dt>
                <dd>{formatarData(vencimento)}</dd>
              </div>
            )}
          </dl>
          <Lista
            lancamentos={dados.lancamentos}
            cartoes={cartoes}
            vazio="Nenhuma compra nesta fatura."
            onMudar={recarregar}
          />
        </div>
      )}
      <p className="dica">
        Cada compra já conta como gasto no dia dela. Por isso, não lance o pagamento da fatura.
      </p>
    </>
  );
}
