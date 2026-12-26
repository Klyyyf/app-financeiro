import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  build: { outDir: "../dist", emptyOutDir: true },
  server: {
    host: "127.0.0.1",
    // Em desenvolvimento, repassa a API ao Express e evita configurar CORS.
    proxy: { "/api": "http://127.0.0.1:3211" },
    // Não deixa o Vite servir o resto do projeto, como a pasta dados/.
    fs: { allow: [".", "../src", "../node_modules"] },
  },
});
