import { mkdirSync } from "node:fs";
import type { PGlite } from "@electric-sql/pglite";
import type { Pool } from "pg";
import type { Cifra } from "./cifra.ts";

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
  /** Cifra o conteúdo dos lançamentos antes de gravar. */
  cifra: Cifra;
};

type Migracao = string | ((banco: Banco) => Promise<string>);

/**
 * Mudanças na estrutura do banco, em ordem. Cada uma roda uma única vez.
 * Nunca edite uma que já rodou: acrescente outra no fim da lista.
 */
const MIGRACOES: Migracao[] = [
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

  cifrarLancamentos,

  // Tentativas de login por IP, também do Better Auth.
  `CREATE TABLE "rateLimit" (
    "id" TEXT PRIMARY KEY,
    "key" TEXT NOT NULL UNIQUE,
    "count" INTEGER NOT NULL,
    "lastRequest" BIGINT NOT NULL
  )`,

  // Quem pode entrar, além do dono. Sempre em minúsculas.
  `CREATE TABLE convidados (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    email TEXT NOT NULL UNIQUE CHECK (email = lower(email))
  )`,

  // Nome e dias do cartão vão cifrados em "conteudo". A coluna "compra" junta
  // as parcelas de uma mesma compra, e é nula quando não há parcelas.
  `CREATE TABLE cartoes (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    usuario_id TEXT NOT NULL REFERENCES "user" ("id") ON DELETE CASCADE,
    principal BOOLEAN NOT NULL DEFAULT false,
    conteudo TEXT NOT NULL
  );
  CREATE INDEX cartoes_usuario ON cartoes (usuario_id);
  ALTER TABLE lancamentos ADD COLUMN compra UUID;`,

  // Dinheiro guardado e retirado. O nome e a meta do objetivo vão cifrados.
  `ALTER TABLE lancamentos
    DROP CONSTRAINT lancamentos_tipo_check,
    ADD CONSTRAINT lancamentos_tipo_check
      CHECK (tipo IN ('gasto', 'ganho', 'reserva', 'retirada'));
  CREATE TABLE objetivos (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    usuario_id TEXT NOT NULL REFERENCES "user" ("id") ON DELETE CASCADE,
    conteudo TEXT NOT NULL
  );
  CREATE INDEX objetivos_usuario ON objetivos (usuario_id);`,

  // Categorias que cada pessoa corrigiu e o que ela considera essencial.
  `CREATE TABLE regras (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    usuario_id TEXT NOT NULL REFERENCES "user" ("id") ON DELETE CASCADE,
    conteudo TEXT NOT NULL
  );
  CREATE INDEX regras_usuario ON regras (usuario_id);`,

  // Quem pediu para entrar sem convite, e até qual novidade cada um já viu.
  `CREATE TABLE pedidos_acesso (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    email TEXT NOT NULL UNIQUE CHECK (email = lower(email)),
    nome TEXT NOT NULL,
    recusado BOOLEAN NOT NULL DEFAULT false,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  ALTER TABLE "user" ADD COLUMN "novidadesVistas" INTEGER NOT NULL DEFAULT 0;`,
];

/** Conecta a um servidor PostgreSQL, como o que ficará na nuvem. */
export async function abrirServidor(
  url: string,
  cifra: Cifra,
  { reaproveitar = true } = {},
): Promise<Banco> {
  const { default: pg } = await import("pg");
  // O pool reaproveita conexões, porque abrir uma a cada requisição é lento.
  const pool = new pg.Pool({
    connectionString: exigirCertificado(url),
    maxUses: reaproveitar ? undefined : 1,
  });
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
    cifra,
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
export async function abrirLocal(cifra: Cifra, pasta?: string): Promise<Banco> {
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
    cifra,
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
    const versao = await lerVersao(banco);
    if (versao > MIGRACOES.length) {
      throw new Error("O banco foi criado por uma versão mais nova do app.");
    }

    for (const [indice, migracao] of MIGRACOES.entries()) {
      if (indice < versao) continue;
      const sql = typeof migracao === "string" ? migracao : await migracao(banco);
      // Vão juntos para que a mudança e o registro dela entrem ou falhem juntos.
      try {
        await banco.executar(`${sql}; INSERT INTO migracoes (versao) VALUES (${indice + 1})`);
      } catch (erro) {
        // Outra cópia do app pode ter feito esta mudança ao mesmo tempo.
        if ((await lerVersao(banco)) <= indice) throw erro;
      }
    }
    await conferirChave(banco);
    return banco;
  } catch (erro) {
    await banco.fechar();
    throw erro;
  }
}

async function lerVersao(banco: Banco): Promise<number> {
  const [linha] = await banco.consultar<{ versao: number }>(
    "SELECT COALESCE(MAX(versao), 0) AS versao FROM migracoes",
  );
  return linha!.versao;
}

/** Monta o SQL que troca as colunas legíveis pelo conteúdo cifrado. */
async function cifrarLancamentos(banco: Banco): Promise<string> {
  const antigos = await banco.consultar<{
    id: number;
    dono: string;
    valor: string;
    descricao: string;
    forma: string | null;
  }>(
    `SELECT id, usuario_id AS dono, valor_centavos AS valor, descricao, forma_pagamento AS forma
     FROM lancamentos`,
  );
  // O texto cifrado é base64, que não tem aspas, então pode ir direto no SQL.
  const conversoes = antigos.map(({ id, dono, valor, descricao, forma }) => {
    const conteudo = { valorCentavos: Number(valor), descricao, formaPagamento: forma };
    const cifrado = banco.cifra.cifrar(JSON.stringify(conteudo), dono);
    return `UPDATE lancamentos SET conteudo = '${cifrado}' WHERE id = ${id};`;
  });

  // O NOT NULL faz tudo ser desfeito se algum lançamento ficar sem converter.
  return `ALTER TABLE lancamentos ADD COLUMN conteudo TEXT;
    ${conversoes.join("\n")}
    ALTER TABLE lancamentos ALTER COLUMN conteudo SET NOT NULL;
    ALTER TABLE lancamentos DROP COLUMN valor_centavos, DROP COLUMN descricao, DROP COLUMN forma_pagamento;
    CREATE TABLE conferencia_chave (id INTEGER PRIMARY KEY CHECK (id = 1), cifrado TEXT NOT NULL)`;
}

/** Impede que o app grave com uma chave diferente da que já está em uso. */
async function conferirChave(banco: Banco): Promise<void> {
  await banco.consultar(
    "INSERT INTO conferencia_chave (id, cifrado) VALUES (1, $1) ON CONFLICT DO NOTHING",
    [banco.cifra.cifrar("ok", "conferencia")],
  );
  const [linha] = await banco.consultar<{ cifrado: string }>("SELECT cifrado FROM conferencia_chave");
  try {
    banco.cifra.decifrar(linha!.cifrado, "conferencia");
  } catch {
    throw new Error("CHAVE_DADOS não é a chave usada neste banco. Use a original.");
  }
}
