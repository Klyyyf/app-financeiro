/** Valores redondos para o eixo, em centavos: de 0 até cobrir o máximo, em até 4 passos. */
export function marcasDoEixo(maximoCentavos: number): number[] {
  // O passo cresce em 1, 2, 5, 10, 20, 50... reais.
  const fatores = [2, 2.5, 2];
  let passo = 100;
  for (let i = 0; passo * 4 < maximoCentavos; i++) passo *= fatores[i % 3]!;
  const passos = Math.max(1, Math.ceil(maximoCentavos / passo));
  return Array.from({ length: passos + 1 }, (_, i) => i * passo);
}
