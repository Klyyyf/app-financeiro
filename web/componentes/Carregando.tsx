/**
 * Ocupa o lugar do que ainda vem do servidor, para a tela não ficar vazia nem
 * pular quando a resposta chega.
 */
export function Carregando() {
  return (
    <div className="carregando" role="status">
      <span className="so-leitor">Carregando…</span>
      <div className="painel" />
      <div className="painel" />
    </div>
  );
}
