import type { Express } from "express";
import { criarApp } from "./app.ts";
import type { Banco } from "./banco.ts";
import type { Config } from "./config.ts";
import { criarLogin } from "./login.ts";

/** Junta banco, login e rotas. Usado no PC e na Vercel. */
export function prepararApp(banco: Banco, config: Config): Express {
  const { url, dono } = config;
  const login = criarLogin({ banco, ...config });
  return criarApp({ banco, login, url, dono, agora: () => new Date() });
}
