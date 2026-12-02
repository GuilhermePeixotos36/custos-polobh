/**
 * RASCUNHO DE SEGURANÇA (02/12/2026): o que a pessoa digitou e ainda não salvou fica guardado
 * NESTE navegador, para não se perder com a internet caindo, a aba fechada sem querer, a página
 * recarregada ou um erro ao salvar. Ao reabrir o documento, o app oferece restaurar.
 *
 * Fica só no aparelho de quem digitou (localStorage) e some ao salvar ou ao descartar. Rascunho
 * com mais de 7 dias é ignorado e apagado. Sem acesso ao armazenamento (janela anônima, bloqueio),
 * tudo aqui vira silêncio: o app funciona igual, só sem a rede de proteção.
 */
const PREFIXO = "polobh:rascunho:";
const VALIDADE_MS = 7 * 24 * 60 * 60 * 1000;

export interface Rascunho<T> {
  /** O documento com o que a pessoa digitou. */
  valor: T;
  /** O documento como estava quando ela começou (para juntar com o que mudou depois). */
  base: T;
  /** Quando foi guardado (ms). */
  em: number;
}

export function guardarRascunho<T>(chave: string, valor: T, base: T): void {
  try {
    localStorage.setItem(PREFIXO + chave, JSON.stringify({ valor, base, em: Date.now() }));
  } catch {
    /* sem armazenamento: segue sem rascunho */
  }
}

export function lerRascunho<T>(chave: string): Rascunho<T> | null {
  try {
    const bruto = localStorage.getItem(PREFIXO + chave);
    if (!bruto) return null;
    const r = JSON.parse(bruto) as Rascunho<T>;
    if (!r || typeof r.em !== "number" || Date.now() - r.em > VALIDADE_MS) {
      localStorage.removeItem(PREFIXO + chave);
      return null;
    }
    return r;
  } catch {
    return null;
  }
}

export function apagarRascunho(chave: string): void {
  try {
    localStorage.removeItem(PREFIXO + chave);
  } catch {
    /* nada a fazer */
  }
}
