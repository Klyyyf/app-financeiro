import { useEffect, useState } from "react";
import { dataDeHoje } from "../src/dataDeHoje.ts";
import { type DadosDoMes, listarMes, mensagemDe } from "./api.ts";
import { Conta } from "./componentes/Conta.tsx";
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
  const [ajuda, setAjuda] = useState(false);
  // Só serve para o efeito abaixo rodar de novo depois de uma mudança.
  const [versao, setVersao] = useState(0);
  const recarregar = () => setVersao((v) => v + 1);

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

  if (ajuda) {
    return (
      <main>
        <Tutorial textoFinal="Fechar" onTerminar={() => setAjuda(false)} />
      </main>
    );
  }

  return (
    <main>
      <Conta nome={nome} onAjuda={() => setAjuda(true)} />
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
