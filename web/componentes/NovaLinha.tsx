import { type SyntheticEvent, useState } from "react";
import type { Cartao } from "../../src/cartoes.ts";
import { dataDaVirada } from "../../src/faturas.ts";
import type { LancamentoSalvo } from "../../src/lancamentos.ts";
import { ehReserva } from "../../src/lerLinha.ts";
import type { Objetivo } from "../../src/reservas.ts";
import { criar, mensagemDe } from "../api.ts";
import { formatarCentavos, formatarData } from "../formato.ts";

type Props = {
  cartoes: Cartao[];
  objetivos: Objetivo[] | null;
  onSalvar: (salvo: LancamentoSalvo) => void;
};

export function NovaLinha({ cartoes, objetivos, onSalvar }: Props) {
  const [texto, setTexto] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [retorno, setRetorno] = useState<string | null>(null);

  async function enviar(evento: SyntheticEvent) {
    evento.preventDefault();
    if (salvando) return;
    setSalvando(true);
    setErro(null);
    setRetorno(null);
    try {
      const salvo = await criar(texto);
      setTexto("");
      const novo = objetivos?.every((o) => o.id !== salvo.objetivoId) ?? false;
      setRetorno(resumo(salvo, cartoes, novo));
      onSalvar(salvo);
    } catch (e) {
      setErro(mensagemDe(e));
    } finally {
      setSalvando(false);
    }
  }

  return (
    <form className="campo-e-botao nova-linha painel" onSubmit={enviar}>
      <label htmlFor="linha">Novo lançamento</label>
      <div>
        {/* readOnly em vez de disabled, para o campo não perder o cursor. */}
        <input
          id="linha"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          readOnly={salvando}
          placeholder="35 ifood ontem crédito"
          autoComplete="off"
          // No celular, abrir o teclado sozinho esconderia a lista.
          autoFocus={matchMedia("(pointer: fine)").matches}
          aria-invalid={erro !== null}
          aria-describedby="linha-retorno"
        />
        <button type="submit" aria-busy={salvando}>
          {salvando ? "Salvando…" : "Salvar"}
        </button>
      </div>
      <p id="linha-retorno" className={erro ? "erro" : "dica"} aria-live="polite">
        {erro ?? retorno ?? "Para um ganho, comece com +. Exemplo: +3000 salário"}
      </p>
    </form>
  );
}

/** Mostra como a linha foi entendida, para um engano aparecer na hora. */
function resumo(l: LancamentoSalvo, cartoes: Cartao[], objetivoNovo: boolean): string {
  const valor = formatarCentavos(l.valorCentavos);
  if (ehReserva(l)) {
    const nome = objetivoNovo ? `${l.descricao} (objetivo novo)` : l.descricao;
    return `${l.tipo === "reserva" ? "Reserva" : "Retirada"} salva: ${nome}, ${valor}, ${formatarData(l.data)}${l.recebido ? ", sem mexer no saldo" : ""}`;
  }
  const partes = [
    l.descricao,
    l.parcela ? `${l.parcela.total}x de ${valor}` : valor,
    formatarData(l.data),
  ];
  if (l.categoria) partes.push(l.categoria);
  if (l.formaPagamento) partes.push(l.formaPagamento);
  const cartao = cartoes.find((c) => c.id === l.cartaoId);
  if (cartao && l.fatura) {
    partes.push(cartao.nome, `fatura que vira em ${formatarData(dataDaVirada(l.fatura, cartao))}`);
  }
  return `${l.tipo === "ganho" ? "Ganho" : "Gasto"} salvo: ${partes.join(", ")}`;
}
