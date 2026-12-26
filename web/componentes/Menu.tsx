import { endereco, type Tela } from "../rota.ts";
import { Icone } from "./Icone.tsx";

const ITENS = [
  ["inicio", "Início"],
  ["meses", "Meses"],
  ["estatisticas", "Estatísticas"],
  ["perfil", "Perfil"],
] as const;

/** Embaixo no celular, na lateral no PC. A posição é decidida no CSS. */
export function Menu({ tela }: { tela: Tela }) {
  // Convites e ajuda são abertos pelo perfil.
  const ativa = tela === "convites" || tela === "ajuda" ? "perfil" : tela;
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
