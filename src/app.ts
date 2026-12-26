import { fromNodeHeaders, toNodeHandler } from "better-auth/node";
import express, {
  type ErrorRequestHandler,
  type Express,
  type RequestHandler,
  type Response,
} from "express";
import type { Banco } from "./banco.ts";
import { listarCartoes } from "./cartoes.ts";
import {
  buscar,
  corrigir,
  excluir,
  listarDaFatura,
  listarDoAno,
  listarDoMes,
  mudarCategoria,
  salvar,
  somar,
} from "./lancamentos.ts";
import { classificar, lerCategoria } from "./categorias.ts";
import { dataDeHoje } from "./dataDeHoje.ts";
import { ehReserva, lerLinha } from "./lerLinha.ts";
import { podeEntrar } from "./convidados.ts";
import { lerId } from "./lerId.ts";
import type { Login } from "./login.ts";
import { ligarAoObjetivo, listarObjetivos, objetivoSemSaldo } from "./reservas.ts";
import { guardarRegra, listarRegras } from "./regras.ts";
import { resumirAno, resumirMes } from "./resumo.ts";
import { rotasAcesso } from "./rotasAcesso.ts";
import { rotasCartoes } from "./rotasCartoes.ts";
import { rotasConvidados } from "./rotasConvidados.ts";
import { rotasNotificacoes } from "./rotasNotificacoes.ts";
import { rotasReservas } from "./rotasReservas.ts";
import { proteger } from "./seguranca.ts";
import { validarLancamento } from "./validarLancamento.ts";

const MES = /^(?!0000)\d{4}-(0[1-9]|1[0-2])$/;
const NAO_ENCONTRADO = { erro: "Lançamento não encontrado." };

type Opcoes = {
  banco: Banco;
  login: Login;
  url: string;
  dono: string;
  agora: () => Date;
};

/** Monta as rotas. O que elas usam vem de fora para facilitar os testes. */
export function criarApp({ banco, login, url, dono, agora }: Opcoes): Express {
  const app = express();

  app.disable("x-powered-by");
  app.use(proteger(url));

  // Rotas de entrar, sair e consultar a sessão, prontas do Better Auth. Ficam
  // antes do express.json() porque ele mesmo lê o corpo da requisição.
  app.all("/api/auth/*splat", toNodeHandler(login));

  // Também antes da checagem, porque quem usa ainda não pode entrar.
  app.use("/api/acesso", rotasAcesso(banco, login, dono));

  // Daqui para baixo, só passa quem tem uma sessão válida no cookie e continua
  // na lista. Assim, tirar alguém dela vale na hora, mesmo já tendo entrado.
  app.use("/api", async (req, res, next) => {
    const sessao = await login.api.getSession({ headers: fromNodeHeaders(req.headers) });
    if (sessao === null) {
      res.status(401).json({ erro: "Entre na sua conta para continuar." });
      return;
    }
    if (!(await podeEntrar(banco, dono, sessao.user.email))) {
      res.status(403).json({ erro: "Este app é só para convidados." });
      return;
    }
    res.locals.usuarioId = sessao.user.id;
    res.locals.ehDono = sessao.user.email.toLowerCase() === dono;
    next();
  });

  // Converte o corpo JSON da requisição em objeto, disponível em req.body.
  app.use(express.json());

  // Diz à tela se deve mostrar o botão de convites.
  app.get("/api/eu", (_req, res) => {
    res.json({ dono: res.locals.ehDono });
  });

  // Esconder o botão não protege nada: quem barra os outros é o servidor.
  app.use("/api/convidados", soDono, rotasConvidados(banco, dono));
  app.use("/api/notificacoes", rotasNotificacoes(banco, soDono));

  app.use("/api/cartoes", rotasCartoes(banco));
  app.use("/api/reservas", rotasReservas(banco));

  app.get("/api/faturas/:cartao/:fatura", async (req, res) => {
    const { fatura } = req.params;
    const cartaoId = lerId(req.params.cartao);
    if (cartaoId === null || !MES.test(fatura)) {
      res.status(400).json({ erro: "Fatura inválida." });
      return;
    }
    // O cartão de outra pessoa dá uma fatura vazia, porque a busca é por dono.
    const lancamentos = await listarDaFatura(banco, usuarioDe(res), cartaoId, fatura);
    const { saldoCentavos } = somar(lancamentos);
    // Um estorno entra como ganho e diminui a fatura. O "|| 0" evita o -0.
    res.json({ totalCentavos: -saldoCentavos || 0, lancamentos });
  });

  app.post("/api/lancamentos", async (req, res) => {
    const linha: unknown = req.body?.linha;
    if (typeof linha !== "string") {
      res.status(400).json({ erro: "Envie a linha de texto do lançamento." });
      return;
    }
    const hoje = lerHoje(agora(), req.body.fuso);
    if (hoje === null) {
      res.status(400).json({ erro: "Fuso horário desconhecido." });
      return;
    }
    const [cartoes, { escolhas }] = await Promise.all([
      listarCartoes(banco, usuarioDe(res)),
      listarRegras(banco, usuarioDe(res)),
    ]);
    const resultado = lerLinha(linha, hoje, cartoes, escolhas);
    if (!resultado.ok) {
      res.status(400).json({ erro: resultado.erro });
      return;
    }
    const { parcelas } = resultado;
    let { lancamento } = resultado;
    if (ehReserva(lancamento)) {
      const ligacao = await ligarAoObjetivo(banco, usuarioDe(res), lancamento);
      if (!ligacao.ok) {
        res.status(400).json({ erro: ligacao.erro });
        return;
      }
      lancamento = ligacao.lancamento;
    }
    res.status(201).json(await salvar(banco, usuarioDe(res), lancamento, parcelas));
  });

  app.get("/api/lancamentos", async (req, res) => {
    const { mes } = req.query;
    if (typeof mes !== "string" || !MES.test(mes)) {
      res.status(400).json({ erro: "O mês precisa estar no formato AAAA-MM." });
      return;
    }
    const lancamentos = await listarDoMes(banco, usuarioDe(res), mes);
    res.json({ mes, totais: somar(lancamentos), lancamentos });
  });

  app.get("/api/resumo", async (req, res) => {
    const { ano } = req.query;
    if (typeof ano !== "string" || !/^(?!0000)\d{4}$/.test(ano)) {
      res.status(400).json({ erro: "O ano precisa estar no formato AAAA." });
      return;
    }
    const [lancamentos, { essenciais }] = await Promise.all([
      listarDoAno(banco, usuarioDe(res), ano),
      listarRegras(banco, usuarioDe(res)),
    ]);
    res.json(resumirAno(ano, lancamentos, essenciais));
  });

  app.get("/api/resumo/:mes", async (req, res) => {
    const { mes } = req.params;
    if (!MES.test(mes)) {
      res.status(400).json({ erro: "O mês precisa estar no formato AAAA-MM." });
      return;
    }
    const [lancamentos, { essenciais }] = await Promise.all([
      listarDoMes(banco, usuarioDe(res), mes),
      listarRegras(banco, usuarioDe(res)),
    ]);
    res.json(resumirMes(mes, lancamentos, essenciais));
  });

  app.put("/api/lancamentos/:id", async (req, res) => {
    const id = lerId(req.params.id);
    const usuarioId = usuarioDe(res);
    const atual = id === null ? null : await buscar(banco, usuarioId, id);
    if (atual === null) {
      res.status(404).json(NAO_ENCONTRADO);
      return;
    }
    const objetivos = await listarObjetivos(banco, usuarioId);
    const resultado = validarLancamento(req.body, await listarCartoes(banco, usuarioId), objetivos);
    if (!resultado.ok) {
      res.status(400).json({ erro: resultado.erro });
      return;
    }
    const { lancamento } = resultado;
    if (ehReserva(atual) !== ehReserva(lancamento)) {
      res.status(400).json({ erro: "Para trocar um gasto por uma reserva, exclua e lance de novo." });
      return;
    }
    const semSaldo = objetivoSemSaldo(objetivos, atual, lancamento);
    if (semSaldo) {
      res.status(400).json({ erro: `Não há tanto guardado em ${semSaldo.nome}.` });
      return;
    }
    const { categoria } = lancamento;
    const escolheu = categoria !== null && categoria !== atual.categoria;
    // Quem arruma "ifod" para "ifood" espera que a categoria acompanhe.
    const semPalpite = categoria === "Outros" && lancamento.descricao !== atual.descricao;
    if (lancamento.tipo === "gasto" && !escolheu && (categoria === null || semPalpite)) {
      const { escolhas } = await listarRegras(banco, usuarioId);
      lancamento.categoria = classificar(lancamento.descricao, escolhas);
    }
    const corrigido = await corrigir(banco, usuarioId, atual.id, lancamento);
    if (corrigido === null) {
      res.status(404).json(NAO_ENCONTRADO);
      return;
    }
    // A categoria é da compra, então vale para todas as parcelas.
    if (corrigido.parcela && corrigido.categoria !== null) {
      await mudarCategoria(banco, usuarioId, corrigido.id, corrigido.categoria);
    }
    if (escolheu) await guardarRegra(banco, usuarioId, { texto: corrigido.descricao, categoria });
    res.json(corrigido);
  });

  // Troca a categoria e aprende com isso: os próximos com o mesmo nome já entram
  // nela. Os antigos só mudam com "todos", depois de a tela perguntar.
  app.put("/api/lancamentos/:id/categoria", async (req, res) => {
    const usuarioId = usuarioDe(res);
    const id = lerId(req.params.id);
    const categoria = lerCategoria(req.body?.categoria);
    if (categoria === null) {
      res.status(400).json({ erro: "Categoria desconhecida." });
      return;
    }
    const todos = req.body.todos === true;
    const mudanca =
      id === null ? null : await mudarCategoria(banco, usuarioId, id, categoria, todos);
    if (mudanca === null) {
      res.status(404).json(NAO_ENCONTRADO);
      return;
    }
    await guardarRegra(banco, usuarioId, { texto: mudanca.descricao, categoria });
    res.json({ outros: mudanca.outros });
  });

  app.get("/api/categorias", async (_req, res) => {
    res.json((await listarRegras(banco, usuarioDe(res))).essenciais);
  });

  app.put("/api/categorias", async (req, res) => {
    const categoria = lerCategoria(req.body?.categoria);
    const essencial: unknown = req.body?.essencial;
    if (categoria === null || (essencial !== null && typeof essencial !== "boolean")) {
      res.status(400).json({ erro: "Diga a categoria e se ela é essencial." });
      return;
    }
    await guardarRegra(banco, usuarioDe(res), { categoria, essencial });
    res.status(204).end();
  });

  app.delete("/api/lancamentos/:id", async (req, res) => {
    const id = lerId(req.params.id);
    const usuarioId = usuarioDe(res);
    const atual = id === null ? null : await buscar(banco, usuarioId, id);
    if (atual && ehReserva(atual)) {
      const semSaldo = objetivoSemSaldo(await listarObjetivos(banco, usuarioId), atual, null);
      if (semSaldo) {
        const erro = `Parte desse valor já foi retirada de ${semSaldo.nome}. Exclua a retirada antes.`;
        res.status(400).json({ erro });
        return;
      }
    }
    if (atual === null || !(await excluir(banco, usuarioId, atual.id))) {
      res.status(404).json(NAO_ENCONTRADO);
      return;
    }
    res.status(204).end();
  });

  app.use(tratarErro);
  return app;
}

const soDono: RequestHandler = (_req, res, next) => {
  if (res.locals.ehDono) next();
  else res.status(403).json({ erro: "Só o dono do app gerencia os convites." });
};

/** Calcula o "hoje" de quem está usando. Devolve null se o fuso não existir. */
function lerHoje(agora: Date, fuso: unknown): string | null {
  if (typeof fuso !== "string") return null;
  try {
    return dataDeHoje(agora, fuso);
  } catch {
    return null;
  }
}

/** Id de quem fez a requisição, colocado em res.locals pela checagem de sessão. */
function usuarioDe(res: Response): string {
  return res.locals.usuarioId;
}

// O Express reconhece um tratador de erros pelos quatro parâmetros.
const tratarErro: ErrorRequestHandler = (erro, _req, res, _next) => {
  if (erro.status >= 400 && erro.status < 500) {
    res.status(erro.status).json({ erro: "Requisição inválida." });
    return;
  }
  console.error(erro);
  res.status(500).json({ erro: "Erro interno do servidor." });
};
