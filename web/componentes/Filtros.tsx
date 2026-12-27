import type { LancamentoSalvo } from "../../src/lancamentos.ts";
import { CATEGORIAS } from "../../src/categorias.ts";
import { FORMAS_PAGAMENTO } from "../../src/lerLinha.ts";
import { contarFiltros, type Filtro, SEM_FILTRO } from "../filtro.ts";
import { formatarCentavos } from "../formato.ts";
import { Icone } from "./Icone.tsx";

type Props = {
  filtro: Filtro;
  /** O que passou no filtro, para mostrar quantos são e a soma. */
  achados: LancamentoSalvo[];
  /** Sem saber o que é essencial, as duas opções não aparecem. */
  comEssenciais: boolean;
  onMudar: (filtro: Filtro) => void;
};

export function Filtros({ filtro, achados, comEssenciais, onMudar }: Props) {
  const quantos = contarFiltros(filtro);
  const gastosCentavos = achados
    .filter((l) => l.tipo === "gasto")
    .reduce((soma, l) => soma + l.valorCentavos, 0);

  return (
    <details className="filtros">
      <summary>
        <Icone nome="filtrar" />
        Filtrar{quantos > 0 && ` (${quantos})`}
      </summary>
      <div className="correcao painel">
        <label className="larga">
          Descrição
          <input
            type="search"
            value={filtro.texto}
            onChange={(e) => onMudar({ ...filtro, texto: e.target.value })}
          />
        </label>
        <label>
          Categoria
          <select
            value={filtro.categoria}
            onChange={(e) => onMudar({ ...filtro, categoria: e.target.value as Filtro["categoria"] })}
          >
            <option value="">todas</option>
            {comEssenciais && (
              <>
                <option>essenciais</option>
                <option>não essenciais</option>
              </>
            )}
            <optgroup label="Uma categoria">
              {CATEGORIAS.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </optgroup>
          </select>
        </label>
        <label>
          Pagamento
          <select
            value={filtro.pagamento}
            onChange={(e) => onMudar({ ...filtro, pagamento: e.target.value as Filtro["pagamento"] })}
          >
            <option value="">todos</option>
            {FORMAS_PAGAMENTO.map((f) => (
              <option key={f}>{f}</option>
            ))}
            <option value="nenhum">não informado</option>
          </select>
        </label>
      </div>
      {quantos > 0 && (
        <p className="achados" role="status">
          {achados.length} {achados.length === 1 ? "lançamento" : "lançamentos"},{" "}
          {formatarCentavos(gastosCentavos)} em gastos
          <button type="button" className="discreto" onClick={() => onMudar(SEM_FILTRO)}>
            Limpar
          </button>
        </p>
      )}
    </details>
  );
}
