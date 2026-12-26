import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { abrirLocal } from "./banco.ts";
import { listarDoMes, salvar } from "./lancamentos.ts";
import { criarUsuario } from "./testes/usuarios.ts";

let pasta: string;

beforeEach(() => {
  pasta = mkdtempSync(join(tmpdir(), "app-financeiro-"));
});

afterEach(() => {
  rmSync(pasta, { recursive: true });
});

test("cria a pasta, mantém os lançamentos ao reabrir e recusa versão mais nova", async () => {
  const caminho = join(pasta, "dados", "teste");

  const primeiro = await abrirLocal(caminho);
  await criarUsuario(primeiro, "ana");
  const salvo = await salvar(primeiro, "ana", {
    tipo: "gasto",
    valorCentavos: 3500,
    descricao: "ifood",
    data: "2026-12-22",
    formaPagamento: "crédito",
  });
  await primeiro.fechar();

  const segundo = await abrirLocal(caminho);
  expect(await listarDoMes(segundo, "ana", "2026-12")).toEqual([salvo]);
  await segundo.executar("INSERT INTO migracoes (versao) VALUES (999)");
  await segundo.fechar();

  await expect(abrirLocal(caminho)).rejects.toThrow("versão mais nova");
}, 30_000);

test("executar desfaz tudo quando um dos comandos falha", async () => {
  const banco = await abrirLocal();
  await expect(banco.executar("CREATE TABLE teste (id INTEGER); SELECT 1/0")).rejects.toThrow();
  expect(await banco.consultar("SELECT to_regclass('teste') AS tabela")).toEqual([
    { tabela: null },
  ]);
  await banco.fechar();
}, 30_000);
