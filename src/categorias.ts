import { normalizar } from "./texto.ts";

type Definicao = {
  /** Se conta como gasto essencial. Cada pessoa pode mudar. Null não conta. */
  essencial: boolean | null;
  /** Palavras que indicam a categoria, separadas por vírgula. */
  palavras: string;
};

const DEFINICOES = {
  Mercado: {
    essencial: true,
    palavras:
      "mercado, supermercado, mercadinho, hortifruti, feira, sacolão, açougue, padaria, pão, pães, carrefour, atacadão, assaí, pão de açúcar",
  },
  Restaurantes: {
    essencial: false,
    palavras:
      "ifood, rappi, restaurante, lanche, lanchonete, almoço, jantar, janta, pizza, pizzaria, hambúrguer, burger, burger king, mcdonalds, mc donalds, subway, sushi, açaí, sorvete, café, cafeteria, bar, cerveja, churrasco, churrascaria, marmita, delivery, pastel, salgado",
  },
  Transporte: {
    essencial: true,
    palavras:
      "uber, 99, 99pop, táxi, ônibus, metrô, trem, brt, passagem, bilhete único, recarga bilhete, corrida, patinete",
  },
  Carro: {
    essencial: true,
    palavras:
      "carro, moto, gasolina, etanol, diesel, combustível, posto, oficina, mecânico, estacionamento, pedágio, ipva, licenciamento, pneu, troca de óleo, óleo do carro, lava jato, seguro do carro, seguro carro, sem parar, multa",
  },
  Moradia: {
    essencial: true,
    palavras:
      "aluguel, condomínio, iptu, móvel, móveis, sofá, colchão, geladeira, fogão, reforma, encanador, eletricista, faxina, diarista, conserto",
  },
  Contas: {
    essencial: true,
    palavras:
      "luz, energia, água, gás, internet, wifi, celular, telefone, recarga, plano celular, vivo, claro, tim",
  },
  Saúde: {
    essencial: true,
    palavras:
      "farmácia, drogaria, remédio, médico, médica, consulta, exame, dentista, psicólogo, psicóloga, terapia, hospital, plano de saúde, seguro saúde, academia, smart fit, smartfit, óculos, vacina",
  },
  "Cuidados pessoais": {
    essencial: true,
    palavras:
      "barbeiro, barbearia, barba, cabelo, corte de cabelo, cabeleireiro, cabeleireira, salão, manicure, unha, perfume, cosmético, maquiagem, shampoo, boticário, natura",
  },
  Educação: {
    essencial: true,
    palavras:
      "faculdade, escola, mensalidade, curso, udemy, alura, livro, livraria, apostila, material escolar, papelaria, matrícula, xerox",
  },
  Assinaturas: {
    essencial: false,
    palavras:
      "assinatura, netflix, spotify, prime, amazon prime, disney, hbo, max, globoplay, youtube premium, icloud, google one, chatgpt, claude, deezer, crunchyroll, game pass",
  },
  Lazer: {
    essencial: false,
    palavras:
      "cinema, show, festa, balada, ingresso, teatro, parque, jogo, steam, playstation, xbox, viagem, hotel, airbnb, passagem aérea, praia, passeio, futebol",
  },
  Compras: {
    essencial: false,
    palavras:
      "roupa, camisa, camiseta, calça, tênis, sapato, presente, shopee, shein, amazon, mercado livre, magalu, aliexpress, notebook, fone, tv, televisão, renner, shopping",
  },
  Empréstimos: {
    essencial: null,
    palavras: "emprestado, emprestada, emprestei, empréstimo",
  },
  Outros: { essencial: null, palavras: "" },
} satisfies Record<string, Definicao>;

export type Categoria = keyof typeof DEFINICOES;

export const CATEGORIAS = Object.keys(DEFINICOES) as Categoria[];

/** Diz, para cada categoria, se ela é essencial, não é, ou não conta. */
export type Essenciais = Record<Categoria, boolean | null>;

export const ESSENCIAIS_PADRAO = Object.fromEntries(
  CATEGORIAS.map((c) => [c, DEFINICOES[c].essencial]),
) as Essenciais;

/** Uma correção feita pela pessoa: o que tem esse texto é dessa categoria. */
export type Escolha = { texto: string; categoria: Categoria };

export function lerCategoria(valor: unknown): Categoria | null {
  return CATEGORIAS.find((c) => c === valor) ?? null;
}

/**
 * Separa as palavras para comparar. O "s" final sai, para "jogo" achar "jogos";
 * palavras curtas ficam inteiras, para "gás" não virar "ga".
 */
function separar(texto: string): string[] {
  return (normalizar(texto).match(/[\p{L}\p{N}]+/gu) ?? []).map((p) =>
    p.length > 3 ? p.replace(/s$/, "") : p,
  );
}

/** Duas descrições com a mesma chave têm o mesmo nome. */
export function chaveDe(descricao: string): string {
  return separar(descricao).join(" ");
}

const DICIONARIO = CATEGORIAS.flatMap((categoria) =>
  DEFINICOES[categoria].palavras
    .split(",")
    .map((texto) => ({ chave: chaveDe(texto), categoria }))
    .filter(({ chave }) => chave !== ""),
);

/**
 * Escolhe a categoria de um gasto pela descrição. As correções da pessoa vêm
 * antes do dicionário. Sem nada parecido, é Outros.
 */
export function classificar(descricao: string, escolhas: Escolha[] = []): Categoria {
  const chave = chaveDe(descricao);
  const pessoais = escolhas.map(({ texto, categoria }) => ({ chave: chaveDe(texto), categoria }));
  return maisEspecifica(chave, pessoais) ?? maisEspecifica(chave, DICIONARIO) ?? "Outros";
}

/** Entre os textos que aparecem na descrição, vale o maior; no empate, o que vem antes. */
function maisEspecifica(
  descricao: string,
  opcoes: { chave: string; categoria: Categoria }[],
): Categoria | null {
  let melhor: { tamanho: number; posicao: number; categoria: Categoria } | null = null;
  for (const { chave, categoria } of opcoes) {
    // Os espaços fazem "bar" não achar "barbeiro".
    const posicao = ` ${descricao} `.indexOf(` ${chave} `);
    if (posicao === -1 || chave === "") continue;
    const tamanho = chave.split(" ").length;
    if (
      melhor === null ||
      tamanho > melhor.tamanho ||
      (tamanho === melhor.tamanho && posicao < melhor.posicao)
    ) {
      melhor = { tamanho, posicao, categoria };
    }
  }
  return melhor?.categoria ?? null;
}
