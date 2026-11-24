/**
 * Lista da tela Logs + páginas (padrão LSPRO, 24/11/2026).
 *
 * Ordem, página e total vêm do BANCO: a tabela nunca ordena nem filtra em memória. A única coluna
 * ordenável é "Data/hora", e o clique troca a ordem da consulta (`onAlternarOrdem`).
 *
 * Funil por coluna (24/11/2026, "tem que ter em todas as listas"), na variante do banco
 * (`CabecalhoDeColunaNoBanco`): o funil oferece os valores conhecidos de cada filtro que a consulta
 * `consultar_logs` aceita — e só esses —, e a escolha volta ao banco pela tela (`onFiltro`, que
 * volta para a página 1). Colunas com funil: Usuário (a lista de usuários, quando a tela a tem),
 * Alvo / tela (as telas do app), Nível ou Resultado (conforme a aba) e Origem. Ação e IP não têm
 * filtro na consulta — a categoria vem da aba e não há parâmetro de ação nem de IP —, e ficam só
 * com o rótulo; nenhuma delas ordena, porque o banco só ordena por data.
 */
import { ChevronLeft, ChevronRight } from "lucide-react";
import { CabecalhoDeColunaNoBanco, type ColunaDeLista, type OpcaoDoBanco } from "@/components/padrao/CabecalhoDeColuna";
import { Selo, type TomDoSelo } from "@/components/padrao/Selo";
import { Button } from "@/components/padrao/button";
import { cn } from "@/lib/utils";
import { dataHoraBr } from "@/lib/logs/csv";
import {
  POR_PAGINA, ROTULO_NIVEL, ROTULO_ORIGEM_LOG, ROTULO_RESULTADO, filtroDaColunaDeSituacao, opcoesDeTela, rotuloDaAcao, rotuloDaOrigem,
  rotuloDaTela, type AbaLogs, type FiltroDeColunaLogs, type FiltrosLogs, type ItemLog,
} from "@/lib/logs/logsStore";

const TOM_RESULTADO: Record<string, TomDoSelo> = { ok: "sucesso", negado: "atencao", falha: "perigo" };
const TOM_NIVEL: Record<string, TomDoSelo> = { info: "neutro", aviso: "atencao", erro: "perigo", critico: "perigo" };

/** "Alvo / tela": o rótulo do alvo; senão o nome da tela; senão a mensagem; senão "—". */
function alvoOuTela(item: ItemLog): string {
  return item.alvoRotulo?.trim() || rotuloDaTela(item.tela) || item.alvoTipo?.trim() || item.mensagem?.trim() || "—";
}

const opcoesDe = (rotulos: Record<string, string>): OpcaoDoBanco[] =>
  Object.entries(rotulos).map(([valor, rotulo]) => ({ valor, rotulo }));

export function TabelaLogs({ aba, itens, total, pagina, ordem, recarregando, onAbrir, onAlternarOrdem, onPagina, filtros, onFiltro, usuarios }: {
  aba: AbaLogs;
  /** Os filtros da consulta: os funis mostram o valor escolhido de cada um. */
  filtros: FiltrosLogs;
  /** Escolha num funil: a tela grava no filtro da consulta (e volta para a página 1). */
  onFiltro: (filtro: FiltroDeColunaLogs, valor: string) => void;
  /** Usuários do filtro (id → nome). Sem eles, a coluna Usuário fica sem funil. */
  usuarios?: readonly OpcaoDoBanco[];
  itens: ItemLog[];
  total: number;
  pagina: number;
  ordem: "em_desc" | "em_asc";
  /** Troca de filtro ou de página com a lista na tela: esmaece, não some. */
  recarregando: boolean;
  onAbrir: (item: ItemLog) => void;
  onAlternarOrdem: () => void;
  onPagina: (pagina: number) => void;
}) {
  const paginas = Math.max(1, Math.ceil(total / POR_PAGINA));
  const erros = aba === "erros";
  const situacao = filtroDaColunaDeSituacao(aba);
  // A chave da coluna é o NOME do filtro da consulta: é ela que o funil devolve em `onFiltro`.
  const colunas: ColunaDeLista[] = [
    { rotulo: "Data/hora", chave: "em", tipo: "data", classe: "whitespace-nowrap" },
    { rotulo: "Usuário", chave: "usuarioId", semOrdenar: true },
    { rotulo: "Ação" },
    { rotulo: "Alvo / tela", chave: "tela", semOrdenar: true },
    { rotulo: erros ? "Nível" : "Resultado", chave: situacao, semOrdenar: true },
    { rotulo: "Origem", chave: "origem", semOrdenar: true },
    { rotulo: "IP" },
  ];
  const opcoes: Record<string, readonly OpcaoDoBanco[]> = {
    ...(usuarios ? { usuarioId: usuarios } : {}),
    tela: opcoesDeTela(),
    [situacao]: opcoesDe(erros ? ROTULO_NIVEL : ROTULO_RESULTADO),
    origem: opcoesDe(ROTULO_ORIGEM_LOG),
  };
  const escolhidos: Record<string, string> = {
    usuarioId: filtros.usuarioId, tela: filtros.tela, [situacao]: filtros[situacao], origem: filtros.origem,
  };

  return (
    <>
      <div className="overflow-x-auto">
        <table
          aria-busy={recarregando || undefined}
          className={cn("lista-matriz w-full text-sm transition-opacity duration-(--duracao-rapida)", recarregando && "opacity-60")}
        >
          <CabecalhoDeColunaNoBanco
            colunas={colunas}
            ordem={{ chave: "em", sentido: ordem === "em_asc" ? "asc" : "desc" }}
            onOrdenar={onAlternarOrdem}
            opcoes={opcoes}
            filtros={escolhidos}
            onFiltro={(chave, valor) => onFiltro(chave as FiltroDeColunaLogs, valor)}
          />
          <tbody>
            {itens.map((item) => {
              const quando = dataHoraBr(item.em);
              const alvo = alvoOuTela(item);
              return (
                <tr key={item.id} onClick={() => onAbrir(item)} className="cursor-pointer">
                  <td className="whitespace-nowrap px-4 py-3 tabular-nums">
                    {/* A linha inteira abre o detalhe; o botão é o caminho do teclado e do leitor de tela. */}
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); onAbrir(item); }}
                      aria-label={`Abrir o evento de ${quando}`}
                      className="rounded-sm font-semibold text-brand-forte hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
                    >
                      {quando}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-foreground">{item.atorNome?.trim() || "—"}</td>
                  <td className="px-4 py-3 text-foreground">{rotuloDaAcao(item.acao)}</td>
                  <td className="max-w-[22rem] truncate px-4 py-3 text-muted-foreground" title={item.mensagem ?? undefined}>{alvo}</td>
                  <td className="px-4 py-3">
                    {erros ? (
                      <Selo tom={TOM_NIVEL[item.nivel] ?? "neutro"} ponto={item.nivel === "critico"}>{ROTULO_NIVEL[item.nivel] ?? item.nivel}</Selo>
                    ) : (
                      <Selo tom={TOM_RESULTADO[item.resultado] ?? "neutro"}>{ROTULO_RESULTADO[item.resultado] ?? item.resultado}</Selo>
                    )}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{rotuloDaOrigem(item)}</td>
                  <td className="whitespace-nowrap px-4 py-3 tabular-nums text-muted-foreground">{item.ip || "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <nav aria-label="Páginas" className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3">
        <span className="text-xs tabular-nums text-muted-foreground">{total} evento(s)</span>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" aria-label="Página anterior" disabled={pagina <= 1 || recarregando} onClick={() => onPagina(pagina - 1)}>
            <ChevronLeft aria-hidden />
          </Button>
          <span className="text-xs tabular-nums text-muted-foreground">Página {pagina} de {paginas}</span>
          <Button variant="outline" size="icon" aria-label="Próxima página" disabled={pagina >= paginas || recarregando} onClick={() => onPagina(pagina + 1)}>
            <ChevronRight aria-hidden />
          </Button>
        </div>
      </nav>
    </>
  );
}
