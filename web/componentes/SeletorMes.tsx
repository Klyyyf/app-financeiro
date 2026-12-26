import { formatarMes } from "../formato.ts";

type Props = {
  mes: string;
};

// EXERCÍCIO: acrescente os botões de mês anterior e próximo.
export function SeletorMes({ mes }: Props) {
  return (
    <nav className="seletor-mes" aria-label="Mês">
      <h1>{formatarMes(mes)}</h1>
    </nav>
  );
}
