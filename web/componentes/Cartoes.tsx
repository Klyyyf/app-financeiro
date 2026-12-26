import { type SyntheticEvent, useState } from "react";
import type { Cartao } from "../../src/cartoes.ts";
import { cartoes as api, mensagemDe } from "../api.ts";
import { endereco } from "../rota.ts";
import { Icone } from "./Icone.tsx";

type Props = { cartoes: Cartao[]; onMudar: () => void };

export function Cartoes({ cartoes, onMudar }: Props) {
  // null quando nenhum formulário está aberto.
  const [editando, setEditando] = useState<number | "novo" | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  function salvou() {
    setEditando(null);
    onMudar();
  }

  async function excluir({ id, nome }: Cartao) {
    const aviso = `Excluir o cartão ${nome}? As compras continuam na lista do mês, mas a tela de faturas dele some.`;
    if (!window.confirm(aviso)) return;
    try {
      await api.excluir(id);
      setErro(null);
      onMudar();
    } catch (e) {
      setErro(mensagemDe(e));
    }
  }

  return (
    <>
      <a className="voltar" href={endereco("faturas")}>
        <Icone nome="anterior" />
        Faturas
      </a>
      <h1>Cartões</h1>
      {cartoes.length > 0 && (
        <ul className="lista painel">
          {cartoes.map((cartao) => (
            <li key={cartao.id}>
              {editando === cartao.id ? (
                <Formulario
                  cartao={cartao}
                  outros={cartoes.length - 1}
                  onSalvar={salvou}
                  onCancelar={() => setEditando(null)}
                />
              ) : (
                <div className="convidado">
                  <span className="descricao">
                    {cartao.nome} {cartao.principal && cartoes.length > 1 && <small>principal</small>}
                    <br />
                    <small className="dias">
                      Fecha dia {cartao.diaFechamento}
                      {cartao.diaVencimento !== null && `, vence dia ${cartao.diaVencimento}`}
                    </small>
                  </span>
                  <span className="acoes">
                    <button
                      type="button"
                      aria-label={`Editar ${cartao.nome}`}
                      onClick={() => setEditando(cartao.id)}
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      aria-label={`Excluir ${cartao.nome}`}
                      onClick={() => excluir(cartao)}
                    >
                      Excluir
                    </button>
                  </span>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}
      {editando === "novo" || cartoes.length === 0 ? (
        <div className="painel">
          <Formulario
            outros={cartoes.length}
            onSalvar={salvou}
            onCancelar={cartoes.length > 0 ? () => setEditando(null) : undefined}
          />
        </div>
      ) : (
        <button type="button" className="principal" onClick={() => setEditando("novo")}>
          Adicionar cartão
        </button>
      )}
      <p className="dica">
        Para lançar, escreva o nome junto de crédito: 120 mercado crédito{" "}
        {cartoes[0]?.nome ?? "nubank"}. Sem o nome, vale o cartão principal.
      </p>
    </>
  );
}

type FormularioProps = {
  cartao?: Cartao;
  /** Quantos outros cartões existem, para saber se há o que escolher. */
  outros: number;
  onSalvar: () => void;
  onCancelar?: () => void;
};

function Formulario({ cartao, outros, onSalvar, onCancelar }: FormularioProps) {
  const [nome, setNome] = useState(cartao?.nome ?? "");
  const [fechamento, setFechamento] = useState(String(cartao?.diaFechamento ?? ""));
  const [vencimento, setVencimento] = useState(String(cartao?.diaVencimento ?? ""));
  const [naProxima, setNaProxima] = useState(cartao?.fechamentoNaProxima ?? true);
  const [principal, setPrincipal] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function enviar(evento: SyntheticEvent) {
    evento.preventDefault();
    const dados = {
      nome,
      diaFechamento: Number(fechamento),
      diaVencimento: vencimento === "" ? null : Number(vencimento),
      fechamentoNaProxima: naProxima,
      principal,
    };
    try {
      if (cartao) await api.editar(cartao.id, dados);
      else await api.criar(dados);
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
        if (e.key === "Escape") onCancelar?.();
      }}
    >
      <label className="larga">
        Nome do cartão
        <input
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          placeholder="nubank"
          maxLength={30}
          autoComplete="off"
          required
          autoFocus
        />
      </label>
      <label>
        Dia do fechamento
        <input
          type="number"
          min={1}
          max={31}
          value={fechamento}
          onChange={(e) => setFechamento(e.target.value)}
          required
        />
      </label>
      <label>
        Vencimento (opcional)
        <input
          type="number"
          min={1}
          max={31}
          value={vencimento}
          onChange={(e) => setVencimento(e.target.value)}
        />
      </label>
      <label className="marcar">
        <input
          type="checkbox"
          checked={naProxima}
          onChange={(e) => setNaProxima(e.target.checked)}
        />
        Compra no dia do fechamento vai para a próxima fatura
      </label>
      {outros > 0 && !cartao?.principal && (
        <label className="marcar">
          <input
            type="checkbox"
            checked={principal}
            onChange={(e) => setPrincipal(e.target.checked)}
          />
          Tornar principal, o que vale quando a linha diz só crédito
        </label>
      )}
      {cartao && (
        <p className="dica inteira">Mudar os dias só afeta as próximas compras.</p>
      )}
      <div className="acoes">
        <button type="submit">Salvar</button>
        {onCancelar && (
          <button type="button" onClick={onCancelar}>
            Cancelar
          </button>
        )}
      </div>
      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}
    </form>
  );
}
