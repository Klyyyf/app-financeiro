export type Novidade = { id: number; data: string; titulo: string; texto: string };

/**
 * O que mudou no app, da mais nova à mais antiga. Ao publicar algo que as
 * pessoas vão notar, acrescente no começo, com o próximo id.
 */
export const NOVIDADES: readonly Novidade[] = [
  {
    id: 8,
    data: "2026-12-27",
    titulo: "Tela mais compacta",
    texto: "No Início, os lançamentos aparecem mais cedo e o ? foi para o alto, ao lado do sino. No computador, a tela larga mostra duas colunas.",
  },
  {
    id: 7,
    data: "2026-12-26",
    titulo: "Receber direto na reserva",
    texto: "Com +200 reserva viagem, o dinheiro que chegou vai para a reserva sem mexer no saldo. Nas antigas, use o lápis.",
  },
  {
    id: 6,
    data: "2026-12-26",
    titulo: "Estatísticas de um mês",
    texto: "Em Estatísticas, toque em Mês para ver os gráficos de um mês só.",
  },
  {
    id: 5,
    data: "2026-12-26",
    titulo: "Novidades e ajuda",
    texto: "O sino avisa o que mudou no app, e o ponto de interrogação no Início abre o tutorial.",
  },
  {
    id: 4,
    data: "2026-12-26",
    titulo: "Filtros",
    texto: "No Início, abra Filtrar para achar gastos por descrição, categoria, pagamento ou só os essenciais.",
  },
  {
    id: 3,
    data: "2026-12-26",
    titulo: "Reservas",
    texto: "Guarde dinheiro com 200 reserva viagem e tire com 100 retirada viagem. Dá para definir uma meta.",
  },
  {
    id: 2,
    data: "2026-12-26",
    titulo: "Categorias automáticas",
    texto: "Cada gasto já entra numa categoria. Se errar, toque nela na lista: o app aprende.",
  },
  {
    id: 1,
    data: "2026-12-26",
    titulo: "Cartões, faturas e parcelas",
    texto: "Cadastre seus cartões em Faturas e lance 1200 notebook 10x crédito nubank.",
  },
];
