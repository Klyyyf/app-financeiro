import { useState } from "react";
import type { Cartao } from "../../src/cartoes.ts";
import { CATEGORIAS, type Categoria } from "../../src/categorias.ts";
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
  const { id, tipo, valorCentavos, data, formaPagamento, cartaoId, parcela, recebido } = lancamento;
  // O nome do objetivo pode ter mudado depois do lançamento.
  const objetivo = objetivos.find((o) => o.id === lancamento.objetivoId);
  const descricao = objetivo?.nome ?? lancamento.descricao;
  const valor = formatarCentavos(valorCentavos);
  // O que foi recebido direto na reserva não mexe no saldo, então fica sem sinal.
  const sinal = recebido ? "" : tipo === "ganho" || tipo === "retirada" ? "+ " : "− ";
  const detalhes = [
    ehReserva(lancamento) && tipo,
    recebido && "recebido",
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
        {tipo === "gasto" && <EtiquetaCategoria gasto={lancamento} onMudar={onMudar} onErro={setErro} />}
        {/* Reservas não têm cor: não são ganho nem gasto. */}
        <span className={`valor ${ehReserva(lancamento) ? "" : tipo}`}>
          {sinal}
          {valor}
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

type CategoriaProps = {
  gasto: LancamentoSalvo;
  onMudar: () => void;
  onErro: (erro: string | null) => void;
};

/** A etiqueta da categoria. Por cima dela há um select invisível, que abre a lista. */
function EtiquetaCategoria({ gasto, onMudar, onErro }: CategoriaProps) {
  const { id, descricao } = gasto;
  const atual = gasto.categoria ?? "Outros";

  async function trocar(categoria: Categoria) {
    try {
      const { outros } = await mudarCategoria(id, categoria);
      const pergunta =
        outros === 1
          ? `Há outro "${descricao}" em outra categoria. Mudar também para ${categoria}?`
          : `Há outros ${outros} "${descricao}" em outra categoria. Mudar todos para ${categoria}?`;
      if (outros > 0 && window.confirm(pergunta)) await mudarCategoria(id, categoria, true);
      onErro(null);
    } catch (e) {
      onErro(mensagemDe(e));
    }
    onMudar();
  }

  return (
    <span className="categoria">
      <span aria-hidden="true">{atual}</span>
      <select
        aria-label={`Categoria de ${descricao}`}
        value={atual}
        onChange={(e) => trocar(e.target.value as Categoria)}
      >
        {CATEGORIAS.map((c) => (
          <option key={c}>{c}</option>
        ))}
      </select>
    </span>
  );
}
