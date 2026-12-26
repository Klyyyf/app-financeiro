import { mkdirSync } from "node:fs";
import type { PGlite } from "@electric-sql/pglite";
import type { Pool } from "pg";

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
  /** Conexões no formato do driver `pg`, que é o que o Better Auth usa. */
  pool: Pool;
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

  // Tabelas do Better Auth, com os nomes que ele espera. O SQL foi gerado por
  // ele (getMigrations) e copiado aqui para o banco ter um histórico só.
  `CREATE TABLE "user" (
    "id" TEXT PRIMARY KEY,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL UNIQUE,
    "emailVerified" BOOLEAN NOT NULL,
    "image" TEXT,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "apresentado" BOOLEAN NOT NULL DEFAULT false
  );
  CREATE TABLE "session" (
    "id" TEXT PRIMARY KEY,
    "expiresAt" TIMESTAMPTZ NOT NULL,
    "token" TEXT NOT NULL UNIQUE,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "userId" TEXT NOT NULL REFERENCES "user" ("id") ON DELETE CASCADE
  );
  CREATE TABLE "account" (
    "id" TEXT PRIMARY KEY,
    "accountId" TEXT NOT NULL,
    "providerId" TEXT NOT NULL,
    "userId" TEXT NOT NULL REFERENCES "user" ("id") ON DELETE CASCADE,
    "accessToken" TEXT,
    "refreshToken" TEXT,
    "idToken" TEXT,
    "accessTokenExpiresAt" TIMESTAMPTZ,
    "refreshTokenExpiresAt" TIMESTAMPTZ,
    "scope" TEXT,
    "password" TEXT,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL
  );
  CREATE TABLE "verification" (
    "id" TEXT PRIMARY KEY,
    "identifier" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "expiresAt" TIMESTAMPTZ NOT NULL,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE INDEX "session_userId_idx" ON "session" ("userId");
  CREATE INDEX "account_userId_idx" ON "account" ("userId");
  CREATE INDEX "verification_identifier_idx" ON "verification" ("identifier");`,

  // Cada lançamento passa a ter dono. Se houver algum sem dono, a migração
  // falha inteira em vez de apagar ou adivinhar.
  `ALTER TABLE lancamentos
    ADD COLUMN usuario_id TEXT NOT NULL REFERENCES "user" ("id") ON DELETE CASCADE;
  DROP INDEX lancamentos_data;
  CREATE INDEX lancamentos_usuario_data ON lancamentos (usuario_id, data);`,
];

/** Conecta a um servidor PostgreSQL, como o que ficará na nuvem. */
export async function abrirServidor(url: string): Promise<Banco> {
  const { default: pg } = await import("pg");
  // O pool reaproveita conexões, porque abrir uma a cada requisição é lento.
  const pool = new pg.Pool({ connectionString: exigirCertificado(url) });
  // Sem isto, a queda de uma conexão parada derrubaria o app inteiro.
  pool.on("error", (erro) => console.error("Conexão perdida com o banco:", erro.message));

  return migrar({
    consultar: async <T>(sql: string, parametros?: unknown[]) =>
      (await pool.query(sql, parametros)).rows as T[],
    executar: async (sql) => {
      await pool.query(sql);
    },
    fechar: () => pool.end(),
    pool,
  });
}

/**
 * Troca "require" por "verify-full", que confere se o servidor é mesmo o do
 * banco. O driver já trata os dois como iguais, mas avisa que isso vai mudar.
 */
function exigirCertificado(url: string): string {
  return url.replace(/([?&]sslmode=)require\b/, "$1verify-full");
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
    pool: comoPool(pglite),
  });
}

/** Dá ao PGlite a cara de um pool do `pg`, só com o que o Better Auth usa. */
function comoPool(pglite: PGlite): Pool {
  const query = async (sql: string, parametros?: unknown[]) => {
    const { rows, affectedRows } = await pglite.query(sql, parametros);
    return { rows, rowCount: affectedRows, command: sql.trimStart().split(/\s/)[0]?.toUpperCase() };
  };
  const pool = {
    query,
    connect: async () => ({ query, release() {} }),
    end: () => pglite.close(),
  };
  return pool as unknown as Pool;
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
