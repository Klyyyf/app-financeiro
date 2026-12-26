import { spawn } from "node:child_process";
import express from "express";
import { criarApp } from "./app.ts";
import { abrirBanco } from "./banco.ts";
import { lerConfig } from "./config.ts";
import { dataDeHoje } from "./dataDeHoje.ts";

const ENDERECO = "127.0.0.1";

const { porta, banco, tela } = lerConfig(process.env);
const url = `http://${ENDERECO}:${porta}`;
const abrir = process.argv.includes("--abrir");

const app = criarApp(abrirBanco(banco), dataDeHoje);

// Entrega a tela compilada por "npm run build".
app.use(express.static(tela));

app.listen(porta, ENDERECO, (erro) => {
  // Porta ocupada ao usar o atalho significa que o app já está ligado.
  const jaLigado = abrir && (erro as NodeJS.ErrnoException)?.code === "EADDRINUSE";
  if (erro && !jaLigado) throw erro;

  console.log(`Servidor em ${url}`);
  console.log(`Banco em ${banco}`);
  if (abrir) spawn("explorer.exe", [url]);
});
