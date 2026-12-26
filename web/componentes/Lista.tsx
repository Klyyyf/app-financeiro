import { useState } from "react";
import type { LancamentoSalvo } from "../../src/lancamentos.ts";
import { excluir, mensagemDe } from "../api.ts";
import { formatarCentavos, formatarData } from "../formato.ts";
import { Correcao } from "./Correcao.tsx";

type Props = {
  lancamentos: LancamentoSalvo[];
  onMudar: () => void;
};

export function Lista({ lancamentos, onMudar }: Props) {
  if (lancamentos.length === 0) {
    return <p className="vazio">Nenhum lançamento neste mês.</p>;
  }
  return (
    <ul className="lista">
      {lancamentos.map((lancamento) => (
        <Item key={lancamento.id} lancamento={lancamento} onMudar={onMudar} />
      ))}
    </ul>
  );
}

function Item({ lancamento, onMudar }: { lancamento: LancamentoSalvo; onMudar: () => void }) {
  const [corrigindo, setCorrigindo] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const { id, tipo, valorCentavos, descricao, data, formaPagamento } = lancamento;
  const valor = formatarCentavos(valorCentavos);

  async function confirmarExclusao() {
    if (!window.confirm(`Excluir "${descricao}", de ${valor}?`)) return;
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
          {formaPagamento && <small>{formaPagamento}</small>}
        </span>
        <span className={tipo === "ganho" ? "valor ganho" : "valor"}>
          {tipo === "ganho" ? "+" : "−"} {valor}
        </span>
        <span className="acoes">
          <button type="button" aria-label={`Corrigir ${descricao}`} onClick={() => setCorrigindo(true)}>
            Corrigir
          </button>
          <button type="button" aria-label={`Excluir ${descricao}`} onClick={confirmarExclusao}>
            Excluir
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
