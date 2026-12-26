import { useState } from "react";
import type { Cartao } from "../../src/cartoes.ts";
import type { LancamentoSalvo } from "../../src/lancamentos.ts";
import { ehReserva } from "../../src/lerLinha.ts";
import type { Objetivo } from "../../src/reservas.ts";
import { excluir, mensagemDe, mudarCategoria } from "../api.ts";
import { formatarCentavos, formatarData } from "../formato.ts";
import { Correcao } from "./Correcao.tsx";
import { Icone } from "./Icone.tsx";

type Props = {
  lancamentos: LancamentoSalvo[];
  cartoes: Cartao[];
  /** Só onde pode haver reservas. */
  objetivos?: Objetivo[];
  vazio?: string;
  onMudar: () => void;
};

export function Lista({
  lancamentos,
  cartoes,
  objetivos = [],
  vazio = "Nenhum lançamento neste mês.",
  onMudar,
}: Props) {
  if (lancamentos.length === 0) {
    return <p className="painel vazio">{vazio}</p>;
  }
  return (
    <ul className="lista painel">
      {lancamentos.map((lancamento) => (
        <Item
          key={lancamento.id}
          lancamento={lancamento}
          cartoes={cartoes}
          objetivos={objetivos}
          onMudar={onMudar}
        />
      ))}
    </ul>
  );
}

type ItemProps = {
  lancamento: LancamentoSalvo;
  cartoes: Cartao[];
  objetivos: Objetivo[];
  onMudar: () => void;
};

function Item({ lancamento, cartoes, objetivos, onMudar }: ItemProps) {
  const [corrigindo, setCorrigindo] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const { id, tipo, valorCentavos, data, formaPagamento, cartaoId, parcela } = lancamento;
  // O nome do objetivo pode ter mudado depois do lançamento.
  const objetivo = objetivos.find((o) => o.id === lancamento.objetivoId);
  const descricao = objetivo?.nome ?? lancamento.descricao;
  const valor = formatarCentavos(valorCentavos);
  const entra = tipo === "ganho" || tipo === "retirada";
  const detalhes = [
    ehReserva(lancamento) && tipo,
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
          objetivos={objetivos}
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
        {tipo === "gasto" && <BotaoCategoria gasto={lancamento} onMudar={onMudar} onErro={setErro} />}
        {/* Reservas não têm cor: não são ganho nem gasto. */}
        <span className={`valor ${ehReserva(lancamento) ? "" : tipo}`}>
          {entra ? "+" : "−"} {valor}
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

type BotaoProps = {
  gasto: LancamentoSalvo;
  onMudar: () => void;
  onErro: (erro: string | null) => void;
};

/** Cada toque passa para a próxima: nenhuma, essencial, não essencial. */
function BotaoCategoria({ gasto: { id, descricao, categoria }, onMudar, onErro }: BotaoProps) {
  const [mudando, setMudando] = useState(false);
  const proxima =
    categoria === null ? "essencial" : categoria === "essencial" ? "não essencial" : null;

  async function trocar() {
    if (mudando) return;
    setMudando(true);
    try {
      await mudarCategoria(id, proxima);
      onErro(null);
      onMudar();
    } catch (e) {
      onErro(mensagemDe(e));
    } finally {
      setMudando(false);
    }
  }

  return (
    <button
      type="button"
      className={categoria ? "categoria" : "categoria vazia"}
      title={`Trocar para ${proxima ?? "sem categoria"}`}
      aria-label={`Categoria de ${descricao}: ${categoria ?? "nenhuma"}. Trocar para ${proxima ?? "nenhuma"}`}
      onClick={trocar}
    >
      <span>{categoria ?? "categoria"}</span>
    </button>
  );
}
