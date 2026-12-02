import { useDeferredValue, useMemo, useState } from "react";
import { usePreferencia, umDe } from "@/hooks/usePreferencia";
import { valorDaContratacao } from "@/domain/contratacaoOs";
import { useNavigate } from "react-router-dom";
import { FileText, Search } from "lucide-react";
import { PageShell } from "@/components/layout/AppLayout";
import { Card, Badge, Button, Table, Tr, Td, AvisoErro, TopoFixoDaLista, tomStatusOs } from "@/components/ui";
import { BarraFiltros } from "@/components/padrao/BarraFiltros";
import { FilterPills } from "@/components/padrao/FilterPills";
import { EsqueletoTabela } from "@/components/padrao/EsqueletoTabela";
import { EstadoVazio } from "@/components/padrao/EstadoVazio";
import { CabecalhoDeColuna, type ColunaDeLista } from "@/components/padrao/CabecalhoDeColuna";
import { ordenarPorColuna, type ValorOrdenavel } from "@/components/padrao/ordenacaoTabela";
import { filtrarPorColunas, type ExtratoresDeFiltro } from "@/components/padrao/filtrosColuna";
import { COLUNA_ID, GRUDE_LISTA, valorId } from "@/components/listas/celulas";
import { useFiltrosDeColunaGuardados, useOrdenacaoGuardada } from "@/hooks/useListaGuardada";
import { repo } from "@/data";
import { useAsync } from "@/hooks/useAsync";
import { brl } from "@/lib/format";
import { TdId, NomeComPendencia } from "@/components/ColunaPendencias";
import { areaComAOs } from "@/domain/faseOs";
import { useLoteOs } from "@/components/LoteOs";
import { COLUNA_ITENS_OS, TdItensOs } from "@/components/ColunaItensOs";
import { itensDaOs } from "@/domain/os";
import { useMinhasPendencias } from "@/store/pendencias";
import { useAuth } from "@/store/auth";
import { rotuloNumeroEc } from "@/domain/calc";
import type { Os } from "@/data/types";

/** Os mesmos filtros da lista de ECs e da aba OS do projeto (29/09/2026). */
type Filtro = "todas" | "Ativa" | "Emitida" | "Arquivada";
const FILTROS: { value: Filtro; label: string }[] = [
  { value: "todas", label: "Todas" },
  { value: "Ativa", label: "Ativa" },
  { value: "Emitida", label: "Emitida" },
  { value: "Arquivada", label: "Arquivada" },
];

/** Desempate estável: número da OS e id — colunas com o mesmo empate desenham a mesma ordem. */
const desempate = (a: Os, b: Os) =>
  a.numero.localeCompare(b.numero, "pt-BR", { numeric: true }) || a.id.localeCompare(b.id);

export function OsList() {
  const navigate = useNavigate();
  const verFinanceiro = useAuth((s) => s.pode("financeiro"));
  const { data, loading, error, reload } = useAsync(() => repo.oss.listar(), [], { oQue: "as OSs" });
  // As ECs entram só para saber QUAIS ITENS cada OS carrega (o "olhinho" da
  // lista). Falha em silêncio: sem elas o atalho some, a lista continua.
  const { data: ecs } = useAsync(() => repo.ecs.listar().catch(() => []), []);
  const [busca, setBusca] = useState("");
  const buscaAdiada = useDeferredValue(busca);
  // O filtro de status, os funis e a ordenação ficam guardados para o usuário (ver `usePreferencia`).
  const [filtro, setFiltro] = usePreferencia<Filtro>("oss.filtro", "todas", umDe(["todas", "Ativa", "Emitida", "Arquivada"] as const));
  const { porOs } = useMinhasPendencias();

  /** Itens da EC que cada OS consolida — conteúdo da caixinha do "olhinho". */
  const itensPorOs = useMemo(() => {
    const mapa: Record<string, ReturnType<typeof itensDaOs>> = {};
    for (const o of data ?? []) mapa[o.id] = itensDaOs(o, ecs ?? []);
    return mapa;
  }, [data, ecs]);

  /**
   * As colunas de DADO, para desenhar, ordenar e filtrar. O ID é a primeira (decisão da main,
   * 27/11/2026) e o balão de pendência mora no canto do número da OS. A coluna de seleção em
   * lote (só para quem pode) entra na frente delas mais abaixo, porque o hook do lote precisa da
   * lista já ordenada.
   */
  const colunasDeDados: (ColunaDeLista | false)[] = [
    COLUNA_ID,
    { rotulo: "OS", chave: "numero", tipo: "natural" },
    // Sem rótulo: é o atalho para ver os itens, não uma coluna de dado.
    COLUNA_ITENS_OS,
    { rotulo: "Fornecedor", chave: "fornecedor", tipo: "texto" },
    { rotulo: "EC", chave: "ec", tipo: "natural" },
    { rotulo: "Modalidade", chave: "modalidade", tipo: "texto" },
    verFinanceiro && { rotulo: "Valor OS", chave: "valor", tipo: "numero", classe: "text-right", formatarFiltro: (v) => brl(Number(v)) },
    // "Está com": a área em que a OS está parada no andamento — não é o status.
    { rotulo: "Está com", chave: "estaCom", tipo: "texto", classe: "whitespace-nowrap" },
    { rotulo: "Status", chave: "status", tipo: "texto", classe: "text-center" },
  ];

  const valoresOrdem: Record<string, (o: Os) => ValorOrdenavel> = {
    id: (o) => valorId(o.codigo),
    numero: (o) => o.numero,
    fornecedor: (o) => o.fornecedor.razaoSocial,
    ec: (o) => o.ecNumero,
    modalidade: (o) => o.modalidade,
    // "a definir" (zero) é o vazio: vai para o fim nos dois sentidos.
    valor: (o) => valorDaContratacao(o.itens ?? []) || null,
    estaCom: (o) => areaComAOs(o),
    status: (o) => o.status,
  };
  const valoresFiltro: ExtratoresDeFiltro<Os> = {
    ...valoresOrdem,
    // O painel do funil mostra a EC como a tela escreve.
    ec: (o) => rotuloNumeroEc(o.ecNumero),
  };
  const filtrosColuna = useFiltrosDeColunaGuardados("oss", Object.keys(valoresFiltro));
  // Mesma ordem padrão da main: pelo número da OS, A→Z.
  const { ordem, ordenarPor } = useOrdenacaoGuardada("oss", { chave: "numero", sentido: "asc" });

  /** A lista depois da busca e das pílulas — é dela que o painel de cada coluna tira os valores. */
  const base = useMemo(() => {
    const q = buscaAdiada.trim().toLowerCase();
    return (data ?? [])
      .filter((o) => filtro === "todas" || o.status === filtro)
      .filter((o) =>
        !q
          ? true
          : [o.numero, o.fornecedor.razaoSocial, o.fornecedor.nomeFantasia, o.fornecedor.cnpj, o.ecNumero, rotuloNumeroEc(o.ecNumero), o.modalidade]
              .join(" ")
              .toLowerCase()
              .includes(q)
      );
  }, [data, buscaAdiada, filtro]);

  const lista = ordenarPorColuna(filtrarPorColunas(base, filtrosColuna.filtros, valoresFiltro), colunasDeDados, ordem, valoresOrdem, desempate);
  const lote = useLoteOs(lista, reload);
  const colunas: (ColunaDeLista | false)[] = [lote.colunaSelecao ?? false, ...colunasDeDados];

  /** O "Limpar filtros" do estado vazio limpa TUDO: busca, pílula e filtros de coluna. */
  function limparTudo() {
    setBusca("");
    setFiltro("todas");
    filtrosColuna.limpar();
  }

  return (
    <PageShell title="Ordens de Serviço" subtitle="OSs geradas a partir das estimativas, consolidadas por fornecedor.">
      <Card padded={false}>
        {/* Topo congelado (filtros e barra de lote): os nomes das colunas grudam logo abaixo. */}
        <TopoFixoDaLista>
          {/* Barra de filtros do padrão: situação em pílulas, contagem e busca; sem botão
              "Filtros" — o funil de cada coluna filtra, e a barra mostra "Limpar filtros (N)". */}
          <BarraFiltros
            busca={busca}
            onBusca={setBusca}
            placeholderBusca="Buscar por número, fornecedor, CNPJ, EC…"
            larguraBusca="w-80"
            contagem={loading || error ? undefined : `${lista.length} OS(s)`}
            acoes={<FilterPills value={filtro} options={FILTROS} onChange={setFiltro} ariaLabel="Filtrar OSs" />}
            filtrosDeColuna={filtrosColuna.ativos}
            onLimpar={filtrosColuna.limpar}
            className="border-b border-border-soft movel:[&_input]:h-10"
          />
          {/* Ações em lote do Back-office: aparece quando há OS marcada (ver `LoteOs`). */}
          {lote.barra}
        </TopoFixoDaLista>
        {error ? (
          <AvisoErro erro={error} oQue="as OSs" onTentarDeNovo={reload} />
        ) : loading ? (
          <EsqueletoTabela
            colunas={colunas.filter((c): c is ColunaDeLista => Boolean(c)).map((c) => c.rotulo)}
            rotulo="Carregando as OSs…"
          />
        ) : lista.length === 0 ? (
          (data?.length ?? 0) === 0 ? (
            <EstadoVazio semCartao icone={FileText} titulo="Nenhuma OS" descricao="Gere OSs a partir das linhas de uma EC." />
          ) : (
            <EstadoVazio
              semCartao
              icone={Search}
              titulo="Nenhuma OS encontrada."
              descricao="Nenhuma OS com essa situação, esses filtros ou essa busca."
              acao={<Button variant="secondary" onClick={limparTudo}>Limpar filtros</Button>}
            />
          )
        ) : (
          <Table>
            <CabecalhoDeColuna
              colunas={colunas}
              ordem={ordem}
              onOrdenar={ordenarPor}
              itens={base}
              valoresFiltro={valoresFiltro}
              filtros={filtrosColuna.filtros}
              onFiltros={filtrosColuna.setFiltros}
              className={GRUDE_LISTA}
            />
            <tbody>
              {lista.map((o) => (
                <Tr key={o.id} onClick={() => navigate(`/ordens/${o.id}`)}>
                  {lote.tdSelecao(o)}
                  <TdId codigo={o.codigo} />
                  <Td className="font-bold">
                    <NomeComPendencia n={porOs[o.id] ?? 0} title="Esta OS tem ação pendente">{o.numero}</NomeComPendencia>
                  </Td>
                  <TdItensOs itens={itensPorOs[o.id] ?? []} />
                  <Td>{o.fornecedor.razaoSocial}</Td>
                  <Td className="text-xs text-ink-2">{rotuloNumeroEc(o.ecNumero)}</Td>
                  <Td>{o.modalidade || "—"}</Td>
                  {verFinanceiro && <Td align="right" className="font-bold tabular-nums">{valorDaContratacao(o.itens ?? []) ? brl(valorDaContratacao(o.itens ?? [])) : "a definir"}</Td>}
                  <Td className="text-xs whitespace-nowrap">
                    {areaComAOs(o) ? <span className="font-bold text-ink">{areaComAOs(o)}</span> : <span className="text-ink-3" title="A OS não está mais em andamento">—</span>}
                  </Td>
                  <Td align="center"><Badge tom={tomStatusOs[o.status]}>{o.status}</Badge></Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
    </PageShell>
  );
}
