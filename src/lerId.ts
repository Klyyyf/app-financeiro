/** Devolve null para um id que a coluna INTEGER do banco não aceita. */
export function lerId(texto: string): number | null {
  const id = Number(texto);
  return Number.isInteger(id) && id > 0 && id <= 2_147_483_647 ? id : null;
}
