import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

export type Cifra = {
  /** O dono entra na conta: um texto copiado para outra pessoa não abre. */
  cifrar(texto: string, dono: string): string;
  /** Lança um erro se a chave ou o dono forem outros, ou se o texto mudou. */
  decifrar(cifrado: string, dono: string): string;
};

const ALGORITMO = "aes-256-gcm";
const TAMANHO_IV = 12;
const TAMANHO_SELO = 16;

/** Recebe a chave de 32 bytes em base64. */
export function criarCifra(chaveBase64: string): Cifra {
  const chave = Buffer.from(chaveBase64, "base64");
  if (chave.length !== 32) {
    throw new Error("CHAVE_DADOS precisa ter 32 bytes em base64. Veja o .env.exemplo.");
  }

  return {
    cifrar(texto, dono) {
      // Um número sorteado a cada vez faz valores iguais ficarem diferentes.
      const iv = randomBytes(TAMANHO_IV);
      const cifrador = createCipheriv(ALGORITMO, chave, iv).setAAD(Buffer.from(dono));
      const conteudo = Buffer.concat([cifrador.update(texto, "utf8"), cifrador.final()]);
      return Buffer.concat([iv, cifrador.getAuthTag(), conteudo]).toString("base64");
    },

    decifrar(cifrado, dono) {
      const bytes = Buffer.from(cifrado, "base64");
      const inicio = TAMANHO_IV + TAMANHO_SELO;
      const decifrador = createDecipheriv(ALGORITMO, chave, bytes.subarray(0, TAMANHO_IV), {
        authTagLength: TAMANHO_SELO,
      })
        .setAAD(Buffer.from(dono))
        .setAuthTag(bytes.subarray(TAMANHO_IV, inicio));
      return decifrador.update(bytes.subarray(inicio), undefined, "utf8") + decifrador.final("utf8");
    },
  };
}
