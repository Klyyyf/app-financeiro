import { type SyntheticEvent, useState } from "react";
import type { LancamentoSalvo } from "../../src/lancamentos.ts";
import { FORMAS_PAGAMENTO, lerValor } from "../../src/lerLinha.ts";
import { corrigir, mensagemDe } from "../api.ts";
import { centavosParaCampo } from "../formato.ts";

type Props = {
  lancamento: LancamentoSalvo;
  onSalvar: () => void;
  onCancelar: () => void;
};

export function Correcao({ lancamento, onSalvar, onCancelar }: Props) {
  const [tipo, setTipo] = useState(lancamento.tipo);
  const [valor, setValor] = useState(centavosParaCampo(lancamento.valorCentavos));
  const [descricao, setDescricao] = useState(lancamento.descricao);
  const [data, setData] = useState(lancamento.data);
  const [forma, setForma] = useState(lancamento.formaPagamento);
  const [erro, setErro] = useState<string | null>(null);

  async function enviar(evento: SyntheticEvent) {
    evento.preventDefault();
    const valorCentavos = lerValor(valor.trim());
    if (valorCentavos === null) {
      setErro("Valor inválido. Exemplo: 35,90");
      return;
    }
    try {
      await corrigir(lancamento.id, {
        tipo,
        valorCentavos,
        descricao,
        data,
        formaPagamento: forma,
      });
      onSalvar();
    } catch (e) {
      setErro(mensagemDe(e));
    }
  }

  return (
    <form
      className="correcao"
      onSubmit={enviar}
      onKeyDown={(e) => {
        if (e.key === "Escape") onCancelar();
      }}
    >
      <label>
        Tipo
        <select value={tipo} onChange={(e) => setTipo(e.target.value === "ganho" ? "ganho" : "gasto")}>
          <option value="gasto">gasto</option>
          <option value="ganho">ganho</option>
        </select>
      </label>
      <label>
        Valor (R$)
        <input value={valor} onChange={(e) => setValor(e.target.value)} inputMode="decimal" autoFocus />
      </label>
      <label className="larga">
        Descrição
        <input value={descricao} onChange={(e) => setDescricao(e.target.value)} />
      </label>
      <label>
        Data
        <input type="date" value={data} onChange={(e) => setData(e.target.value)} />
      </label>
      <label>
        Pagamento
        <select
          value={forma ?? ""}
          onChange={(e) => setForma(FORMAS_PAGAMENTO.find((f) => f === e.target.value) ?? null)}
        >
          <option value="">não informado</option>
          {FORMAS_PAGAMENTO.map((f) => (
            <option key={f}>{f}</option>
          ))}
        </select>
      </label>
      <div className="acoes">
        <button type="submit">Salvar</button>
        <button type="button" onClick={onCancelar}>
          Cancelar
        </button>
      </div>
      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}
    </form>
  );
}
