/** Tira acentos e maiúsculas, para comparar o que as pessoas digitam. */
export function normalizar(texto: string): string {
  return texto.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}
