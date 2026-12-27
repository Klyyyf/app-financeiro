import { useCallback, useEffect, useRef, useState } from "react";
import type { Pedido } from "../../src/acesso.ts";
import type { Notificacoes as Dados } from "../../src/rotasNotificacoes.ts";
import { mensagemDe, notificacoes as api } from "../api.ts";
import { formatarData } from "../formato.ts";
import { confirmar } from "./Confirmacao.tsx";
import { Icone } from "./Icone.tsx";

/** O sino e a lista que sai dele. */
export function Notificacoes() {
  const [dados, setDados] = useState<Dados | null>(null);
  const [aberto, setAberto] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const area = useRef<HTMLDivElement>(null);
  const botao = useRef<HTMLButtonElement>(null);

  const carregar = useCallback(async () => {
    try {
      setDados(await api.listar());
      setErro(null);
    } catch (e) {
      setErro(mensagemDe(e));
    }
  }, []);

  // Busca ao abrir o app e sempre que a pessoa volta para a aba.
  useEffect(() => {
    const aoVoltar = () => {
      if (document.visibilityState === "visible") void carregar();
    };
    aoVoltar();
    document.addEventListener("visibilitychange", aoVoltar);
    return () => document.removeEventListener("visibilitychange", aoVoltar);
  }, [carregar]);

  const novas = dados?.novidades.filter((n) => n.nova).length ?? 0;
  const pedidos = dados?.pedidos ?? [];
  // Com a lista aberta, as novidades já estão sendo vistas.
  const total = pedidos.length + (aberto ? 0 : novas);

  function abrir() {
    setAberto(true);
    // Se falhar, elas só continuam marcadas como novas.
    if (novas > 0) api.marcarVistas().catch(() => {});
  }

  const fechar = useCallback(() => {
    setAberto(false);
    // O destaque das novas só sai agora, para dar tempo de ver quais eram.
    setDados((d) => d && { ...d, novidades: d.novidades.map((n) => ({ ...n, nova: false })) });
  }, []);

  useEffect(() => {
    if (!aberto) return;
    const aoClicar = (e: PointerEvent) => {
      const alvo = e.target as Element;
      if (!area.current?.contains(alvo) && !alvo.closest("dialog")) fechar();
    };
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || (e.target as Element).closest("dialog")) return;
      fechar();
      botao.current?.focus();
    };
    document.addEventListener("pointerdown", aoClicar);
    document.addEventListener("keydown", aoTeclar);
    return () => {
      document.removeEventListener("pointerdown", aoClicar);
      document.removeEventListener("keydown", aoTeclar);
    };
  }, [aberto, fechar]);

  async function responder({ id, email }: Pedido, resposta: "aceitar" | "recusar") {
    if (resposta === "recusar") {
      const sim = await confirmar({
        titulo: "Recusar o pedido?",
        texto: `${email} não vai poder pedir de novo, mas você ainda pode convidar essa pessoa.`,
        acao: "Recusar",
      });
      if (!sim) return;
    }
    try {
      await api.responder(id, resposta);
      await carregar();
    } catch (e) {
      setErro(mensagemDe(e));
    }
  }

  return (
    <div className="notificacoes" ref={area}>
      <button
        ref={botao}
        type="button"
        className="so-icone"
        aria-expanded={aberto}
        aria-label={total > 0 ? `Notificações, ${total} para ver` : "Notificações"}
        onClick={aberto ? fechar : abrir}
      >
        <Icone nome="sino" />
        {total > 0 && <span className="contador">{total > 9 ? "9+" : total}</span>}
      </button>
      {aberto && (
        <section className="painel" aria-label="Notificações">
          {erro && (
            <p className="erro" role="alert">
              {erro}
            </p>
          )}
          {pedidos.length > 0 && (
            <>
              <h2>Pedidos de acesso</h2>
              <ul>
                {pedidos.map((pedido) => (
                  <li key={pedido.id}>
                    <strong>{pedido.nome || "Sem nome"}</strong>
                    <p>{pedido.email}</p>
                    <small>{formatarData(pedido.data)}</small>
                    <span className="acoes">
                      <button
                        type="button"
                        className="principal"
                        aria-label={`Aceitar ${pedido.email}`}
                        onClick={() => responder(pedido, "aceitar")}
                      >
                        Aceitar
                      </button>
                      <button
                        type="button"
                        aria-label={`Recusar ${pedido.email}`}
                        onClick={() => responder(pedido, "recusar")}
                      >
                        Recusar
                      </button>
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
          <h2>Novidades</h2>
          <ul>
            {dados?.novidades.map(({ id, titulo, texto, data, nova }) => (
              <li key={id}>
                <strong>{titulo}</strong> {nova && <span className="nova">nova</span>}
                <p>{texto}</p>
                <small>{formatarData(data)}</small>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
