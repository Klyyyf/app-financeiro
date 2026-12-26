import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { abrirLocal } from "./banco.ts";
import { criarCifra } from "./cifra.ts";
import { listarDoMes, salvar } from "./lancamentos.ts";
import { CIFRA, criarUsuario } from "./testes/usuarios.ts";

let pasta: string;

beforeEach(() => {
  pasta = mkdtempSync(join(tmpdir(), "app-financeiro-"));
});

afterEach(() => {
  // No Windows, um arquivo recém-fechado pode ficar preso por um instante.
  rmSync(pasta, { recursive: true, maxRetries: 10 });
});

test("cria a pasta, mantém os lançamentos ao reabrir e recusa outra chave ou versão mais nova", async () => {
  const caminho = join(pasta, "dados", "teste");

  const primeiro = await abrirLocal(CIFRA, caminho);
  await criarUsuario(primeiro, "ana");
  const salvo = await salvar(primeiro, "ana", {
    tipo: "gasto",
    valorCentavos: 3500,
    descricao: "ifood",
    data: "2026-12-22",
    formaPagamento: "crédito",
    cartaoId: null,
    fatura: null,
    parcela: null,
    categoria: "Restaurantes",
    objetivoId: null,
    recebido: false,
  });
  await primeiro.fechar();

  const segundo = await abrirLocal(CIFRA, caminho);
  expect(await listarDoMes(segundo, "ana", "2026-12")).toEqual([salvo]);
  const outra = criarCifra(Buffer.alloc(32, 2).toString("base64"));
  await segundo.fechar();
  await expect(abrirLocal(outra, caminho)).rejects.toThrow("CHAVE_DADOS");

  const terceiro = await abrirLocal(CIFRA, caminho);
  await terceiro.executar("INSERT INTO migracoes (versao) VALUES (999)");
  await terceiro.fechar();

  await expect(abrirLocal(CIFRA, caminho)).rejects.toThrow("versão mais nova");
}, 30_000);

test("executar desfaz tudo quando um dos comandos falha", async () => {
  const banco = await abrirLocal(CIFRA);
  await expect(banco.executar("CREATE TABLE teste (id INTEGER); SELECT 1/0")).rejects.toThrow();
  expect(await banco.consultar("SELECT to_regclass('teste') AS tabela")).toEqual([
    { tabela: null },
  ]);
  await banco.fechar();
}, 30_000);

test("a migração cifra os lançamentos antigos sem perder nenhum", async () => {
  const caminho = join(pasta, "antigo");
  const banco = await abrirLocal(CIFRA, caminho);
  await criarUsuario(banco, "ana");
  // Volta a tabela ao formato anterior à cifra, com lançamentos legíveis.
  await banco.executar(`
    DROP TABLE conferencia_chave, "rateLimit", convidados, cartoes, objetivos, regras, pedidos_acesso;
    ALTER TABLE "user" DROP COLUMN "novidadesVistas";
    ALTER TABLE lancamentos DROP COLUMN conteudo, DROP COLUMN compra,
      ADD COLUMN valor_centavos BIGINT, ADD COLUMN descricao TEXT, ADD COLUMN forma_pagamento TEXT;
    INSERT INTO lancamentos (tipo, data, usuario_id, valor_centavos, descricao, forma_pagamento)
      VALUES ('gasto', '2026-12-01', 'ana', 3590, 'pão d''água', 'pix'),
             ('ganho', '2026-12-02', 'ana', 300000, 'salário', NULL);
    DELETE FROM migracoes WHERE versao >= 4`);
  await banco.fechar();

  const migrado = await abrirLocal(CIFRA, caminho);
  expect(await listarDoMes(migrado, "ana", "2026-12")).toMatchObject([
    { tipo: "ganho", valorCentavos: 300000, descricao: "salário", formaPagamento: null, categoria: null },
    { tipo: "gasto", valorCentavos: 3590, descricao: "pão d'água", formaPagamento: "pix", categoria: "Mercado" },
  ]);
  await migrado.fechar();
}, 30_000);
