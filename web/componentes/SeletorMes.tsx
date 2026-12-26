import { formatarMes } from "../formato.ts";
import { somarMeses } from "../mes.ts";

type Props = {
  mes: string;
  onMudar: (mes: string) => void;
};

export function SeletorMes({ mes, onMudar }: Props) {
  return (
    <nav className="seletor-mes" aria-label="Mês">
      <button type="button" onClick={() => onMudar(somarMeses(mes, -1))}>
      Anterior
      </button>
      <h1>{formatarMes(mes)}</h1>
      <button type="button" onClick={() => onMudar(somarMeses(mes, 1))}>
      Próximo
      </button>
    </nav>
  );
}
