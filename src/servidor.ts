import { join } from "node:path";
import { criarApp } from "./app.ts";
import { abrirBanco } from "./banco.ts";

const ENDERECO = "127.0.0.1";
const PORTA = 3000;

const banco = abrirBanco(join(import.meta.dirname, "..", "dados", "financeiro.db"));

criarApp(banco, dataDeHoje).listen(PORTA, ENDERECO, (erro) => {
  if (erro) throw erro;
  console.log(`Servidor em http://${ENDERECO}:${PORTA}/api/lancamentos`);
});

/** Usa o fuso do computador; toISOString() usaria UTC e viraria o dia às 21h. */
function dataDeHoje(): string {
  const agora = new Date();
  const mes = String(agora.getMonth() + 1).padStart(2, "0");
  const dia = String(agora.getDate()).padStart(2, "0");
  return `${agora.getFullYear()}-${mes}-${dia}`;
}
