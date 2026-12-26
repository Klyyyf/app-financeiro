import { useEffect, useState } from "react";
import { dataDeHoje } from "../src/dataDeHoje.ts";
import { buscarEu, type DadosDoMes, listarMes, mensagemDe } from "./api.ts";
import { Conta } from "./componentes/Conta.tsx";
import { Convites } from "./componentes/Convites.tsx";
import { Lista } from "./componentes/Lista.tsx";
import { NovaLinha } from "./componentes/NovaLinha.tsx";
import { Rodape } from "./componentes/Rodape.tsx";
import { SeletorMes } from "./componentes/SeletorMes.tsx";
import { Totais } from "./componentes/Totais.tsx";
import { Tutorial } from "./componentes/Tutorial.tsx";

export function Painel({ nome }: { nome: string }) {
  const [mes, setMes] = useState(() => dataDeHoje().slice(0, 7));
  const [dados, setDados] = useState<DadosDoMes | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [tela, setTela] = useState<"inicio" | "ajuda" | "convites">("inicio");
  const [ehDono, setEhDono] = useState(false);
  // Só serve para o efeito abaixo rodar de novo depois de uma mudança.
  const [versao, setVersao] = useState(0);
  const recarregar = () => setVersao((v) => v + 1);

  useEffect(() => {
    // Se falhar, só não aparece o botão de convites.
    buscarEu()
      .then(({ dono }) => setEhDono(dono))
      .catch(() => {});
  }, []);

  useEffect(() => {
    // Se o mês mudar antes da resposta chegar, a resposta antiga é ignorada.
    let atual = true;
    listarMes(mes)
      .then((novos) => {
        if (!atual) return;
        setDados(novos);
        setErro(null);
      })
      .catch((e: unknown) => {
        if (atual) setErro(mensagemDe(e));
      });
    return () => {
      atual = false;
    };
  }, [mes, versao]);

  if (tela === "convites") {
    return (
      <main>
        <Convites onVoltar={() => setTela("inicio")} />
      </main>
    );
  }

  if (tela === "ajuda") {
    return (
      <main>
        <Tutorial textoFinal="Fechar" onTerminar={() => setTela("inicio")} />
      </main>
    );
  }

  return (
    <main>
      <Conta
        nome={nome}
        onAjuda={() => setTela("ajuda")}
        onConvites={ehDono ? () => setTela("convites") : undefined}
      />
      <NovaLinha
        onSalvar={(salvo) => {
          // Mostra o mês do lançamento, que pode não ser o que está aberto.
          setMes(salvo.data.slice(0, 7));
          recarregar();
        }}
      />
      <SeletorMes mes={mes} onMudar={setMes} />
      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}
      {dados?.mes === mes && (
        <>
          <Totais totais={dados.totais} />
          <Lista lancamentos={dados.lancamentos} onMudar={recarregar} />
        </>
      )}
      <Rodape />
    </main>
  );
}
