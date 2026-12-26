import { type SyntheticEvent, useState } from "react";
import type { Cartao } from "../../src/cartoes.ts";
import { dataDoFechamento, faturaDaCompra, faturasPossiveis } from "../../src/faturas.ts";
import type { LancamentoSalvo } from "../../src/lancamentos.ts";
import { FORMAS_PAGAMENTO, lerValor } from "../../src/lerLinha.ts";
import { corrigir, mensagemDe } from "../api.ts";
import { centavosParaCampo, formatarData } from "../formato.ts";

type Props = {
  lancamento: LancamentoSalvo;
  cartoes: Cartao[];
  onSalvar: () => void;
  onCancelar: () => void;
};

export function Correcao({ lancamento, cartoes, onSalvar, onCancelar }: Props) {
  const [tipo, setTipo] = useState(lancamento.tipo);
  const [valor, setValor] = useState(centavosParaCampo(lancamento.valorCentavos));
  const [descricao, setDescricao] = useState(lancamento.descricao);
  const [data, setData] = useState(lancamento.data);
  const [forma, setForma] = useState(lancamento.formaPagamento);
  const [cartaoId, setCartaoId] = useState(lancamento.cartaoId);
  // null deixa a fatura por conta do cálculo, que muda com a data e o cartão.
  const [faturaEscolhida, setFaturaEscolhida] = useState(lancamento.fatura);
  const [erro, setErro] = useState<string | null>(null);

  const cartao = forma === "crédito" ? cartoes.find((c) => c.id === cartaoId) : undefined;
  // O campo de data fica vazio enquanto a pessoa digita.
  const fatura = cartao && data ? (faturaEscolhida ?? faturaDaCompra(data, cartao)) : null;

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
        cartaoId: cartao?.id ?? null,
        fatura,
        parcela: lancamento.parcela,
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
        <input
          type="date"
          value={data}
          onChange={(e) => {
            setData(e.target.value);
            setFaturaEscolhida(null);
          }}
        />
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
      {forma === "crédito" && cartoes.length > 0 && (
        <label>
          Cartão
          <select
            value={cartao?.id ?? ""}
            onChange={(e) => {
              setCartaoId(Number(e.target.value) || null);
              setFaturaEscolhida(null);
            }}
          >
            <option value="">não informado</option>
            {cartoes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
          </select>
        </label>
      )}
      {cartao && fatura && (
        <label>
          Fatura que fecha em
          <select value={fatura} onChange={(e) => setFaturaEscolhida(e.target.value)}>
            {faturasPossiveis(data).map((f) => (
              <option key={f} value={f}>
                {formatarData(dataDoFechamento(f, cartao))}
              </option>
            ))}
          </select>
        </label>
      )}
      {lancamento.parcela && (
        <p className="dica inteira">A correção vale só para esta parcela.</p>
      )}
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
