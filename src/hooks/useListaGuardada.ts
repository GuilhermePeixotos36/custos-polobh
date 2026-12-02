/**
 * ORDENAÇÃO E FUNIL DAS LISTAS, GUARDADOS POR USUÁRIO (01/12/2026).
 *
 * A main guarda o filtro e a ordenação de cada lista para quem está logado
 * (`usePreferencia`, 27/11/2026): a pessoa sai da tela, volta no dia seguinte e
 * a lista reabre como ela deixou. O cabeçalho do design system 2.0
 * (`CabecalhoDeColuna`: ordenar + funil por coluna) nasceu com estado solto, só
 * enquanto a tela está aberta. Estes dois ganchos são o mesmo estado do padrão
 * (`useOrdenacao` do `CabecalhoOrdenavel` e `useFiltrosDeColuna`), com a mesma
 * API, mas lembrados pelo `usePreferencia` — trocar o cabeçalho não pode fazer a
 * equipe perder o que a main já entrega.
 *
 * Moram aqui, e não em `components/padrao`, porque `usePreferencia` é do app
 * (depende do usuário logado) e o padrão é a peça neutra do design system.
 *
 * Chaves: `ordem:<lista>` é a MESMA chave que o `useOrdenacao` antigo da main
 * (`ui/Ordenacao`) usava. O valor antigo ({ col, dir }) é lido e convertido, para
 * a ordenação que a pessoa já tinha escolhida não se perder na troca. O funil
 * novo usa `funil:<lista>`; o filtro de pílula que a tela já guardava continua
 * na chave dele.
 */
import { useCallback } from "react";
import { usePreferencia } from "@/hooks/usePreferencia";
import { sentidoInicial, type ColunaOrdenavel, type EstadoOrdenacao } from "@/components/padrao/ordenacaoTabela";
import { FILTROS_DE_COLUNA_VAZIOS, filtrosDeColunaAtivos, type FiltrosDeColuna } from "@/components/padrao/filtrosColuna";

/** Aceita o formato novo ({ chave, sentido }) e o da main ({ col, dir }). */
function ordemDeGuardada(bruto: unknown): EstadoOrdenacao | undefined {
  if (!bruto || typeof bruto !== "object") return undefined;
  const b = bruto as Record<string, unknown>;
  const chave = typeof b.chave === "string" ? b.chave : typeof b.col === "string" ? b.col : undefined;
  const sentido = b.sentido ?? b.dir;
  if (!chave || (sentido !== "asc" && sentido !== "desc")) return undefined;
  return { chave, sentido };
}

/**
 * Ordenação de UMA lista, lembrada para o usuário. Mesma regra do `useOrdenacao`
 * do padrão: dois estados por coluna, e o primeiro clique segue o tipo (data e
 * número começam do maior). Uma coluna guardada que saiu da tela não quebra
 * nada: `ordenarPorColuna` devolve a lista como veio.
 */
export function useOrdenacaoGuardada(lista: string, padrao: EstadoOrdenacao) {
  const [ordem, setOrdem] = usePreferencia<EstadoOrdenacao>(`ordem:${lista}`, padrao, { deGuardado: ordemDeGuardada });
  const ordenarPor = useCallback(
    (coluna: ColunaOrdenavel) => {
      const chave = coluna.chave;
      if (!chave) return;
      setOrdem((atual) =>
        atual.chave === chave
          ? { chave, sentido: atual.sentido === "asc" ? "desc" : "asc" }
          : { chave, sentido: sentidoInicial(coluna.tipo ?? "texto") }
      );
    },
    [setOrdem]
  );
  return { ordem, ordenarPor, chaveOrdem: `${ordem.chave}|${ordem.sentido}` };
}

/** Só passa um mapa coluna → lista de textos; qualquer outra coisa cai no "sem filtro". */
function filtrosDeGuardado(bruto: unknown): FiltrosDeColuna | undefined {
  if (!bruto || typeof bruto !== "object" || Array.isArray(bruto)) return undefined;
  const limpo: Record<string, string[]> = {};
  for (const [coluna, valores] of Object.entries(bruto as Record<string, unknown>)) {
    if (Array.isArray(valores)) limpo[coluna] = valores.filter((v): v is string => typeof v === "string");
  }
  return limpo;
}

/**
 * Os funis de uma lista, lembrados para o usuário. Mesma forma do
 * `useFiltrosDeColuna` do padrão (filtros, setFiltros, ativos, limpar, chave).
 *
 * Um funil guardado de coluna que saiu da tela não esconde nada
 * (`passaNosFiltros` ignora coluna sem extrator), mas contaria no "Limpar
 * filtros (n)"; por isso a tela pode passar `colunas` (as chaves filtráveis) e o
 * resto é descartado na leitura.
 */
export function useFiltrosDeColunaGuardados(lista: string, colunas?: readonly string[]) {
  const [filtrosBrutos, setFiltros] = usePreferencia<FiltrosDeColuna>(`funil:${lista}`, FILTROS_DE_COLUNA_VAZIOS, {
    deGuardado: filtrosDeGuardado,
  });
  let filtros = filtrosBrutos;
  if (colunas) {
    const fora = Object.keys(filtrosBrutos).filter((c) => !colunas.includes(c));
    if (fora.length) filtros = Object.fromEntries(Object.entries(filtrosBrutos).filter(([c]) => colunas.includes(c)));
  }
  const limpar = useCallback(() => setFiltros(FILTROS_DE_COLUNA_VAZIOS), [setFiltros]);
  return {
    filtros,
    setFiltros: setFiltros as (filtros: FiltrosDeColuna) => void,
    ativos: filtrosDeColunaAtivos(filtros),
    limpar,
    chave: JSON.stringify(filtros),
  };
}
