/**
 * JUNTAR EM VEZ DE BLOQUEAR (02/12/2026).
 *
 * Quando a pessoa salva um documento que mudou "por trás" depois que ela o abriu — a EC salva
 * atualiza a OS; outra pessoa salvou —, a trava de edição recusava o salvamento e pedia para
 * recarregar a página, o que apagava o que ela tinha digitado. Aqui as duas versões se juntam,
 * campo a campo, comparando com a versão em que ela COMEÇOU (a "base"):
 *
 *   · só ela mudou o campo ............ fica o dela;
 *   · só o lado de fora mudou ......... fica o de fora (ex.: valores que vieram da EC);
 *   · os dois mudaram para o mesmo .... fica esse;
 *   · os dois mudaram, diferente ...... CONFLITO — quem decide é a pessoa.
 *
 * Objetos são percorridos por chave; listas (itens, cronograma…) contam como um campo só: juntar
 * duas listas item a item adivinharia demais.
 */
import { mesmoConteudo } from "@/lib/mesmoConteudo";

export interface ResultadoJuncao<T> {
  /** As duas versões juntas; nos conflitos, fica a versão de FORA. */
  comAsDeFora: T;
  /** As duas versões juntas; nos conflitos, fica a versão da PESSOA. */
  comAsMinhas: T;
  /** Caminhos ("financeiro.tomador") que os dois mudaram para valores diferentes. */
  conflitos: string[];
  /** Caminhos que só o lado de fora mudou — vieram para a versão da pessoa. */
  deFora: string[];
}

const ehObjeto = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);

export function juntarEdicoes<T>(base: T, minha: T, deFora: T, ignorar: readonly string[] = []): ResultadoJuncao<T> {
  const conflitos: string[] = [];
  const vindas: string[] = [];

  const juntar = (b: unknown, m: unknown, f: unknown, caminho: string): [unknown, unknown] => {
    if (mesmoConteudo(m, f)) return [m, m];
    if (mesmoConteudo(m, b)) {
      vindas.push(caminho);
      return [f, f];
    }
    if (mesmoConteudo(f, b)) return [m, m];
    // Os dois mexeram. Sendo objetos dos dois lados, desce um nível: mudanças em campos
    // diferentes do mesmo bloco não são conflito.
    if (ehObjeto(m) && ehObjeto(f)) {
      const bo = ehObjeto(b) ? b : {};
      const chaves = new Set([...Object.keys(m), ...Object.keys(f)]);
      const comFora: Record<string, unknown> = {};
      const comMinha: Record<string, unknown> = {};
      for (const k of chaves) {
        const sub = caminho ? `${caminho}.${k}` : k;
        if (ignorar.includes(sub)) {
          comFora[k] = f[k];
          comMinha[k] = f[k];
          continue;
        }
        const [a, c] = juntar(bo[k], m[k], f[k], sub);
        if (a !== undefined) comFora[k] = a;
        if (c !== undefined) comMinha[k] = c;
      }
      return [comFora, comMinha];
    }
    conflitos.push(caminho);
    return [f, m];
  };

  const [comAsDeFora, comAsMinhas] = juntar(base, minha, deFora, "");
  return { comAsDeFora: comAsDeFora as T, comAsMinhas: comAsMinhas as T, conflitos, deFora: vindas };
}
