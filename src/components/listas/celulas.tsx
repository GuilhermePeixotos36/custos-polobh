/**
 * Peças repetidas das listas com ordenar + funil (`CabecalhoDeColuna`), 01/12/2026.
 *
 * Projetos, OSs, EC e OS do projeto, OSs vinculadas da EC: a mesma coluna ID (a primeira, desde
 * 27/11/2026, escrita "0042" como a main decidiu), o mesmo filtro de pendência e a mesma data no
 * painel do funil. Cada tela montava a sua, e o "—" de uma virava "0" na outra.
 */
import { dataBR } from "@/lib/format";
import { rotuloId } from "@/components/ColunaPendencias";
import type { ColunaDeLista } from "@/components/padrao/CabecalhoDeColuna";

/** A coluna ID para o `CabecalhoDeColuna`: número (ordena 9 antes de 10), estreita. */
export const COLUNA_ID: ColunaDeLista = {
  rotulo: "ID",
  chave: "id",
  tipo: "numero",
  classe: "w-[96px] min-w-[96px] whitespace-nowrap",
  formatarFiltro: (valor) => rotuloId(Number(valor)),
};

/** O valor de ordem/filtro do ID: sem número ainda, vazio (vai para o fim). */
export const valorId = (codigo: number | null | undefined): number | null =>
  typeof codigo === "number" && codigo > 0 ? codigo : null;

/** Rótulo do filtro de data: o valor chega como dia ISO ("2026-11-09") e sai como na tela. */
export const formatarFiltroData = (valor: string) => dataBR(valor);

/** O valor de filtro das pendências: "tem ou não tem" diz mais do que a lista de contagens. */
export const filtroPendencias = (n: number) => (n > 0 ? "Com pendência" : "Sem pendência");

/**
 * O grude dos nomes das colunas logo abaixo do topo da lista (`TopoFixoDaLista`, 27/11/2026).
 *
 * O `grudado` do `CabecalhoOrdenavel` gruda abaixo do cabeçalho da página, mas não soma a altura
 * do topo congelado da lista (título, filtros, barra de lote) que a main publica em
 * `--altura-topo-lista`. Passada como `className` do `CabecalhoDeColuna` (no lugar de
 * `grudado`), a regra do `Th` do kit vale para cada `<th>`: na `lista-matriz`, que é
 * `border-separate`, o `sticky` vale na célula. Sem topo congelado a variável é zero.
 */
export const GRUDE_LISTA =
  "md:[&_th]:sticky md:[&_th]:top-[calc(var(--altura-topnav)+var(--altura-cabecalho)+var(--altura-topo-lista,0px))] md:[&_th]:z-10";
