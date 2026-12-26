import { useState } from "react";
import type { Cartao } from "../../src/cartoes.ts";
import type { LancamentoSalvo } from "../../src/lancamentos.ts";
import { excluir, mensagemDe } from "../api.ts";
import { formatarCentavos, formatarData } from "../formato.ts";
import { Correcao } from "./Correcao.tsx";
import { Icone } from "./Icone.tsx";

type Props = {
  lancamentos: LancamentoSalvo[];
  cartoes: Cartao[];
  vazio?: string;
  onMudar: () => void;
};

export function Lista({
  lancamentos,
  cartoes,
  vazio = "Nenhum lançamento neste mês.",
  onMudar,
}: Props) {
  if (lancamentos.length === 0) {
    return <p className="painel vazio">{vazio}</p>;
  }
  return (
    <ul className="lista painel">
      {lancamentos.map((lancamento) => (
        <Item key={lancamento.id} lancamento={lancamento} cartoes={cartoes} onMudar={onMudar} />
      ))}
    </ul>
  );
}

type ItemProps = { lancamento: LancamentoSalvo; cartoes: Cartao[]; onMudar: () => void };

function Item({ lancamento, cartoes, onMudar }: ItemProps) {
  const [corrigindo, setCorrigindo] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const { id, tipo, valorCentavos, descricao, data, formaPagamento, cartaoId, parcela } = lancamento;
  const valor = formatarCentavos(valorCentavos);
  const detalhes = [
    formaPagamento,
    cartoes.find((c) => c.id === cartaoId)?.nome,
    parcela && `${parcela.numero}/${parcela.total}`,
  ].filter(Boolean);

  async function confirmarExclusao() {
    const aviso = parcela
      ? `Excluir "${descricao}" inteiro, com as ${parcela.total} parcelas?`
      : `Excluir "${descricao}", de ${valor}?`;
    if (!window.confirm(aviso)) return;
    try {
      await excluir(id);
      onMudar();
    } catch (e) {
      setErro(mensagemDe(e));
    }
  }

  if (corrigindo) {
    return (
      <li>
        <Correcao
          lancamento={lancamento}
          cartoes={cartoes}
          onCancelar={() => setCorrigindo(false)}
          onSalvar={() => {
            setCorrigindo(false);
            onMudar();
          }}
        />
      </li>
    );
  }

  return (
    <li>
      <div className="item">
        <time dateTime={data}>{formatarData(data)}</time>
        <span className="descricao">
          {descricao}{" "}
          {detalhes.length > 0 && <small>{detalhes.join(" · ")}</small>}
        </span>
        <span className={tipo === "ganho" ? "valor ganho" : "valor gasto"}>
          {tipo === "ganho" ? "+" : "−"} {valor}
        </span>
        <span className="acoes">
          <button
            type="button"
            className="so-icone"
            title="Corrigir"
            aria-label={`Corrigir ${descricao}`}
            onClick={() => setCorrigindo(true)}
          >
            <Icone nome="corrigir" />
          </button>
          <button
            type="button"
            className="so-icone"
            title="Excluir"
            aria-label={`Excluir ${descricao}`}
            onClick={confirmarExclusao}
          >
            <Icone nome="excluir" />
          </button>
        </span>
      </div>
      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}
    </li>
  );
}
