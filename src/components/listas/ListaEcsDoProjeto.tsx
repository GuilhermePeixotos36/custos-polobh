/**
 * A lista de ECs dentro do projeto (sub-aba "EC"), no padrão de listas com ordenar + funil.
 *
 * Saiu da `ProjetoDetail` para a tela do projeto só dizer ONDE a lista fica: o estado dela (busca,
 * pílula, funis, ordem) é só dela, e a tela do projeto já tem estado demais. O que a main decidiu
 * continua: ID na primeira coluna, balão de pendência no canto do título e o topo congelado
 * (`TopoFixoDaLista`) com o cabeçalho da seção, as pílulas e os nomes das colunas logo abaixo.
 *
 * Guardado por usuário: pílula (`projeto.ecs.filtro`), ordem e funis (lista `projeto.ecs`).
 */
import { useDeferredValue, useMemo, useState, type ReactNode } from "react";
import { FileText, Search } from "lucide-react";

import { Badge, Button, Table, Td, Tr, TopoFixoDaLista } from "@/components/ui";
import { BarraFiltros } from "@/components/padrao/BarraFiltros";
import { FilterPills } from "@/components/padrao/FilterPills";
import { EstadoVazio } from "@/components/padrao/EstadoVazio";
import { CabecalhoDeColuna, type ColunaDeLista } from "@/components/padrao/CabecalhoDeColuna";
import { ordenarPorColuna, type ValorOrdenavel } from "@/components/padrao/ordenacaoTabela";
import { filtrarPorColunas, type ExtratoresDeFiltro } from "@/components/padrao/filtrosColuna";
import { COLUNA_ID, GRUDE_LISTA, valorId } from "@/components/listas/celulas";
import { TdId, NomeComPendencia } from "@/components/ColunaPendencias";
import { useFiltrosDeColunaGuardados, useOrdenacaoGuardada } from "@/hooks/useListaGuardada";
import { usePreferencia, umDe } from "@/hooks/usePreferencia";
import { tituloEc } from "@/domain/calc";
import { situacaoEc, ROTULO_SITUACAO_EC, TOM_SITUACAO_EC } from "@/domain/ec";
import { idAncoraPendencia } from "@/lib/destaque";
import { cx } from "@/lib/format";
import type { Ec } from "@/data/types";

type FiltroEc = "todas" | "ativas" | "arquivadas";
const FILTROS: { value: FiltroEc; label: string }[] = [
  { value: "todas", label: "Todas" },
  // Sempre uma só: a estimativa que vale hoje (ver `domain/ec`).
  { value: "ativas", label: "Ativa" },
  // Todo o resto do projeto — versões anteriores e o que foi tirado do ar. É deste arquivo que
  // se importa de volta.
  { value: "arquivadas", label: "Arquivadas" },
];

const COLUNAS: ColunaDeLista[] = [
  COLUNA_ID,
  { rotulo: "Título da EC", chave: "titulo", tipo: "natural" },
  { rotulo: "Status", chave: "status", tipo: "texto", classe: "text-center" },
];

const VALORES_ORDEM: Record<string, (e: Ec) => ValorOrdenavel> = {
  id: (e) => valorId(e.codigo),
  titulo: (e) => tituloEc(e),
  // "0"/"1" em vez do rótulo: ordenado por texto, "Arquivada" viria antes de "Ativa". Assim a EC
  // ativa é sempre a primeira no crescente.
  status: (e) => (e.ativa ? "0" : "1"),
};
const VALORES_FILTRO: ExtratoresDeFiltro<Ec> = {
  ...VALORES_ORDEM,
  // O painel do funil mostra o rótulo que a coluna escreve.
  status: (e) => ROTULO_SITUACAO_EC[situacaoEc(e)],
};

/** Desempate estável: versão mais nova primeiro, depois o id. */
const desempate = (a: Ec, b: Ec) => b.versao - a.versao || a.id.localeCompare(b.id);

export function ListaEcsDoProjeto({ ecs, porEc, onAbrir, cabecalho }: {
  /** As ECs DESTE projeto, todas as versões. */
  ecs: readonly Ec[];
  /** Pendências minhas por EC (`useMinhasPendencias`). */
  porEc: Record<string, number>;
  onAbrir: (ec: Ec) => void;
  /** O cabeçalho da seção (título, ações): entra no topo congelado, acima das pílulas. */
  cabecalho: ReactNode;
}) {
  // A pílula, os funis e a ordem ficam guardados para o usuário (ver `usePreferencia`).
  const [filtro, setFiltro] = usePreferencia<FiltroEc>("projeto.ecs.filtro", "todas", umDe(["todas", "ativas", "arquivadas"] as const));
  const [busca, setBusca] = useState("");
  const buscaAdiada = useDeferredValue(busca);
  const filtrosColuna = useFiltrosDeColunaGuardados("projeto.ecs", Object.keys(VALORES_FILTRO));
  // Padrão = ativa no topo; dentro do mesmo status, o desempate põe a versão mais nova primeiro.
  const { ordem, ordenarPor } = useOrdenacaoGuardada("projeto.ecs", { chave: "status", sentido: "asc" });

  const base = useMemo(() => {
    const q = buscaAdiada.trim().toLowerCase();
    return ecs
      .filter((ec) => filtro === "todas" || (filtro === "ativas" ? ec.ativa : !ec.ativa))
      .filter((ec) => !q || `${ec.codigo ?? ""} ${tituloEc(ec)} ${ec.numero}`.toLowerCase().includes(q));
  }, [ecs, filtro, buscaAdiada]);

  const lista = ordenarPorColuna(filtrarPorColunas(base, filtrosColuna.filtros, VALORES_FILTRO), COLUNAS, ordem, VALORES_ORDEM, desempate);

  /** O "Limpar filtros" do vazio limpa TUDO: busca, pílula e funis. */
  function limparTudo() {
    setBusca("");
    setFiltro("todas");
    filtrosColuna.limpar();
  }

  return (
    <>
      <TopoFixoDaLista>
        {cabecalho}
        <BarraFiltros
          busca={busca}
          onBusca={setBusca}
          placeholderBusca="ID ou título da EC"
          rotuloBusca="Buscar EC por ID ou título"
          contagem={`${lista.length} EC(s)`}
          acoes={<FilterPills value={filtro} options={FILTROS} onChange={setFiltro} ariaLabel="Filtrar estimativas" />}
          filtrosDeColuna={filtrosColuna.ativos}
          onLimpar={filtrosColuna.limpar}
          className="border-b border-border-soft movel:[&_input]:h-10"
        />
      </TopoFixoDaLista>
      {ecs.length === 0 ? (
        <EstadoVazio semCartao icone={FileText} titulo="Nenhuma EC" descricao="Crie a primeira EC deste projeto." />
      ) : lista.length === 0 ? (
        <EstadoVazio
          semCartao
          icone={Search}
          titulo="Nenhuma EC encontrada."
          descricao="Nenhuma estimativa com essa situação, esses filtros ou essa busca."
          acao={<Button variant="secondary" onClick={limparTudo}>Limpar filtros</Button>}
        />
      ) : (
        <Table>
          <CabecalhoDeColuna
            colunas={COLUNAS}
            ordem={ordem}
            onOrdenar={ordenarPor}
            itens={base}
            valoresFiltro={VALORES_FILTRO}
            filtros={filtrosColuna.filtros}
            onFiltros={filtrosColuna.setFiltros}
            className={GRUDE_LISTA}
          />
          <tbody>
            {lista.map((e) => (
              // O `id` é o endereço da linha para o navegador de pendências: na subguia EC a
              // pílula pisca a linha, e o detalhe (comentário, campo a emitir) fica para a tela da EC.
              <Tr key={e.id} id={idAncoraPendencia(e.id)} onClick={() => onAbrir(e)}>
                <TdId codigo={e.codigo} />
                {/* Versão e data já vêm no próprio título ("EC – … (03) em 10 08 26"). */}
                <Td className={cx("font-bold", e.ativa ? "text-primary-dark" : "text-ink")}>
                  <NomeComPendencia n={porEc[e.id] ?? 0} title="Ações pendentes suas nesta EC">{tituloEc(e)}</NomeComPendencia>
                </Td>
                {/* Dois estados, e só: no ar ou no arquivo (ver `domain/ec`). */}
                <Td align="center">
                  <Badge tom={TOM_SITUACAO_EC[situacaoEc(e)]}>{ROTULO_SITUACAO_EC[situacaoEc(e)]}</Badge>
                </Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      )}
    </>
  );
}
