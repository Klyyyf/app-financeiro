import { endereco, type Tela } from "../rota.ts";
import { Icone } from "./Icone.tsx";

const ITENS = [
  ["inicio", "Início"],
  ["meses", "Meses"],
  ["faturas", "Faturas"],
  ["estatisticas", "Estatísticas"],
  ["perfil", "Perfil"],
] as const;

/** Telas sem item próprio no menu, abertas a partir de outra. */
const DENTRO_DE: Partial<Record<Tela, Tela>> = {
  cartoes: "faturas",
  reservas: "inicio",
  categorias: "estatisticas",
  convites: "perfil",
  ajuda: "perfil",
};

/** Embaixo no celular, na lateral no PC. A posição é decidida no CSS. */
export function Menu({ tela }: { tela: Tela }) {
  const ativa = DENTRO_DE[tela] ?? tela;
  return (
    <nav className="menu" aria-label="Menu principal">
      <p className="marca">Financeiro</p>
      {ITENS.map(([item, rotulo]) => (
        <a key={item} href={endereco(item)} aria-current={item === ativa ? "page" : undefined}>
          <Icone nome={item} />
          {rotulo}
        </a>
      ))}
    </nav>
  );
}
