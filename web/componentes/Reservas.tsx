import { type SyntheticEvent, useState } from "react";
import { lerValor } from "../../src/lerLinha.ts";
import type { Objetivo } from "../../src/reservas.ts";
import { mensagemDe, reservas as api } from "../api.ts";
import { centavosParaCampo, formatarCentavos } from "../formato.ts";
import { endereco } from "../rota.ts";
import { confirmar } from "./Confirmacao.tsx";
import { Icone } from "./Icone.tsx";

type Props = { objetivos: Objetivo[]; onMudar: () => void };

export function Reservas({ objetivos, onMudar }: Props) {
  const [editando, setEditando] = useState<number | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const total = objetivos.reduce((soma, o) => soma + o.saldoCentavos, 0);

  async function excluir({ id, nome }: Objetivo) {
    const sim = await confirmar({
      titulo: `Excluir o objetivo ${nome}?`,
      texto: "O que você guardou e retirou continua na lista dos meses.",
      acao: "Excluir",
    });
    if (!sim) return;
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
      <a className="voltar" href={endereco("inicio")}>
        <Icone nome="anterior" />
        Início
      </a>
      <h1>Reservas</h1>
      {objetivos.length === 0 ? (
        <p className="painel vazio">Nada guardado ainda.</p>
      ) : (
        <>
          <dl className="totais painel">
            <div className="saldo">
              <dt>Total guardado</dt>
              <dd>{formatarCentavos(total)}</dd>
            </div>
          </dl>
          <ul className="lista painel">
            {objetivos.map((objetivo) => (
              <li key={objetivo.id}>
                {editando === objetivo.id ? (
                  <Formulario
                    objetivo={objetivo}
                    onCancelar={() => setEditando(null)}
                    onSalvar={() => {
                      setEditando(null);
                      onMudar();
                    }}
                  />
                ) : (
                  <div className="convidado">
                    <Resumo objetivo={objetivo} />
                    <span className="acoes">
                      <button
                        type="button"
                        aria-label={`Editar ${objetivo.nome}`}
                        onClick={() => setEditando(objetivo.id)}
                      >
                        {objetivo.metaCentavos === null ? "Definir meta" : "Editar"}
                      </button>
                      {objetivo.saldoCentavos === 0 && (
                        <button
                          type="button"
                          aria-label={`Excluir ${objetivo.nome}`}
                          onClick={() => excluir(objetivo)}
                        >
                          Excluir
                        </button>
                      )}
                    </span>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}
      <p className="dica">
        No início, escreva 200 reserva {objetivos[0]?.nome ?? "viagem"} para guardar e 100 retirada{" "}
        {objetivos[0]?.nome ?? "viagem"} para tirar. Se o dinheiro acabou de
        chegar, comece com +, e o saldo não muda. Um nome novo cria o objetivo.
      </p>
    </>
  );
}

function Resumo({ objetivo: { nome, saldoCentavos, metaCentavos } }: { objetivo: Objetivo }) {
  const guardado = formatarCentavos(saldoCentavos);
  if (metaCentavos === null) {
    return (
      <span className="descricao objetivo">
        {nome}
        <span className="valor">{guardado}</span>
      </span>
    );
  }
  // Arredonda para baixo, para só dizer 100% quando a meta foi atingida.
  const porcento = Math.floor((saldoCentavos / metaCentavos) * 100);
  return (
    <span className="descricao objetivo">
      {nome}
      <span className="valor">{guardado}</span>
      <progress aria-label={`Meta de ${nome}`} max={metaCentavos} value={saldoCentavos} />
      <small>
        {porcento}% da meta de {formatarCentavos(metaCentavos)}
      </small>
    </span>
  );
}

type FormularioProps = { objetivo: Objetivo; onSalvar: () => void; onCancelar: () => void };

function Formulario({ objetivo, onSalvar, onCancelar }: FormularioProps) {
  const [nome, setNome] = useState(objetivo.nome);
  const [meta, setMeta] = useState(
    objetivo.metaCentavos === null ? "" : centavosParaCampo(objetivo.metaCentavos),
  );
  const [erro, setErro] = useState<string | null>(null);

  async function enviar(evento: SyntheticEvent) {
    evento.preventDefault();
    const metaCentavos = meta.trim() === "" ? null : lerValor(meta.trim());
    if (metaCentavos === null && meta.trim() !== "") {
      setErro("Meta inválida. Exemplo: 5000");
      return;
    }
    try {
      await api.editar(objetivo.id, { nome, metaCentavos });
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
      <label className="larga">
        Nome
        <input value={nome} onChange={(e) => setNome(e.target.value)} maxLength={30} required />
      </label>
      <label className="larga">
        Meta em R$ (opcional)
        <input value={meta} onChange={(e) => setMeta(e.target.value)} inputMode="decimal" autoFocus />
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
