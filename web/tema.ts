export const TEMAS = ["sistema", "claro", "escuro"] as const;
export type Tema = (typeof TEMAS)[number];

/** O tema escolhido, que public/tema.js já aplicou ao abrir a página. */
export function lerTema(): Tema {
  return TEMAS.find((t) => t === document.documentElement.dataset.tema) ?? "sistema";
}

/** Aplica e guarda a escolha neste navegador. */
export function mudarTema(tema: Tema): void {
  if (tema === "sistema") delete document.documentElement.dataset.tema;
  else document.documentElement.dataset.tema = tema;
  try {
    localStorage.setItem("tema", tema);
  } catch {
    // Sem armazenamento, a escolha vale até fechar a página.
  }
}
