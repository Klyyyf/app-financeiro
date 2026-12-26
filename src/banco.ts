import { mkdirSync } from "node:fs";

/**
 * O que o app precisa de um banco PostgreSQL, sem depender de onde ele roda.
 * Tem duas implementações: um servidor de verdade e o PGlite, dentro do Node.
 */
export type Banco = {
  /** Roda um comando com parâmetros ($1, $2...) e devolve as linhas. */
  consultar<T>(sql: string, parametros?: unknown[]): Promise<T[]>;
  /** Roda vários comandos sem parâmetros. Se um falhar, nenhum vale. */
  executar(sql: string): Promise<void>;
  fechar(): Promise<void>;
};

/**
 * Mudanças na estrutura do banco, em ordem. Cada uma roda uma única vez.
 * Nunca edite uma que já rodou: acrescente outra no fim da lista.
 */
const MIGRACOES = [
  `CREATE TABLE lancamentos (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    tipo TEXT NOT NULL CHECK (tipo IN ('gasto', 'ganho')),
    valor_centavos BIGINT NOT NULL CHECK (valor_centavos > 0),
    descricao TEXT NOT NULL CHECK (trim(descricao) <> ''),
    data DATE NOT NULL,
    forma_pagamento TEXT
  );
  CREATE INDEX lancamentos_data ON lancamentos (data);`,
];

/** Conecta a um servidor PostgreSQL, como o que ficará na nuvem. */
export async function abrirServidor(url: string): Promise<Banco> {
  const { default: pg } = await import("pg");
  // O pool reaproveita conexões, porque abrir uma a cada requisição é lento.
  const pool = new pg.Pool({ connectionString: url });
  // Sem isto, a queda de uma conexão parada derrubaria o app inteiro.
  pool.on("error", (erro) => console.error("Conexão perdida com o banco:", erro.message));

  return migrar({
    consultar: async <T>(sql: string, parametros?: unknown[]) =>
      (await pool.query(sql, parametros)).rows as T[],
    executar: async (sql) => {
      await pool.query(sql);
    },
    fechar: () => pool.end(),
  });
}

/** Abre um PostgreSQL dentro do próprio Node. Sem pasta, fica só na memória. */
export async function abrirLocal(pasta?: string): Promise<Banco> {
  const { PGlite } = await import("@electric-sql/pglite");
  if (pasta) mkdirSync(pasta, { recursive: true });
  const pglite = await PGlite.create(pasta);

  return migrar({
    consultar: async <T>(sql: string, parametros?: unknown[]) =>
      (await pglite.query<T>(sql, parametros)).rows,
    executar: async (sql) => {
      await pglite.exec(sql);
    },
    fechar: () => pglite.close(),
  });
}

async function migrar(banco: Banco): Promise<Banco> {
  try {
    await banco.executar("CREATE TABLE IF NOT EXISTS migracoes (versao INTEGER PRIMARY KEY)");
    const [linha] = await banco.consultar<{ versao: number }>(
      "SELECT COALESCE(MAX(versao), 0) AS versao FROM migracoes",
    );
    const versao = linha?.versao ?? 0;
    if (versao > MIGRACOES.length) {
      throw new Error("O banco foi criado por uma versão mais nova do app.");
    }

    for (const [indice, sql] of MIGRACOES.entries()) {
      if (indice < versao) continue;
      // Vão juntos para que a mudança e o registro dela entrem ou falhem juntos.
      await banco.executar(`${sql}; INSERT INTO migracoes (versao) VALUES (${indice + 1})`);
    }
    return banco;
  } catch (erro) {
    await banco.fechar();
    throw erro;
  }
}
