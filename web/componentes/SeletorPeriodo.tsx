import { Icone } from "./Icone.tsx";

type Props = {
  titulo: string;
  /** "mês" ou "ano", para o nome dos botões. */
  unidade: string;
  onAnterior: () => void;
  onProximo: () => void;
};

export function SeletorPeriodo({ titulo, unidade, onAnterior, onProximo }: Props) {
  return (
    <div className="seletor-periodo">
      <button type="button" className="so-icone" aria-label={`${unidade} anterior`} onClick={onAnterior}>
        <Icone nome="anterior" />
      </button>
      <h2 aria-live="polite">{titulo}</h2>
      <button type="button" className="so-icone" aria-label={`Próximo ${unidade}`} onClick={onProximo}>
        <Icone nome="proximo" />
      </button>
    </div>
  );
}
