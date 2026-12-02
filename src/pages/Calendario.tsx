/**
 * Calendário anual dos projetos — o quadro do ano da produção.
 *
 * Nasceu para substituir o quadro preto onde a equipe escrevia à mão tudo o que
 * aconteceria no ano: bater o olho e ver o ano inteiro. São doze cards, um por
 * mês; clicar num mês abre a régua de dias, onde cada projeto vira uma barrinha
 * que corre do primeiro ao último dia do evento.
 *
 * O que entra é a DATA DO PROJETO (etapa "Evento" do cronograma). Montagem,
 * desmontagem, alinhamentos e ensaios ficam de fora: aqui interessa quando o
 * projeto acontece. Nada é digitado duas vezes — o quadro lê os projetos que já
 * existem e se preenche sozinho conforme a equipe cadastra as datas.
 */
import { useMemo, useState } from "react";
import { usePreferencia, umDe } from "@/hooks/usePreferencia";
import { useNavigate, useSearchParams } from "react-router-dom";
import { PageShell } from "@/components/layout/AppLayout";
import { Card, Badge, Button, EmptyState, AvisoErro, Select } from "@/components/ui";
import { IcChevron, IcSearch, IcCalendar, IcGrid, IcList } from "@/components/icons";
import { CalendarioMesModal } from "@/components/CalendarioMesModal";
import { FilterPills } from "@/components/padrao/FilterPills";
import { repo } from "@/data";
import { useAsync } from "@/hooks/useAsync";
import { garantirFeriadosNacionais } from "@/lib/feriados";
import { feriadosDoAno, indiceDeFeriados } from "@/domain/feriados";
import { cx, dataBR } from "@/lib/format";
import {
  MESES,
  anosComProjetos,
  blocosDoPeriodoNoMes,
  diasNoMes,
  hojeIso,
  montarCalendario,
  projetosDoAno,
  rotuloDias,
  rotuloPeriodo,
  segmentosDoMes,
  trilhasDoMes,
  type ProjetoNoCalendario,
  type SegmentoMes,
} from "@/domain/calendario";

type FiltroStatus = "Todos" | "Ativos" | "Arquivados";
const FILTROS: { value: FiltroStatus; label: string }[] = [
  { value: "Todos", label: "Todos" },
  { value: "Ativos", label: "Ativos" },
  { value: "Arquivados", label: "Arquivados" },
];

/**
 * Quantas trilhas cabem no mini-gráfico do card do mês sem ele virar um borrão.
 *
 * Isto é a MANCHA do mês — a leitura de "quão cheio está" —, não a lista. Ela
 * continua limitada de propósito: com dez trilhas de 7px o desenho vira um
 * borrão cinza que não diz nada. Quem precisa do detalhe tem a lista logo
 * abaixo, que agora mostra tudo.
 */
const TRILHAS_NO_CARD = 3;

export function Calendario() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const hoje = hojeIso();
  const anoAtual = Number(hoje.slice(0, 4));

  const { data, loading, error, reload } = useAsync(
    async () => {
      const [projetos, ecs] = await Promise.all([repo.projetos.listar(), repo.ecs.listar()]);
      return { projetos, ecs };
    },
    [],
    { oQue: "o calendário de projetos" }
  );

  /**
   * Ano, mês aberto e vista moram na URL: quem manda o link do calendário para
   * a colega manda o que está vendo, e recarregar a página não joga a pessoa de
   * volta para janeiro.
   */
  const ano = Number(params.get("ano")) || anoAtual;
  const mesParam = Number(params.get("mes"));
  const mesAberto = mesParam >= 1 && mesParam <= 12 ? mesParam - 1 : null;
  const vista = params.get("vista") === "lista" ? "lista" : "calendario";

  const mudarParams = (patch: Record<string, string | null>) => {
    const proximos = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) {
      if (v === null) proximos.delete(k);
      else proximos.set(k, v);
    }
    setParams(proximos, { replace: true });
  };

  const irParaAno = (novo: number) => mudarParams({ ano: String(novo), mes: null });
  const abrirMes = (mes: number) => mudarParams({ ano: String(ano), mes: String(mes + 1) });

  /** Vira o ano quando as setas do mês passam de dezembro ou de janeiro. */
  const trocarMes = (mes: number) => {
    if (mes < 0) mudarParams({ ano: String(ano - 1), mes: "12" });
    else if (mes > 11) mudarParams({ ano: String(ano + 1), mes: "1" });
    else mudarParams({ mes: String(mes + 1) });
  };

  /**
   * FERIADOS do ano (15/09/2026). Os nacionais vêm da BrasilAPI e ficam
   * guardados; os municipais de BH são lançados à mão em Configurações, porque
   * deles não há fonte oficial em formato de dados (ver `domain/feriados`).
   *
   * A busca é por ano e não trava a tela: o quadro funciona sem feriado nenhum,
   * ele só fica menos informado.
   */
  const { data: feriadosGuardados } = useAsync(() => garantirFeriadosNacionais(ano), [ano]);
  const feriados = useMemo(
    () => indiceDeFeriados(feriadosDoAno(feriadosGuardados, ano)),
    [feriadosGuardados, ano]
  );

  const [busca, setBusca] = useState("");
  // Status e modalidade ficam guardados para o usuário (ver `usePreferencia`).
  const [filtro, setFiltro] = usePreferencia<FiltroStatus>("calendario.filtro", "Todos", umDe(["Todos", "Ativos", "Arquivados"] as const));
  const [modalidade, setModalidade] = usePreferencia<string>("calendario.modalidade", "", {
    deGuardado: (b) => (typeof b === "string" ? b : undefined),
  });
  const [produtora, setProdutora] = useState("");

  const { itens, semData } = useMemo(
    () => montarCalendario(data?.projetos ?? [], data?.ecs ?? []),
    [data]
  );

  /** Quem aparece no seletor de produtora: só quem responde por algum projeto. */
  const produtoras = useMemo(
    () => [...new Set(itens.map((i) => i.produtora).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR")),
    [itens]
  );

  const filtrados = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return itens
      .filter((i) => (filtro === "Todos" ? true : filtro === "Ativos" ? i.status === "Ativo" : i.status !== "Ativo"))
      .filter((i) => !modalidade || i.modalidade === modalidade)
      .filter((i) => !produtora || i.produtora === produtora)
      .filter((i) => !q || `${i.titulo} ${i.cliente} ${i.local} ${i.produtora}`.toLowerCase().includes(q));
  }, [itens, busca, filtro, modalidade, produtora]);

  const doAno = useMemo(() => projetosDoAno(filtrados, ano), [filtrados, ano]);
  const anosDisponiveis = useMemo(() => anosComProjetos(itens), [itens]);

  const filtrando = Boolean(busca.trim() || modalidade || produtora || filtro !== "Todos");

  return (
    <PageShell
      title="Calendário Pólobh"
      subtitle="O ano inteiro em um quadro só: Todos os projetos do primeiro ao último dia."
      topAction={
        <div className="flex items-center gap-2">
          {ano !== anoAtual && (
            <Button size="sm" variant="text" onClick={() => irParaAno(anoAtual)}>
              Voltar para {anoAtual}
            </Button>
          )}
          <div className="flex items-center gap-1 rounded-pill border-[1.5px] border-border bg-surface p-1">
            <SetaAno titulo="Ano anterior" onClick={() => irParaAno(ano - 1)} virada />
            <span className="font-bold text-lg text-ink tabular-nums px-2 leading-none">{ano}</span>
            <SetaAno titulo="Próximo ano" onClick={() => irParaAno(ano + 1)} />
          </div>
        </div>
      }
      acoes={
        <>
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1 rounded-btn border-[1.5px] border-border bg-surface p-1">
              <BotaoVista ativo={vista === "calendario"} onClick={() => mudarParams({ vista: null })} icone={<IcGrid width={15} height={15} />}>
                Calendário
              </BotaoVista>
              <BotaoVista ativo={vista === "lista"} onClick={() => mudarParams({ vista: "lista" })} icone={<IcList width={15} height={15} />}>
                Lista
              </BotaoVista>
            </div>
            <FilterPills value={filtro} options={FILTROS} onChange={setFiltro} ariaLabel="Situação do projeto" />
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <Select className="h-9! w-auto! min-w-[150px]" value={modalidade} onChange={(e) => setModalidade(e.target.value)}>
              <option value="">Modalidade</option>
              <option value="Corporativo">Corporativo</option>
              <option value="Cultural">Cultural</option>
            </Select>
            {/* Os três filtros agem JUNTOS (pergunta do check-list de 15/09):
                Ativos + Culturais + "Marisa" devolve os culturais ativos dela. */}
            {produtoras.length > 0 && (
              <Select className="h-9! w-auto! min-w-[210px]" value={produtora} onChange={(e) => setProdutora(e.target.value)}>
                <option value="">Produtor(a) Responsável</option>
                {produtoras.map((nome) => (
                  <option key={nome} value={nome}>{nome}</option>
                ))}
              </Select>
            )}
            <div className="relative min-w-[220px]">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-3"><IcSearch width={16} height={16} /></span>
              <input
                className="w-full h-9 bg-surface border-[1.5px] border-input rounded-btn pl-9 pr-3 text-sm text-ink placeholder:text-ink-3 input-focus"
                placeholder="Buscar projeto, cliente ou local…"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
              />
            </div>
          </div>
        </>
      }
    >
      {error ? (
        <AvisoErro erro={error} oQue="o calendário de projetos" onTentarDeNovo={reload} />
      ) : loading ? (
        // Esqueleto na mesma grade dos meses (24/11/2026), no lugar do "Carregando…".
        <div role="status" aria-label="Carregando o calendário…" className="esqueleto-lista grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {MESES.map((_, mes) => (
            <div key={mes} aria-hidden className="card-surface p-4 space-y-3">
              <div className="esqueleto h-4 w-1/3" />
              <div className="esqueleto h-3 w-2/3" />
              <div className="esqueleto h-2 w-full" />
            </div>
          ))}
        </div>
      ) : (
        <>
          {anosDisponiveis.length > 1 && (
            <div className="flex items-center gap-2 flex-wrap mb-4">
              <span className="text-xs font-semibold text-muted-foreground">Anos com projeto</span>
              {anosDisponiveis.map((a) => (
                <button
                  key={a}
                  onClick={() => irParaAno(a)}
                  className={cx(
                    "h-7 px-3 rounded-pill text-xs font-bold tabular-nums border transition-colors",
                    a === ano ? "bg-navy text-navy-foreground border-navy" : "bg-surface text-ink-2 border-border hover:text-ink hover:border-ink-3"
                  )}
                >
                  {a}
                </button>
              ))}
            </div>
          )}

          {doAno.length === 0 ? (
            <Card>
              <EmptyState
                title={filtrando ? `Nenhum projeto em ${ano} com esses filtros` : `Nenhum projeto marcado em ${ano}`}
                hint={
                  filtrando
                    ? "Ajuste a busca ou os filtros — o quadro mostra tudo o que existe no ano."
                    : "Assim que um projeto receber datas no cronograma, ele aparece aqui sozinho — da montagem à desmontagem."
                }
                action={
                  <div className="flex flex-wrap justify-center gap-2">
                    {/* Vazio por filtro: "Limpar filtros" limpa tudo (busca, situação, modalidade e produtora). */}
                    {filtrando && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => { setBusca(""); setFiltro("Todos"); setModalidade(""); setProdutora(""); }}
                      >
                        Limpar filtros
                      </Button>
                    )}
                    <Button size="sm" variant="secondary" onClick={() => navigate("/projetos")}>Ver projetos</Button>
                  </div>
                }
              />
            </Card>
          ) : vista === "lista" ? (
            <VistaLista itens={doAno} ano={ano} hoje={hoje} onAbrirMes={abrirMes} />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {MESES.map((_, mes) => (
                <CardMes key={mes} ano={ano} mes={mes} itens={doAno} hoje={hoje} onAbrir={() => abrirMes(mes)} />
              ))}
            </div>
          )}

          {semData.length > 0 && <AvisoSemData semData={semData} />}
        </>
      )}

      {mesAberto !== null && (
        <CalendarioMesModal
          ano={ano}
          mes={mesAberto}
          itens={doAno}
          feriados={feriados}
          onTrocarMes={trocarMes}
          onFechar={() => mudarParams({ mes: null })}
        />
      )}
    </PageShell>
  );
}

/* ------------------------------- resumo ---------------------------------- */

/*
 * A FAIXA DE RESUMO saiu (15/09/2026). Ela chegou a ter quatro caixas, foi
 * reduzida a duas — "Mês mais cheio" e "Acontecendo agora / Próximo projeto" —
 * e agora sai inteira, a pedido da Pólobh. O que ela dizia, o quadro já diz: o
 * mês mais cheio se vê pela mancha, e o que vem a seguir, pela coluna de hoje.
 * O que ela custava era a primeira dobra da tela, antes do quadro.
 */

/* ----------------------------- card do mês -------------------------------- */

function CardMes({
  ano,
  mes,
  itens,
  hoje,
  onAbrir,
}: {
  ano: number;
  mes: number;
  itens: ProjetoNoCalendario[];
  hoje: string;
  onAbrir: () => void;
}) {
  const segmentos = useMemo(() => segmentosDoMes(itens, ano, mes), [itens, ano, mes]);
  const trilhas = useMemo(() => trilhasDoMes(segmentos), [segmentos]);
  const dias = diasNoMes(ano, mes);
  const ehMesAtual = hoje.slice(0, 7) === `${ano}-${String(mes + 1).padStart(2, "0")}`;
  const diaDeHoje = ehMesAtual ? Number(hoje.slice(8, 10)) : 0;

  return (
    <button
      onClick={onAbrir}
      className={cx(
        "group text-left bg-surface border rounded-card-lg shadow-card p-4 flex flex-col gap-3 transition-all duration-150",
        "hover:translate-y-[-2px] hover:shadow-(--sombra-flutuante) hover:border-primary/45",
        ehMesAtual ? "border-primary/55 ring-2 ring-primary/15" : "border-border",
        segmentos.length === 0 && "bg-muted/40"
      )}
    >
      <div className="flex items-center gap-2">
        <h3 className={cx("font-bold text-base tracking-[-0.2px]", segmentos.length ? "text-ink" : "text-ink-3")}>
          {MESES[mes]}
        </h3>
        {ehMesAtual && <span className="text-2xs font-semibold text-brand-forte bg-primary-soft rounded-pill px-2 py-0.5">Agora</span>}
        <span className="ml-auto">
          <Badge tom={segmentos.length ? "warning" : "neutral"}>
            {segmentos.length === 0 ? "livre" : `${segmentos.length} projeto${segmentos.length > 1 ? "s" : ""}`}
          </Badge>
        </span>
      </div>

      {/* mini-régua: a mancha do mês em três trilhas */}
      <div className="relative">
        <div className="flex flex-col gap-[3px]">
          {Array.from({ length: TRILHAS_NO_CARD }, (_, t) => (
            <div key={t} className="relative h-[7px] rounded-pill bg-muted overflow-hidden">
              {/* Um bloco por etapa, todos no laranja da casa, com a divisória
                  branca entre uma etapa e a seguinte (29/09/2026). */}
              {(trilhas[t] ?? []).flatMap((seg) =>
                blocosDoPeriodoNoMes(seg.item, ano, mes).map((b, i) => (
                  <span
                    key={`${seg.item.id}-${i}`}
                    className="absolute inset-y-0 bg-primary"
                    style={{
                      left: `${((b.diaInicio - 1) / dias) * 100}%`,
                      width: `${((b.diaFim - b.diaInicio + 1) / dias) * 100}%`,
                      borderLeft: i > 0 ? "2px solid var(--color-card)" : undefined,
                      opacity: seg.item.status === "Arquivado" ? 0.4 : 1,
                    }}
                  />
                ))
              )}
            </div>
          ))}
        </div>
        {diaDeHoje > 0 && (
          <span
            className="absolute top-[-3px] bottom-[-3px] w-[2px] rounded-pill bg-ink/70"
            style={{ left: `${((diaDeHoje - 0.5) / dias) * 100}%` }}
            title="hoje"
          />
        )}
        <div className="flex justify-between text-2xs font-bold text-ink-3 mt-1 tabular-nums">
          <span>01</span>
          <span>{dias}</span>
        </div>
      </div>

      {/* TODOS os projetos do mês, e não os quatro primeiros com um "+N" no fim
          (pedido de 09/09/2026). O corte economizava altura numa grade de doze
          cards iguais, mas escondia justamente o que se vem ver: num mês cheio,
          "+6 projetos" obrigava a abrir o mês para descobrir quais. O card cresce
          o quanto precisar, e a grade acompanha — as linhas de cards já se
          alinham pela altura do mais alto. */}
      {/* Mês vazio fica vazio mesmo (15/09/2026): a frase "Nenhum projeto neste
          mês" era uma linha de texto para dizer o que a ausência de linhas já
          dizia, repetida em até doze cards. E o rodapé "Ver os dias" saiu porque
          o card INTEIRO é o botão que abre o mês — o rótulo anunciava um clique
          que a pessoa já podia dar em qualquer ponto do card. */}
      <div className="flex flex-col gap-1.5 min-h-[52px]">
        {segmentos.map((seg) => <LinhaProjetoCard key={seg.item.id} seg={seg} />)}
      </div>
    </button>
  );
}

function LinhaProjetoCard({ seg }: { seg: SegmentoMes }) {
  const { item } = seg;
  return (
    <span className="flex items-center gap-2 min-w-0" title={`${item.titulo} — ${rotuloPeriodo(item)}`}>
      <span className="h-2 w-2 rounded-full shrink-0 bg-primary" />
      <span className={cx("text-xs font-semibold text-ink truncate flex-1 min-w-0", item.status === "Arquivado" && "line-through text-ink-3")}>
        {item.titulo}
      </span>
      <span className="text-2xs font-bold text-ink-3 tabular-nums shrink-0">
        {rotuloDias(seg)}
      </span>
    </span>
  );
}

/* -------------------------------- lista ----------------------------------- */

/**
 * A mesma informação do quadro, em lista.
 *
 * É a leitura que a equipe fazia no quadro preto: um mês embaixo do outro, tudo
 * na mesma coluna, sem precisar clicar em nada — dá para imprimir e pendurar.
 */
function VistaLista({
  itens,
  ano,
  hoje,
  onAbrirMes,
}: {
  itens: ProjetoNoCalendario[];
  ano: number;
  hoje: string;
  onAbrirMes: (mes: number) => void;
}) {
  const navigate = useNavigate();
  const meses = useMemo(
    () => MESES.map((_, mes) => ({ mes, segmentos: segmentosDoMes(itens, ano, mes) })).filter((m) => m.segmentos.length),
    [itens, ano]
  );

  return (
    <div className="flex flex-col gap-4">
      {meses.map(({ mes, segmentos }) => {
        const ehMesAtual = hoje.slice(0, 7) === `${ano}-${String(mes + 1).padStart(2, "0")}`;
        return (
          <Card key={mes} padded={false} className={cx("overflow-hidden", ehMesAtual && "ring-2 ring-primary/15 border-primary/45")}>
            <div className="flex items-center gap-2.5 px-5 py-3 border-b border-border-soft bg-muted/40">
              <span className="h-4 w-1.5 rounded-full bg-progress-grad" />
              <h3 className="font-bold text-base text-ink">
                {MESES[mes]} <span className="text-ink-3 font-semibold">de {ano}</span>
              </h3>
              {ehMesAtual && <span className="text-2xs font-semibold text-brand-forte bg-primary-soft rounded-pill px-2 py-0.5">Agora</span>}
              <Badge tom="warning">{segmentos.length} projeto{segmentos.length > 1 ? "s" : ""}</Badge>
              <button
                onClick={() => onAbrirMes(mes)}
                title={`Abrir ${MESES[mes]} dia a dia`}
                className="ml-auto text-xs font-bold text-ink-2 hover:text-brand-forte transition-colors flex items-center gap-1"
              >
                <IcCalendar width={14} height={14} /> {MESES[mes]} dia a dia
              </button>
            </div>
            {/* QUATRO COLUNAS, por mês (29/09/2026): nome completo, datas, local e
                produtor(a) responsável — o que a equipe procura na lista. Sem
                selo de status, dias ou modalidade: o projeto arquivado sai
                riscado, e o resto se vê no projeto. */}
            <div className="hidden md:grid grid-cols-[minmax(0,2.2fr)_minmax(0,1.1fr)_minmax(0,1.5fr)_minmax(0,1.3fr)] gap-4 px-5 py-2 border-b border-border-soft text-xs font-semibold text-muted-foreground">
              <span>Projeto</span>
              <span>Datas</span>
              <span>Local</span>
              <span>Produtor(a) Responsável</span>
            </div>
            <div className="divide-y divide-border-soft">
              {segmentos.map((seg) => {
                const { item } = seg;
                return (
                  <button
                    key={item.id}
                    onClick={() => navigate(`/projetos/${item.id}`)}
                    className="w-full text-left px-5 py-3 grid gap-x-4 gap-y-0.5 md:grid-cols-[minmax(0,2.2fr)_minmax(0,1.1fr)_minmax(0,1.5fr)_minmax(0,1.3fr)] items-center hover:bg-muted/40 transition-colors border-l-[6px] border-l-primary"
                  >
                    <span className={cx("text-sm font-bold text-ink", item.status === "Arquivado" && "line-through text-ink-3")}>
                      {item.titulo}
                    </span>
                    <span className="text-xs font-semibold text-ink tabular-nums">
                      {dataBR(item.inicio)}{item.inicio !== item.fim ? ` a ${dataBR(item.fim)}` : ""}
                    </span>
                    <span className="text-xs text-ink-2">{item.local || "—"}</span>
                    <span className="text-xs text-ink-2">{item.produtora || "—"}</span>
                  </button>
                );
              })}
            </div>
          </Card>
        );
      })}
    </div>
  );
}

/* ------------------------------ sem data ---------------------------------- */

/**
 * Projeto sem data de evento não pode ser desenhado — e some do quadro em
 * silêncio, que é justamente o que o quadro preto não deixava acontecer. Então
 * ele é cobrado aqui, com o caminho para preencher.
 */
function AvisoSemData({ semData }: { semData: { id: string; titulo: string; cliente: string }[] }) {
  const navigate = useNavigate();
  return (
    <div className="mt-5 rounded-card border border-warning/30 bg-warning-soft/60 px-4 py-3">
      <div className="text-xs font-bold text-warning">
        {semData.length} projeto{semData.length > 1 ? "s" : ""} ainda sem data de evento — não aparece
        {semData.length > 1 ? "m" : ""} no calendário.
      </div>
      <div className="mt-2 flex items-center gap-1.5 flex-wrap">
        {semData.map((p) => (
          <button
            key={p.id}
            onClick={() => navigate(`/projetos/${p.id}`)}
            title={`Abrir ${p.titulo} e preencher a data do evento`}
            className="h-7 px-3 rounded-pill bg-surface border border-border text-xs font-semibold text-ink-2 hover:text-ink hover:border-warning transition-colors max-w-[280px] truncate"
          >
            {p.titulo}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------- controles -------------------------------- */

function SetaAno({ titulo, onClick, virada }: { titulo: string; onClick: () => void; virada?: boolean }) {
  return (
    <button
      onClick={onClick}
      title={titulo}
      aria-label={titulo}
      className="h-8 w-8 grid place-items-center rounded-full text-ink-2 hover:text-brand-forte hover:bg-primary-soft transition-colors"
    >
      <IcChevron width={16} height={16} className={virada ? "rotate-180" : undefined} />
    </button>
  );
}

function BotaoVista({
  ativo,
  onClick,
  icone,
  children,
}: {
  ativo: boolean;
  onClick: () => void;
  icone: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={cx(
        "h-7 px-3 rounded-[8px] text-xs font-bold flex items-center gap-1.5 transition-colors",
        ativo ? "bg-primary-soft text-brand-forte" : "text-ink-2 hover:text-ink hover:bg-muted/60"
      )}
    >
      {icone}
      {children}
    </button>
  );
}
