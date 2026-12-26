import { once } from "node:events";
import { createServer } from "node:http";
import express, { type Express } from "express";
import { abrirLocal } from "./banco.ts";
import { criarCifra } from "./cifra.ts";
import { lerConfig } from "./config.ts";
import { prepararApp } from "./preparar.ts";

const ENDERECO = "127.0.0.1";

const config = lerConfig(process.env);
const { porta, url } = config;

// Ocupa a porta antes de abrir o banco, que demora.
const { promise: appPronto, resolve: avisarPronto } = Promise.withResolvers<Express>();
const servidor = createServer(async (req, res) => {
  // Requisições que chegam com o banco ainda abrindo esperam aqui.
  (await appPronto)(req, res);
});
servidor.listen(porta, ENDERECO);
await once(servidor, "listening");

// Só para testes: o banco fica na memória e some ao fechar. O do site, em
// DATABASE_URL, nunca é usado aqui, para um teste não parar lá.
const banco = await abrirLocal(criarCifra(config.chaveDados));
const app = prepararApp(banco, config);

// Entrega a tela compilada por "npm run build".
app.use(express.static(config.tela));
avisarPronto(app);

console.log(`API em http://${ENDERECO}:${porta}, tela em ${url}`);
console.log("Banco de teste, na memória: tudo é apagado ao fechar esta janela.");
