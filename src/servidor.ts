import { join } from "node:path";
import express from "express";
import { criarApp } from "./app.ts";
import { abrirBanco } from "./banco.ts";
import { dataDeHoje } from "./dataDeHoje.ts";

const ENDERECO = "127.0.0.1";
const PORTA = 3000;

const RAIZ = join(import.meta.dirname, "..");

const banco = abrirBanco(join(RAIZ, "dados", "financeiro.db"));
const app = criarApp(banco, dataDeHoje);

// Entrega a tela compilada por "npm run build".
app.use(express.static(join(RAIZ, "dist")));

app.listen(PORTA, ENDERECO, (erro) => {
  if (erro) throw erro;
  console.log(`Servidor em http://${ENDERECO}:${PORTA}`);
});
