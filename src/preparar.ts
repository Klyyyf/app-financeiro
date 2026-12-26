import type { Express } from "express";
import { criarApp } from "./app.ts";
import type { Banco } from "./banco.ts";
import type { Config } from "./config.ts";
import { criarLogin } from "./login.ts";

/** Junta banco, login e rotas. Usado no PC e na Vercel. */
export function prepararApp(banco: Banco, config: Config): Express {
  if (config.convidados.size === 0) {
    console.warn("EMAILS_PERMITIDOS está vazio: ninguém consegue entrar.");
  }
  const { url, convidados } = config;
  const login = criarLogin({ banco, ...config });
  return criarApp({ banco, login, url, convidados, agora: () => new Date() });
}
