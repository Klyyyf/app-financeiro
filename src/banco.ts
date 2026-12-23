import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";

/**
 * Mudanças na estrutura do banco, em ordem. Cada uma roda uma única vez.
 * Nunca edite uma que já rodou: acrescente outra no fim da lista.
 */
const MIGRACOES = [
  `CREATE TABLE lancamentos (
    id INTEGER PRIMARY KEY,
    tipo TEXT NOT NULL CHECK (tipo IN ('gasto', 'ganho')),
    valor_centavos INTEGER NOT NULL CHECK (valor_centavos > 0),
    descricao TEXT NOT NULL CHECK (trim(descricao) <> ''),
    data TEXT NOT NULL CHECK (data IS date(data)),
    forma_pagamento TEXT
  ) STRICT`,
];

/** Abre o banco e atualiza a estrutura. Use ":memory:" nos testes. */
export function abrirBanco(caminho: string): DatabaseSync {
  if (caminho !== ":memory:") {
    mkdirSync(dirname(caminho), { recursive: true });
  }
  const banco = new DatabaseSync(caminho);
  try {
    migrar(banco);
  } catch (erro) {
    banco.close();
    throw erro;
  }
  return banco;
}

function migrar(banco: DatabaseSync): void {
  // user_version é um número que o SQLite reserva para uso do aplicativo.
  const versao = Number(banco.prepare("PRAGMA user_version").get()?.user_version);
  if (versao > MIGRACOES.length) {
    throw new Error("O banco foi criado por uma versão mais nova do app.");
  }

  for (const [indice, sql] of MIGRACOES.entries()) {
    if (indice < versao) continue;
    // A transação garante que a mudança entra inteira ou não entra.
    banco.exec("BEGIN");
    try {
      banco.exec(sql);
      banco.exec(`PRAGMA user_version = ${indice + 1}`);
      banco.exec("COMMIT");
    } catch (erro) {
      banco.exec("ROLLBACK");
      throw erro;
    }
  }
}
