import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:http";
import express, { type Express } from "express";
import { criarApp } from "./app.ts";
import { abrirLocal, abrirServidor } from "./banco.ts";
import { lerConfig } from "./config.ts";
import { dataDeHoje } from "./dataDeHoje.ts";

const ENDERECO = "127.0.0.1";

const { porta, urlBanco, pastaBanco, tela } = lerConfig(process.env);
const url = `http://${ENDERECO}:${porta}`;
const abrir = process.argv.includes("--abrir");

// Ocupa a porta antes de abrir o banco: dois processos na mesma pasta de dados
// poderiam corrompê-la, e a porta ocupada mostra que o app já está ligado.
const { promise: appPronto, resolve: avisarPronto } = Promise.withResolvers<Express>();
const servidor = createServer(async (req, res) => {
  // Requisições que chegam com o banco ainda abrindo esperam aqui.
  (await appPronto)(req, res);
});
try {
  servidor.listen(porta, ENDERECO);
  await once(servidor, "listening");
} catch (erro) {
  if (!abrir || (erro as NodeJS.ErrnoException).code !== "EADDRINUSE") throw erro;
  abrirNavegador();
  process.exit();
}

const banco = urlBanco ? await abrirServidor(urlBanco) : await abrirLocal(pastaBanco);
const app = criarApp(banco, dataDeHoje);

// Entrega a tela compilada por "npm run build".
app.use(express.static(tela));
avisarPronto(app);

console.log(`Servidor em ${url}`);
console.log(urlBanco ? "Banco no servidor PostgreSQL" : `Banco em ${pastaBanco}`);
if (abrir) abrirNavegador();

function abrirNavegador(): void {
  spawn("explorer.exe", [url], { detached: true, stdio: "ignore" }).unref();
}
