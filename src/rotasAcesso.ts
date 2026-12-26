import { fromNodeHeaders } from "better-auth/node";
import { type Request, Router } from "express";
import { jaPediu, lerCookie, type Pessoa, pedirAcesso } from "./acesso.ts";
import type { Banco } from "./banco.ts";
import { podeEntrar } from "./convidados.ts";
import type { Login } from "./login.ts";

const SEM_IDENTIDADE = { erro: "Entre com o Google de novo para pedir acesso." };

/** Pedido de quem ainda não pode entrar. O e-mail nunca vem do corpo. */
export function rotasAcesso(banco: Banco, login: Login, dono: string): Router {
  const rotas = Router();

  /** Usa a sessão de quem perdeu o convite, ou o cookie de quem nunca teve um. */
  async function identificar(req: Request): Promise<Pessoa | null> {
    const sessao = await login.api.getSession({ headers: fromNodeHeaders(req.headers) });
    if (sessao) return { email: sessao.user.email, nome: sessao.user.name };
    return lerCookie(banco, req.headers.cookie);
  }

  async function situacaoDe({ email }: Pessoa) {
    if (await podeEntrar(banco, dono, email)) return "liberado";
    return (await jaPediu(banco, email)) ? "pedido" : "nenhum";
  }

  rotas.get("/", async (req, res) => {
    const pessoa = await identificar(req);
    if (pessoa === null) res.status(401).json(SEM_IDENTIDADE);
    else res.json({ email: pessoa.email, situacao: await situacaoDe(pessoa) });
  });

  rotas.post("/", async (req, res) => {
    const pessoa = await identificar(req);
    if (pessoa === null) {
      res.status(401).json(SEM_IDENTIDADE);
      return;
    }
    const jaPode = await podeEntrar(banco, dono, pessoa.email);
    if (!jaPode && !(await pedirAcesso(banco, pessoa))) {
      res.status(503).json({ erro: "Há pedidos demais esperando resposta. Tente outro dia." });
      return;
    }
    res.json({ email: pessoa.email, situacao: await situacaoDe(pessoa) });
  });

  return rotas;
}
