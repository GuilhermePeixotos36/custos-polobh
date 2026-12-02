/**
 * Os dois valores têm o MESMO CONTEÚDO, sem importar a ordem das chaves dos objetos (02/12/2026).
 *
 * `JSON.stringify(a) === JSON.stringify(b)` parece comparar conteúdo, mas compara texto — e a ordem
 * das chaves entra no texto. O Postgres devolve um `jsonb` com as chaves reordenadas (pelo tamanho
 * do nome), e o app monta os mesmos objetos em outra ordem: a comparação dizia "mudou" para o que
 * não tinha mudado. Foi assim que salvar a EC passou a regravar TODAS as OS ativas dela, e a OS
 * aberta na tela de outra pessoa caía no aviso de "alterada por outra pessoa".
 *
 * A ordem dos itens de uma LISTA continua valendo (lista reordenada é mudança). `undefined` numa
 * chave conta como chave ausente, como no JSON.
 */
export function mesmoConteudo(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== typeof b || a === null || b === null || typeof a !== "object") {
    // Números: 1 e 1.0 são o mesmo; NaN nunca chega aqui vindo do banco.
    return false;
  }
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a)) {
    const lb = b as unknown[];
    return a.length === lb.length && a.every((v, i) => mesmoConteudo(v, lb[i]));
  }
  const oa = a as Record<string, unknown>;
  const ob = b as Record<string, unknown>;
  const chaves = (o: Record<string, unknown>) => Object.keys(o).filter((k) => o[k] !== undefined);
  const ka = chaves(oa);
  const kb = chaves(ob);
  return ka.length === kb.length && ka.every((k) => Object.prototype.hasOwnProperty.call(ob, k) && mesmoConteudo(oa[k], ob[k]));
}
