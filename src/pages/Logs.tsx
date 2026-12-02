/**
 * LOGS — Atividades, Acessos e Erros (padrão de Logs, 26/11/2026).
 *
 * Só consulta: filtro, página, ordenação e total são feitos no banco (`consultar_logs`), que também
 * confere quem pode ver (`admin.logs` · ver). A trilha antiga (`audit_log`) vem unida na consulta.
 * Tudo o que vem do log é TEXTO: nada de HTML, Markdown ou link.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Download, ScrollText, Search } from "lucide-react";
import { PageShell } from "@/components/layout/AppLayout";
import { SubGuias } from "@/components/layout/SubGuias";
import { Badge, Button, Table, Tr, Td, type Tom } from "@/components/ui";
import { BarraFiltros } from "@/components/padrao/BarraFiltros";
import { filterControlClass } from "@/components/padrao/FilterPills";
import { EsqueletoTabela } from "@/components/padrao/EsqueletoTabela";
import { EstadoVazio } from "@/components/padrao/EstadoVazio";
import { CabecalhoDeColunaNoBanco, type ColunaDeLista, type OpcaoDoBanco } from "@/components/padrao/CabecalhoDeColuna";
import { JanelaModal, Presenca } from "@/components/padrao/JanelaModal";
import { CabecalhoJanela } from "@/components/padrao/CabecalhoJanela";
import { GRUDE_LISTA } from "@/components/listas/celulas";
import { useAuth } from "@/store/auth";
import { toast } from "@/store/toast";
import { baixarArquivo } from "@/lib/logs/baixarArquivo";
import { csvDosLogs, dataHoraBr, detalheComoTexto, nomeDoCsv } from "@/lib/logs/csv";
import {
  ABAS_LOGS, antesEDepois, coletarParaExportar, consultarLogs, filtrosIniciais, hojeISO, addDias,
  limitarPeriodo, LogsIndisponiveis, opcoesDeTela, rotuloDaAcao, rotuloDaTela, ROTULO_NIVEL, ROTULO_ORIGEM_LOG,
  ROTULO_RESULTADO, POR_PAGINA, TETO_EXPORTACAO, type AbaLogs, type FiltrosLogs, type ItemLog, type RespostaDeLogs,
} from "@/lib/logs/logsStore";
import { supabase } from "@/lib/supabaseClient";

const TOM_RESULTADO: Record<string, Tom> = { ok: "success", negado: "warning", falha: "danger" };
const TOM_NIVEL: Record<string, Tom> = { info: "neutral", aviso: "warning", erro: "danger", critico: "danger" };

/** Os filtros da consulta que moram no funil de uma coluna (a chave da coluna é o nome do filtro). */
type FiltroDeColunaLogs = "usuarioId" | "tela" | "nivel" | "resultado" | "origem";

/**
 * Nível e Resultado são dois filtros da consulta, mas cada aba mostra UM em coluna (Erros: Nível;
 * as outras: Resultado). O outro continua filtrável: fica como select à vista na barra, nunca escondido.
 */
const situacaoDaColuna = (aba: AbaLogs): "nivel" | "resultado" => (aba === "erros" ? "nivel" : "resultado");

/** O que o funil de cada coluna liga: usado na contagem do "Limpar filtros (N)" e para desligar todos. */
const chavesDosFunis = (aba: AbaLogs): FiltroDeColunaLogs[] => ["usuarioId", "tela", situacaoDaColuna(aba), "origem"];

const opcoesDe = (rotulos: Record<string, string>): OpcaoDoBanco[] =>
  Object.entries(rotulos).map(([valor, rotulo]) => ({ valor, rotulo }));

const COLUNAS_ESQUELETO = ["Data/hora", "Usuário", "Ação", "Alvo / tela", "Resultado", "Origem", "IP"];

export function Logs() {
  const podeExportar = useAuth((s) => s.podeAcao)("admin.logs", "exportar");
  const [filtros, setFiltros] = useState<FiltrosLogs>(() => filtrosIniciais(hojeISO()));
  const [buscaDigitada, setBuscaDigitada] = useState("");
  const [resposta, setResposta] = useState<RespostaDeLogs>({ total: 0, itens: [] });
  const [carregando, setCarregando] = useState(true);
  const [primeira, setPrimeira] = useState(true);
  const [erro, setErro] = useState("");
  const [indisponivel, setIndisponivel] = useState(false);
  const [aberto, setAberto] = useState<ItemLog | null>(null);
  const [exportando, setExportando] = useState(false);
  const [usuarios, setUsuarios] = useState<{ id: string; nome: string }[]>([]);
  const pedido = useRef(0);

  useEffect(() => {
    void supabase.from("perfis").select("id, nome").order("nome").then(({ data }) => setUsuarios((data ?? []) as { id: string; nome: string }[]));
  }, []);

  // A busca vale depois de uma pausa na digitação.
  useEffect(() => {
    const t = setTimeout(() => setFiltros((f) => (f.busca === buscaDigitada ? f : { ...f, busca: buscaDigitada, pagina: 1 })), 400);
    return () => clearTimeout(t);
  }, [buscaDigitada]);

  const carregar = useCallback(async (f: FiltrosLogs) => {
    const meu = ++pedido.current;
    setCarregando(true);
    try {
      const r = await consultarLogs(f);
      if (meu !== pedido.current) return; // uma consulta mais nova já está a caminho
      setResposta(r);
      setErro("");
    } catch (e) {
      if (meu !== pedido.current) return;
      if (e instanceof LogsIndisponiveis) setIndisponivel(true);
      else setErro(e instanceof Error ? e.message : "Não foi possível carregar os logs.");
    } finally {
      if (meu === pedido.current) {
        setCarregando(false);
        setPrimeira(false);
      }
    }
  }, []);

  useEffect(() => {
    void carregar(filtros);
  }, [filtros, carregar]);

  // Todo filtro volta para a página 1; a troca de página não.
  const mudar = (parcial: Partial<FiltrosLogs>) => setFiltros((f) => ({ ...f, pagina: 1, ...parcial }));
  const periodo = (dias: number) => {
    const fim = hojeISO();
    mudar({ inicio: addDias(fim, -(dias - 1)), fim });
  };
  const paginas = Math.max(1, Math.ceil(resposta.total / POR_PAGINA));
  const telas = useMemo(() => opcoesDeTela(), []);
  const ativos = [filtros.usuarioId, filtros.nivel, filtros.resultado, filtros.tela, filtros.origem, filtros.correlacao].filter(Boolean).length;

  async function exportar() {
    if (exportando) return;
    setExportando(true);
    try {
      const { itens, total, cortou } = await coletarParaExportar(filtros, consultarLogs);
      const nome = nomeDoCsv(filtros.aba, filtros.inicio, filtros.fim);
      // Exportar a própria trilha é justamente o evento que precisa ficar: o helper o registra.
      baixarArquivo(new Blob([csvDosLogs(itens)], { type: "text/csv;charset=utf-8" }), nome, "Logs (CSV)");
      if (cortou) {
        toast(`Exportação cortada: foram exportadas só as primeiras ${TETO_EXPORTACAO.toLocaleString("pt-BR")} linhas de ${total.toLocaleString("pt-BR")}. Reduza o período ou use filtros para exportar o resto.`, "warning");
      }
    } catch {
      toast("Não foi possível exportar os logs.", "danger");
    } finally {
      setExportando(false);
    }
  }

  if (indisponivel) {
    return (
      <PageShell title="Logs">
        <EstadoVazio icone={ScrollText} titulo="Os logs ainda não estão disponíveis neste ambiente (a atualização do banco está pendente)." />
      </PageShell>
    );
  }

  // A coluna de situação desta aba e o filtro que sobra (select à vista na barra).
  const situacao = situacaoDaColuna(filtros.aba);
  const erros = filtros.aba === "erros";
  const funisLigados = chavesDosFunis(filtros.aba).filter((c) => filtros[c]).length;
  /** Desliga só os funis das colunas: período, busca, correlação e o select à vista continuam. */
  const limparFunis = () => mudar({ usuarioId: "", tela: "", nivel: situacao === "nivel" ? "" : filtros.nivel, resultado: situacao === "resultado" ? "" : filtros.resultado, origem: "" });
  /** O "Limpar filtros" do estado vazio limpa TUDO que filtra: funis, o select à vista, a correlação e a busca. */
  const limparTudo = () => {
    setBuscaDigitada("");
    mudar({ usuarioId: "", nivel: "", resultado: "", tela: "", origem: "", correlacao: "", busca: "" });
  };
  const comFiltro = ativos > 0 || filtros.busca.trim() !== "";
  const primeiraCarga = primeira && carregando;

  const colunas: ColunaDeLista[] = [
    { rotulo: "Data/hora", chave: "em", tipo: "data", classe: "whitespace-nowrap" },
    { rotulo: "Usuário", chave: "usuarioId", semOrdenar: true },
    { rotulo: "Ação" },
    { rotulo: "Alvo / tela", chave: "tela", semOrdenar: true },
    { rotulo: erros ? "Nível" : "Resultado", chave: situacao, semOrdenar: true },
    { rotulo: "Origem", chave: "origem", semOrdenar: true },
    { rotulo: "IP" },
  ];
  const opcoesDosFunis: Record<string, readonly OpcaoDoBanco[]> = {
    usuarioId: usuarios.map((u) => ({ valor: u.id, rotulo: u.nome })),
    tela: telas,
    [situacao]: opcoesDe(erros ? ROTULO_NIVEL : ROTULO_RESULTADO),
    origem: opcoesDe(ROTULO_ORIGEM_LOG),
  };
  const escolhidos: Record<string, string> = {
    usuarioId: filtros.usuarioId, tela: filtros.tela, [situacao]: filtros[situacao], origem: filtros.origem,
  };

  return (
    <PageShell
      title="Logs"
      subtitle="Atividades, acessos e erros do aplicativo."
      // Barra de filtros e tabela de ponta a ponta no painel da pasta, sem outro cartão em volta.
      painelSemRecuo
      subabas={
        <SubGuias<AbaLogs>
          rotulo="Logs"
          atual={filtros.aba}
          onChange={(aba) => mudar({ aba })}
          abas={ABAS_LOGS.map((a) => ({ key: a.value, label: a.label }))}
        />
      }
    >
      {/* Sem botão "Filtros": Usuário, Tela, Nível/Resultado e Origem moram no funil da coluna
          (escolha única — a consulta aceita um valor por filtro — e a escolha volta à página 1). */}
      <div className="border-b border-border-soft">
        <BarraFiltros
          busca={buscaDigitada}
          onBusca={setBuscaDigitada}
          placeholderBusca="Buscar no texto"
          rotuloBusca="Buscar nos logs"
          contagem={primeiraCarga || erro ? undefined : `${resposta.total.toLocaleString("pt-BR")} evento(s)`}
          filtrosDeColuna={funisLigados}
          onLimpar={limparFunis}
          acoes={
            <>
              <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Período dos logs">
                <label className="text-xs font-semibold text-muted-foreground" htmlFor="logs-de">De</label>
                <input id="logs-de" type="date" className={`${filterControlClass} tabular-nums`} value={filtros.inicio} max={filtros.fim}
                  onChange={(e) => mudar(limitarPeriodo(e.target.value || filtros.inicio, filtros.fim))} />
                <label className="text-xs font-semibold text-muted-foreground" htmlFor="logs-ate">Até</label>
                <input id="logs-ate" type="date" className={`${filterControlClass} tabular-nums`} value={filtros.fim} max={hojeISO()}
                  onChange={(e) => mudar(limitarPeriodo(filtros.inicio, e.target.value || filtros.fim))} />
                {[1, 7, 30].map((d) => (
                  <Button key={d} size="sm" variant="secondary" onClick={() => periodo(d)}>{d === 1 ? "Hoje" : `${d} dias`}</Button>
                ))}
              </div>
              {/* O filtro de situação que a aba não mostra em coluna: à vista, nunca escondido. */}
              {erros ? (
                <select aria-label="Filtrar por resultado" value={filtros.resultado} onChange={(e) => mudar({ resultado: e.target.value })} className={filterControlClass}>
                  <option value="">Todos os resultados</option>
                  {Object.entries(ROTULO_RESULTADO).map(([v, r]) => <option key={v} value={v}>{r}</option>)}
                </select>
              ) : (
                <select aria-label="Filtrar por nível" value={filtros.nivel} onChange={(e) => mudar({ nivel: e.target.value })} className={filterControlClass}>
                  <option value="">Todos os níveis</option>
                  {Object.entries(ROTULO_NIVEL).map(([v, r]) => <option key={v} value={v}>{r}</option>)}
                </select>
              )}
              {filtros.correlacao && (
                <button type="button" onClick={() => mudar({ correlacao: "" })} className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40">
                  <Badge tom="info">Mesma correlação · limpar</Badge>
                </button>
              )}
              {podeExportar && (
                <Button variant="secondary" size="sm" icon={<Download aria-hidden className="h-4 w-4" />} onClick={() => void exportar()} disabled={exportando || !resposta.total}>
                  {exportando ? "Exportando…" : "Exportar CSV"}
                </Button>
              )}
            </>
          }
        />
      </div>

      {primeiraCarga ? (
        <EsqueletoTabela colunas={COLUNAS_ESQUELETO} rotulo="Carregando logs…" />
      ) : erro ? (
        <div className="p-8 text-center text-danger font-semibold" role="alert">{erro}</div>
      ) : resposta.itens.length === 0 ? (
        <EstadoVazio
          semCartao
          icone={comFiltro ? Search : ScrollText}
          titulo="Nenhum evento neste período e com estes filtros."
          acao={comFiltro ? <Button variant="secondary" onClick={limparTudo}>Limpar filtros</Button> : undefined}
        />
      ) : (
        <div aria-busy={carregando} className={carregando ? "opacity-60" : undefined}>
          <Table>
            <CabecalhoDeColunaNoBanco
              colunas={colunas}
              // O banco só ordena por data: o clique em "Data/hora" troca a ordem da consulta.
              ordem={{ chave: "em", sentido: filtros.ordem === "em_asc" ? "asc" : "desc" }}
              onOrdenar={() => setFiltros((f) => ({ ...f, pagina: 1, ordem: f.ordem === "em_desc" ? "em_asc" : "em_desc" }))}
              opcoes={opcoesDosFunis}
              filtros={escolhidos}
              // Escolha no funil é filtro como outro qualquer: volta para a página 1.
              onFiltro={(chave, valor) => mudar({ [chave]: valor } as Partial<FiltrosLogs>)}
              className={GRUDE_LISTA}
            />
            <tbody>
              {resposta.itens.map((l) => {
                const alvo = l.alvoRotulo || rotuloDaTela(l.tela) || l.mensagem || "—";
                return (
                  <Tr key={l.id} onClick={() => setAberto(l)} className="cursor-pointer">
                    <Td className="whitespace-nowrap text-xs text-ink-2">
                      <button type="button" className="hover:underline" aria-label={`Abrir o evento de ${dataHoraBr(l.em)}`}
                        onClick={(e) => { e.stopPropagation(); setAberto(l); }}>
                        {dataHoraBr(l.em)}
                      </button>
                    </Td>
                    <Td className="text-xs">{l.atorNome || "—"}</Td>
                    <Td className="text-xs font-semibold text-ink">{rotuloDaAcao(l.acao)}</Td>
                    <Td className="text-xs text-ink-2 max-w-[360px]"><span className="block truncate" title={l.mensagem ?? undefined}>{alvo}</span></Td>
                    <Td>
                      {erros
                        ? <Badge tom={TOM_NIVEL[l.nivel] ?? "neutral"}>{ROTULO_NIVEL[l.nivel] ?? l.nivel}</Badge>
                        : <Badge tom={TOM_RESULTADO[l.resultado] ?? "neutral"}>{ROTULO_RESULTADO[l.resultado] ?? l.resultado}</Badge>}
                    </Td>
                    <Td className="text-xs text-ink-2">{ROTULO_ORIGEM_LOG[l.origem ?? ""] ?? l.origem ?? "—"}</Td>
                    <Td className="text-xs text-ink-3">{l.ip || "—"}</Td>
                  </Tr>
                );
              })}
            </tbody>
          </Table>
          <nav aria-label="Páginas" className="flex items-center justify-between border-t border-border-soft px-4 py-3 text-xs text-ink-2">
            <span>{resposta.total.toLocaleString("pt-BR")} evento(s)</span>
            <span className="flex items-center gap-2">
              <Button size="sm" variant="secondary" disabled={filtros.pagina <= 1} onClick={() => setFiltros((f) => ({ ...f, pagina: f.pagina - 1 }))}>Página anterior</Button>
              Página {filtros.pagina} de {paginas}
              <Button size="sm" variant="secondary" disabled={filtros.pagina >= paginas} onClick={() => setFiltros((f) => ({ ...f, pagina: f.pagina + 1 }))}>Próxima página</Button>
            </span>
          </nav>
        </div>
      )}
      <Presenca valor={aberto}>
        {(item) => (
          <DetalheLog
            item={item}
            onClose={() => setAberto(null)}
            onCorrelacao={item.correlacao ? () => { mudar({ correlacao: item.correlacao ?? "" }); setAberto(null); } : undefined}
          />
        )}
      </Presenca>
    </PageShell>
  );
}

function Campo({ rotulo, valor }: { rotulo: string; valor: string | null | undefined }) {
  return (
    <div>
      <div className="text-xs font-semibold text-muted-foreground">{rotulo}</div>
      <div className="text-sm text-ink break-words">{valor || "—"}</div>
    </div>
  );
}

/** Popup "Detalhe do evento". Tudo como texto: o log também é escrito por quem nem entrou. */
function DetalheLog({ item, onClose, onCorrelacao }: { item: ItemLog; onClose: () => void; onCorrelacao?: () => void }) {
  const ad = antesEDepois(item);
  const bloco = (rotulo: string, valor: unknown) => (
    <div>
      <div className="text-xs font-semibold text-muted-foreground">{rotulo}</div>
      <pre className="mt-1 whitespace-pre-wrap break-words rounded-btn bg-muted/40 p-2 text-2xs">{detalheComoTexto(valor)}</pre>
    </div>
  );
  return (
    <JanelaModal onFechar={onClose} rotulo="Detalhe do evento" className="flex max-h-[90vh] w-full max-w-[640px] flex-col overflow-hidden bg-card">
      <CabecalhoJanela titulo="Detalhe do evento" subtitulo={rotuloDaAcao(item.acao)} onFechar={onClose} />
      <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
        <div className="grid grid-cols-2 gap-3">
          <Campo rotulo="Data e hora" valor={dataHoraBr(item.em)} />
          <Campo rotulo="Usuário" valor={item.atorNome} />
          <Campo rotulo="Ação" valor={rotuloDaAcao(item.acao)} />
          <Campo rotulo="Resultado" valor={ROTULO_RESULTADO[item.resultado] ?? item.resultado} />
          <Campo rotulo="Nível" valor={ROTULO_NIVEL[item.nivel] ?? item.nivel} />
          <Campo rotulo="Origem" valor={ROTULO_ORIGEM_LOG[item.origem ?? ""] ?? item.origem} />
          <Campo rotulo="Tela" valor={rotuloDaTela(item.tela)} />
          <Campo rotulo="Alvo" valor={[item.alvoTipo, item.alvoRotulo || item.alvoId].filter(Boolean).join(" · ")} />
          <Campo rotulo="IP" valor={item.ip} />
        </div>
        {item.mensagem && <div className="mt-4"><Campo rotulo="Mensagem" valor={item.mensagem} /></div>}
        {ad ? (
          <div className="mt-4 grid grid-cols-2 gap-3">
            {bloco("Antes", ad.antes)}
            {bloco("Depois", ad.depois)}
          </div>
        ) : item.detalhe ? (
          <div className="mt-4">{bloco("Detalhe", item.detalhe)}</div>
        ) : null}
        {item.userAgent && <div className="mt-4"><Campo rotulo="Navegador (user-agent)" valor={item.userAgent} /></div>}
      </div>
      <div className="flex justify-end gap-2 border-t border-border-soft px-6 py-4">
        {onCorrelacao && <Button variant="secondary" onClick={onCorrelacao}>Ver eventos da mesma correlação</Button>}
        <Button onClick={onClose}>Fechar</Button>
      </div>
    </JanelaModal>
  );
}
