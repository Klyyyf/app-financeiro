// Desenhos de 24x24 feitos só de traços, na cor do texto em volta.
const TRACOS = {
  inicio: "M3 11 12 4l9 7M5.5 9.5V20h13V9.5M10 20v-6h4v6",
  meses: "M4 6h16v14H4zM4 10.5h16M8.5 3.5V8M15.5 3.5V8",
  faturas: "M3 6h18v12.5H3zM3 10.5h18M6.5 15h4",
  estatisticas: "M4 20h16M7 20v-7M12 20V5M17 20v-10",
  perfil: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.5 20.5a7.5 7.5 0 0 1 15 0",
  sino: "M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15zM10 21h4",
  filtrar: "M4 6.5h16M7 12h10M10 17.5h4",
  anterior: "m14.5 6-6 6 6 6",
  proximo: "m9.5 6 6 6-6 6",
  corrigir: "M4 20l1-4.5L16 4.5l3.5 3.5L8.5 19zM13.5 7 17 10.5",
  excluir: "M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10.5 11v5.5M13.5 11v5.5",
};

/** Sempre decorativo: quem usa precisa dar um nome em texto ou aria-label. */
export function Icone({ nome }: { nome: keyof typeof TRACOS }) {
  return (
    <svg className="icone" viewBox="0 0 24 24" aria-hidden="true">
      <path d={TRACOS[nome]} />
    </svg>
  );
}
