// Desenhos de 24x24 feitos só de traços, na cor do texto em volta.
const TRACOS = {
  inicio: "M3 11 12 4l9 7M5.5 9.5V20h13V9.5M10 20v-6h4v6",
  meses: "M4 6h16v14H4zM4 10.5h16M8.5 3.5V8M15.5 3.5V8",
  faturas: "M3 6h18v12.5H3zM3 10.5h18M6.5 15h4",
  estatisticas: "M4 20h16M7 20v-7M12 20V5M17 20v-10",
  perfil: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.5 20.5a7.5 7.5 0 0 1 15 0",
  sino: "M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15zM10 21h4",
  // Uma por categoria, com o mesmo nome dela.
  Mercado: "M3 4h2l2.2 11h10.6L20 7H6M9 19.5h.01M16.5 19.5h.01",
  Restaurantes: "M7 3v6a2 2 0 0 0 4 0V3M9 3v18M17.5 21V3c-2.5 1.5-3.5 5-3 10h3",
  Transporte: "M5 5.5A2.5 2.5 0 0 1 7.5 3h9A2.5 2.5 0 0 1 19 5.5V17H5zM5 11h14M8 17v3M16 17v3M8.5 14h.01M15.5 14h.01",
  Carro: "M3 17v-5l2.5-5h13l2.5 5v5zM3 12h18M6.5 17v2.5M17.5 17v2.5",
  Moradia: "M3 11 12 4l9 7M5.5 9.5V20h13V9.5",
  Contas: "M13 3 5 13.5h6L10 21l8-10.5h-6z",
  Saúde: "M12 20S4 15 4 9.5A4.2 4.2 0 0 1 12 7a4.2 4.2 0 0 1 8 2.5C20 15 12 20 12 20Z",
  "Cuidados pessoais": "M6 8.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM6 20.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM8 7.5 20 17M8 16.5 20 7",
  Educação: "M2.5 9 12 4.5 21.5 9 12 13.5zM6.5 11v5c3 2.5 8 2.5 11 0v-5M21.5 9v5",
  Assinaturas: "m17 3 3 3-3 3M4 11V9a3 3 0 0 1 3-3h13M7 21l-3-3 3-3M20 13v2a3 3 0 0 1-3 3H4",
  Lazer: "M3 6.5h18V10a2 2 0 0 0 0 4v3.5H3V14a2 2 0 0 0 0-4zM14.5 7v10",
  Compras: "M5.5 8h13l1 12h-15zM9 10.5V7a3 3 0 0 1 6 0v3.5",
  Empréstimos: "M4 8.5h15l-3.5-3.5M20 15.5H5L8.5 19",
  Outros: "M5.5 12h.01M12 12h.01M18.5 12h.01",
  ganho: "M12 4v11M7 10.5l5 5 5-5M5 20h14",
  retirada: "M12 15V4M7 8.5l5-5 5 5M5 20h14",
  reserva: "M4 5h16v14H4zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM7 19v2M17 19v2",
  subiu: "M12 19V5M6 11l6-6 6 6",
  desceu: "M12 5v14M6 13l6 6 6-6",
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
