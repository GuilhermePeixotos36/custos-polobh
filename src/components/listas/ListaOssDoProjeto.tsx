/**
 * A lista de OSs dentro do projeto (sub-aba "OS"), no padrão de listas com ordenar + funil.
 *
 * Mesmo motivo da `ListaEcsDoProjeto`: o estado da lista é só dela. Mantém o que a main tem a
 * mais: ID na primeira coluna, balão de pendência no número, o "olhinho" dos itens da OS, a
 * seleção e a barra de ações em lote do Back-office (`LoteOs`) e o topo congelado.
 *
 * Guardado por usuário: pílula (`projeto.oss.filtro`), ordem e funis (lista `projeto.oss`).
 */
import { useDeferredValue, useMemo, useState, type ReactNode } from "react";
import { FileText, Search } from "lucide-react";

import { Badge, Button, Table, Td, Tr, TopoFixoDaLista, tomStatusOs } from "@/components/ui";
import { BarraFiltros } from "@/components/padrao/BarraFiltros";
import { FilterPills } from "@/components/padrao/FilterPills";
import { EstadoVazio } from "@/components/padrao/EstadoVazio";
import { CabecalhoDeColuna, type ColunaDeLista } from "@/components/padrao/CabecalhoDeColuna";
import { ordenarPorColuna, type ValorOrdenavel } from "@/components/padrao/ordenacaoTabela";
import { filtrarPorColunas } from "@/components/padrao/filtrosColuna";
import { COLUNA_ID, GRUDE_LISTA, valorId } from "@/components/listas/celulas";
import { TdId, NomeComPendencia } from "@/components/ColunaPendencias";
import { COLUNA_ITENS_OS, TdItensOs } from "@/components/ColunaItensOs";
import { useLoteOs } from "@/components/LoteOs";
import { useFiltrosDeColunaGuardados, useOrdenacaoGuardada } from "@/hooks/useListaGuardada";
import { usePreferencia, umDe } from "@/hooks/usePreferencia";
import { areaComAOs } from "@/domain/faseOs";
import { nomeCurtoFornecedor } from "@/domain/fornecedor";
import { itensDaOs } from "@/domain/os";
import { idAncoraPendencia } from "@/lib/destaque";
import type { Ec, Os, StatusOsDoc } from "@/data/types";

/**
 * Os mesmos filtros da lista de ECs (15/09/2026): a lista de OSs de um projeto cresce a cada
 * versão reemitida, e o que se procura quase sempre é "as que ainda não saíram" ou "a que foi
 * arquivada".
 */
type FiltroOs = "todas" | StatusOsDoc;
const FILTROS: { value: FiltroOs; label: string }[] = [
  { value: "todas", label: "Todas" },
  { value: "Ativa", label: "Ativa" },
  { value: "Emitida", label: "Emitida" },
  { value: "Arquivada", label: "Arquivada" },
];

const COLUNAS_DE_DADOS: ColunaDeLista[] = [
  COLUNA_ID,
  { rotulo: "OS", chave: "numero", tipo: "natural" },
  // Sem rótulo: é o atalho para ver os itens, não uma coluna de dado.
  COLUNA_ITENS_OS,
  { rotulo: "Fornecedor", chave: "fornecedor", tipo: "texto" },
  // "Está com": a área em que a OS está parada no andamento — não é o status.
  { rotulo: "Está com", chave: "estaCom", tipo: "texto", classe: "whitespace-nowrap" },
  { rotulo: "Status", chave: "status", tipo: "texto", classe: "text-center" },
];

const VALORES_ORDEM: Record<string, (o: Os) => ValorOrdenavel> = {
  id: (o) => valorId(o.codigo),
  numero: (o) => o.numero,
  fornecedor: (o) => nomeCurtoFornecedor(o.fornecedor),
  // Sem área (OS que já não está em andamento) é o vazio: vai para o fim nos dois sentidos.
  estaCom: (o) => areaComAOs(o),
  status: (o) => o.status,
};

/** Desempate estável: número da OS e id. */
const desempate = (a: Os, b: Os) =>
  a.numero.localeCompare(b.numero, "pt-BR", { numeric: true }) || a.id.localeCompare(b.id);

export function ListaOssDoProjeto({ oss, ecs, porOs, onAbrir, onRecarregar, cabecalho }: {
  /** As OSs DESTE projeto (de todas as versões da EC). */
  oss: readonly Os[];
  /** Todas as ECs carregadas — só para saber quais itens cada OS consolida. */
  ecs: readonly Ec[];
  porOs: Record<string, number>;
  onAbrir: (os: Os) => void;
  /** Depois de uma ação em lote (status, exclusão): relê as OSs. */
  onRecarregar: () => void;
  /** O cabeçalho da seção: entra no topo congelado, acima das pílulas. */
  cabecalho: ReactNode;
}) {
  // A pílula, os funis e a ordem ficam guardados para o usuário (ver `usePreferencia`).
  const [filtro, setFiltro] = usePreferencia<FiltroOs>("projeto.oss.filtro", "todas", umDe(["todas", "Ativa", "Emitida", "Arquivada"] as const));
  const [busca, setBusca] = useState("");
  const buscaAdiada = useDeferredValue(busca);
  const filtrosColuna = useFiltrosDeColunaGuardados("projeto.oss", Object.keys(VALORES_ORDEM));
  const { ordem, ordenarPor } = useOrdenacaoGuardada("projeto.oss", { chave: "numero", sentido: "asc" });

  /**
   * Itens da EC que cada OS consolida — o conteúdo da caixinha do "olhinho". Calculado uma vez
   * para todas, e não por linha: a busca é na lista inteira de ECs.
   */
  const itensPorOs = useMemo(() => {
    const mapa: Record<string, ReturnType<typeof itensDaOs>> = {};
    for (const o of oss) mapa[o.id] = itensDaOs(o, [...ecs]);
    return mapa;
  }, [oss, ecs]);

  const base = useMemo(() => {
    const q = buscaAdiada.trim().toLowerCase();
    return oss
      .filter((o) => filtro === "todas" || o.status === filtro)
      .filter((o) => !q || [o.codigo ?? "", o.numero, o.fornecedor.razaoSocial, o.fornecedor.nomeFantasia, o.fornecedor.cnpj]
        .join(" ").toLowerCase().includes(q));
  }, [oss, filtro, buscaAdiada]);

  const lista = ordenarPorColuna(filtrarPorColunas(base, filtrosColuna.filtros, VALORES_ORDEM), COLUNAS_DE_DADOS, ordem, VALORES_ORDEM, desempate);
  /** Ações em lote do Back-office (ver `LoteOs`): a seleção vale só para o que está à vista. */
  const lote = useLoteOs(lista, onRecarregar);
  const colunas: (ColunaDeLista | false)[] = [lote.colunaSelecao ?? false, ...COLUNAS_DE_DADOS];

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
          placeholderBusca="ID, número ou fornecedor"
          rotuloBusca="Buscar OS por ID, número ou fornecedor"
          contagem={`${lista.length} OS(s)`}
          acoes={<FilterPills value={filtro} options={FILTROS} onChange={setFiltro} ariaLabel="Filtrar ordens de serviço" />}
          filtrosDeColuna={filtrosColuna.ativos}
          onLimpar={filtrosColuna.limpar}
          className="border-b border-border-soft movel:[&_input]:h-10"
        />
        {lote.barra}
      </TopoFixoDaLista>
      {oss.length === 0 ? (
        <EstadoVazio semCartao icone={FileText} titulo="Nenhuma OS" descricao="Gere OSs a partir das ECs do projeto." />
      ) : lista.length === 0 ? (
        <EstadoVazio
          semCartao
          icone={Search}
          titulo="Nenhuma OS encontrada."
          descricao="Nenhuma ordem de serviço com essa situação, esses filtros ou essa busca."
          acao={<Button variant="secondary" onClick={limparTudo}>Limpar filtros</Button>}
        />
      ) : (
        <Table>
          <CabecalhoDeColuna
            colunas={colunas}
            ordem={ordem}
            onOrdenar={ordenarPor}
            itens={base}
            valoresFiltro={VALORES_ORDEM}
            filtros={filtrosColuna.filtros}
            onFiltros={filtrosColuna.setFiltros}
            className={GRUDE_LISTA}
          />
          <tbody>
            {lista.map((o) => (
              <Tr key={o.id} id={idAncoraPendencia(o.id)} onClick={() => onAbrir(o)}>
                {lote.tdSelecao(o)}
                <TdId codigo={o.codigo} />
                <Td className="font-bold">
                  <NomeComPendencia n={porOs[o.id] ?? 0} title="Ações pendentes suas nesta OS">{o.numero}</NomeComPendencia>
                </Td>
                <TdItensOs itens={itensPorOs[o.id] ?? []} />
                <Td>{nomeCurtoFornecedor(o.fornecedor) || "—"}</Td>
                <Td className="text-xs whitespace-nowrap">
                  {areaComAOs(o) ? <span className="font-bold text-ink">{areaComAOs(o)}</span> : <span className="text-ink-3" title="A OS não está mais em andamento">—</span>}
                </Td>
                <Td align="center"><Badge tom={tomStatusOs[o.status]}>{o.status}</Badge></Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      )}
    </>
  );
}
