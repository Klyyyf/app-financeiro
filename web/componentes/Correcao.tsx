import { type SyntheticEvent, useState } from "react";
import type { Cartao } from "../../src/cartoes.ts";
import { dataDaVirada, faturaDaCompra, faturasPossiveis } from "../../src/faturas.ts";
import type { LancamentoSalvo } from "../../src/lancamentos.ts";
import {
  ehReserva,
  FORMAS_PAGAMENTO,
  type Lancamento,
  lerValor,
} from "../../src/lerLinha.ts";
import type { Objetivo } from "../../src/reservas.ts";
import { CATEGORIAS } from "../../src/categorias.ts";
import { corrigir, mensagemDe } from "../api.ts";
import { centavosParaCampo, formatarData } from "../formato.ts";

type Props = {
  lancamento: LancamentoSalvo;
  cartoes: Cartao[];
  objetivos: Objetivo[];
  onSalvar: () => void;
  onCancelar: () => void;
};

export function Correcao({ lancamento, cartoes, objetivos, onSalvar, onCancelar }: Props) {
  const [tipo, setTipo] = useState(lancamento.tipo);
  const [valor, setValor] = useState(centavosParaCampo(lancamento.valorCentavos));
  const [descricao, setDescricao] = useState(lancamento.descricao);
  const [data, setData] = useState(lancamento.data);
  const [forma, setForma] = useState(lancamento.formaPagamento);
  const [categoria, setCategoria] = useState(lancamento.categoria);
  const [objetivoId, setObjetivoId] = useState(lancamento.objetivoId);
  const [recebido, setRecebido] = useState(lancamento.recebido);
  const [cartaoId, setCartaoId] = useState(lancamento.cartaoId);
  // null deixa a fatura por conta do cálculo, que muda com a data e o cartão.
  const [faturaEscolhida, setFaturaEscolhida] = useState(lancamento.fatura);
  const [erro, setErro] = useState<string | null>(null);

  // Uma reserva não vira gasto, nem o contrário: os campos são outros.
  const reserva = ehReserva(lancamento);
  const tipos: Lancamento["tipo"][] = reserva ? ["reserva", "retirada"] : ["gasto", "ganho"];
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
        categoria: tipo === "gasto" ? categoria : null,
        objetivoId,
        recebido: tipo === "reserva" && recebido,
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
        <select
          value={tipo}
          onChange={(e) => setTipo(tipos.find((t) => t === e.target.value) ?? tipo)}
        >
          {tipos.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </label>
      <label>
        Valor (R$)
        <input value={valor} onChange={(e) => setValor(e.target.value)} inputMode="decimal" autoFocus />
      </label>
      {reserva ? (
        <label className="larga">
          Objetivo
          <select
            value={objetivoId ?? ""}
            onChange={(e) => setObjetivoId(Number(e.target.value) || null)}
          >
            {objetivos.every((o) => o.id !== objetivoId) && <option value="">escolha</option>}
            {objetivos.map((o) => (
              <option key={o.id} value={o.id}>
                {o.nome}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <label className="larga">
          Descrição
          <input value={descricao} onChange={(e) => setDescricao(e.target.value)} />
        </label>
      )}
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
      {!reserva && (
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
      )}
      {tipo === "gasto" && (
        <label>
          Categoria
          <select
            value={categoria ?? ""}
            onChange={(e) => setCategoria(CATEGORIAS.find((c) => c === e.target.value) ?? null)}
          >
            {categoria === null && <option value="">pela descrição</option>}
            {CATEGORIAS.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
      )}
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
          Fatura que vira em
          <select value={fatura} onChange={(e) => setFaturaEscolhida(e.target.value)}>
            {faturasPossiveis(data).map((f) => (
              <option key={f} value={f}>
                {formatarData(dataDaVirada(f, cartao))}
              </option>
            ))}
          </select>
        </label>
      )}
      {tipo === "reserva" && (
        <label className="marcar">
          <input
            type="checkbox"
            checked={recebido}
            onChange={(e) => setRecebido(e.target.checked)}
          />
          Recebi direto na reserva, sem tirar do saldo
        </label>
      )}
      {lancamento.parcela && (
        <p className="dica inteira">
          A correção vale só para esta parcela. A categoria vale para todas.
        </p>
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
