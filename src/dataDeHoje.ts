/**
 * Data de hoje (AAAA-MM-DD) no fuso indicado, como "America/Sao_Paulo".
 * Sem fuso, vale o do computador. Um fuso que não existe lança RangeError.
 */
export function dataDeHoje(agora = new Date(), fuso?: string): string {
  // O formato sueco é o próprio AAAA-MM-DD. Já toISOString() usaria UTC, e no
  // Brasil o dia viraria às 21h.
  return new Intl.DateTimeFormat("sv-SE", { timeZone: fuso }).format(agora);
}
