// Roda antes de a página aparecer, para ela não piscar na cor errada. Fica num
// arquivo porque o app não aceita scripts escritos dentro do HTML.
try {
  const tema = localStorage.getItem("tema");
  if (tema === "claro" || tema === "escuro") document.documentElement.dataset.tema = tema;
} catch {
  // Sem acesso ao armazenamento, vale o tema do aparelho.
}
