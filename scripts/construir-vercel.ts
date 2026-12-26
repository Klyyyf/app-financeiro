// Monta a pasta .vercel/output no formato que a Vercel publica direto:
// https://vercel.com/docs/build-output-api
import { cpSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { build } from "vite";
import { CABECALHOS } from "../src/seguranca.ts";

const RAIZ = join(import.meta.dirname, "..");
const SAIDA = join(RAIZ, ".vercel", "output");
const FUNCAO = join(SAIDA, "functions", "api.func");

rmSync(SAIDA, { recursive: true, force: true });
mkdirSync(FUNCAO, { recursive: true });

// A tela, já compilada por "npm run build".
cpSync(join(RAIZ, "dist"), join(SAIDA, "static"), { recursive: true });

// O servidor inteiro, com as dependências, num arquivo só.
await build({
  root: RAIZ,
  configFile: false,
  logLevel: "warn",
  ssr: { noExternal: true },
  build: {
    ssr: "src/vercel.ts",
    outDir: FUNCAO,
    target: "node22",
    rolldownOptions: {
      // Só servem para desenvolvimento ou são opcionais, e nunca rodam lá.
      external: ["@electric-sql/pglite", "pg-native"],
      output: { entryFileNames: "index.mjs", chunkFileNames: "[name]-[hash].mjs" },
    },
  },
});

gravar(join(FUNCAO, ".vc-config.json"), {
  runtime: "nodejs22.x",
  handler: "index.mjs",
  launcherType: "Nodejs",
  // Washington, D.C., ao lado do banco no Neon.
  regions: ["iad1"],
  maxDuration: 30,
});

gravar(join(SAIDA, "config.json"), {
  version: 3,
  routes: [
    { src: "/(.*)", headers: CABECALHOS, continue: true },
    { handle: "filesystem" },
    { src: "/api/(.*)", dest: "/api" },
  ],
});

function gravar(caminho: string, dados: unknown): void {
  writeFileSync(caminho, JSON.stringify(dados, null, 2));
}
