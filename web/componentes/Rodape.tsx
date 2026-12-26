import { useState } from "react";
import { login } from "../login.ts";

export function Rodape() {
  const [erro, setErro] = useState<string | null>(null);

  async function excluirConta() {
    const aviso = "Excluir sua conta e TODOS os seus lançamentos? Isso não pode ser desfeito.";
    if (!window.confirm(aviso)) return;

    const { error } = await login.deleteUser();
    if (!error) {
      // Recarrega para não sobrar nada da conta na memória da página.
      location.assign("/");
    } else if (error.code === "SESSION_NOT_FRESH" || error.code === "SESSION_EXPIRED") {
      setErro("Por segurança, saia, entre de novo e repita a exclusão.");
    } else {
      setErro("Não foi possível excluir a conta. Tente de novo.");
    }
  }

  return (
    <footer>
      <a href="/privacidade.html">Privacidade</a>
      <button type="button" className="discreto" onClick={excluirConta}>
        Excluir conta
      </button>
      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}
    </footer>
  );
}
