import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:http";
import express, { type Express } from "express";
import { criarApp } from "./app.ts";
import { abrirLocal, abrirServidor } from "./banco.ts";
import { criarCifra } from "./cifra.ts";
import { lerConfig } from "./config.ts";
import { criarLogin } from "./login.ts";

const config = lerConfig(process.env);
const { porta, endereco, url, urlBanco, pastaBanco, convidados } = config;
const abrir = process.argv.includes("--abrir");

// Ocupa a porta antes de abrir o banco: dois processos na mesma pasta de dados
// poderiam corrompê-la, e a porta ocupada mostra que o app já está ligado.
const { promise: appPronto, resolve: avisarPronto } = Promise.withResolvers<Express>();
const servidor = createServer(async (req, res) => {
  // Requisições que chegam com o banco ainda abrindo esperam aqui.
  (await appPronto)(req, res);
});
try {
  servidor.listen(porta, endereco);
  await once(servidor, "listening");
} catch (erro) {
  if (!abrir || (erro as NodeJS.ErrnoException).code !== "EADDRINUSE") throw erro;
  abrirNavegador();
  process.exit();
}

const cifra = criarCifra(config.chaveDados);
const banco = urlBanco
  ? await abrirServidor(urlBanco, cifra)
  : await abrirLocal(cifra, pastaBanco);
const login = criarLogin({ banco, ...config });
const app = criarApp({ banco, login, url, convidados, agora: () => new Date() });

// Entrega a tela compilada por "npm run build".
app.use(express.static(config.tela));
avisarPronto(app);

console.log(`API em http://${endereco}:${porta}, tela em ${url}`);
console.log(urlBanco ? "Banco no servidor PostgreSQL" : `Banco em ${pastaBanco}`);
if (convidados.size === 0) console.warn("EMAILS_PERMITIDOS está vazio: ninguém consegue entrar.");
if (abrir) abrirNavegador();

function abrirNavegador(): void {
  spawn("explorer.exe", [url], { detached: true, stdio: "ignore" }).unref();
}
