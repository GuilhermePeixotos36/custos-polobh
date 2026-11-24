/**
 * CONSUMO DE IA (05/11/2026) — Configurações > Consumo de IA.
 *
 * Mostra, por mês, quanto as revisões de texto e as leituras de orçamento
 * gastaram em tokens e em dólar (custo ESTIMADO pela tabela de preços do
 * modelo; a conta oficial é a do painel da OpenAI). Exporta para Excel.
 * Os dados vêm da tabela `ia_uso`, que só a Direção, o Administrativo e o
 * Admin podem ler.
 *
 * A lista de CHAMADAS segue o padrão de listas (24/11/2026, "tem que ter em todas as listas"):
 * ordenar + funil por coluna, com a barra mostrando a contagem e o "Limpar filtros (N)". Os
 * quadros "Por tipo de uso" e "Por pessoa" são resumos (somas do mês), não listas: ficam como
 * estão, como os quadros de Resumo dos Custos da EC.
 */
import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Card, CardTitle, Input, Button, Table, THead, Th, Tr, Td, EmptyState, Badge } from "@/components/ui";
import { BarraFiltros } from "@/components/padrao/BarraFiltros";
import { EstadoVazio } from "@/components/padrao/EstadoVazio";
import { CabecalhoDeColuna, useFiltrosDeColuna, type ColunaDeLista } from "@/components/padrao/CabecalhoDeColuna";
import { useOrdenacao } from "@/components/padrao/CabecalhoOrdenavel";
import { ordenarPorColuna, type ValorOrdenavel } from "@/components/padrao/ordenacaoTabela";
import { diaDoCarimbo, filtrarPorColunas, type ExtratoresDeFiltro } from "@/components/padrao/filtrosColuna";
import { IcDownload } from "@/components/icons";
import { supabase } from "@/lib/supabaseClient";
import { baixarArquivo } from "@/lib/download";
import { useAsync } from "@/hooks/useAsync";
import { dataBR, dataHoraBR } from "@/lib/format";
import { toast } from "@/store/toast";
import {
  ROTULO_FUNCAO_IA, formatarTokens, formatarUsd, resumirConsumo,
  type FuncaoIa, type RegistroIa, type Totais,
} from "@/domain/consumoIa";

const mesAtual = () => new Date().toISOString().slice(0, 7);

function intervaloDoMes(mes: string): { de: string; ate: string } {
  const [a, m] = mes.split("-").map(Number);
  return { de: new Date(a, m - 1, 1).toISOString(), ate: new Date(a, m, 1).toISOString() };
}

async function carregar(mes: string): Promise<RegistroIa[]> {
  const { de, ate } = intervaloDoMes(mes);
  const { data, error } = await supabase
    .from("ia_uso")
    .select("*")
    .gte("criado_em", de)
    .lt("criado_em", ate)
    .order("criado_em", { ascending: false })
    .limit(5000);
  if (error) throw error;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (data ?? []).map((r: any) => ({
    id: r.id,
    criadoEm: r.criado_em,
    usuario: r.usuario ?? "",
    funcao: r.funcao as FuncaoIa,
    modelo: r.modelo ?? "",
    tokensEntrada: Number(r.tokens_entrada) || 0,
    tokensSaida: Number(r.tokens_saida) || 0,
    custoUsd: Number(r.custo_usd) || 0,
    sucesso: !!r.sucesso,
    erro: r.erro ?? "",
    itens: Number(r.itens) || 0,
    duracaoMs: Number(r.duracao_ms) || 0,
  }));
}

async function exportarExcel(mes: string, registros: RegistroIa[]) {
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  const { total, porFuncao, porPessoa } = resumirConsumo(registros);
  const cabecalho = (ws: import("exceljs").Worksheet) => {
    ws.getRow(1).font = { bold: true };
    ws.columns.forEach((c) => { c.width = Math.max(14, String(c.header ?? "").length + 4); });
  };
  const linhaTotais = (t: Totais) => [t.chamadas, t.falhas, t.tokensEntrada, t.tokensSaida, t.tokensEntrada + t.tokensSaida, Number(t.custoUsd.toFixed(6))];
  const colsTotais = ["Chamadas", "Falhas", "Tokens de entrada", "Tokens de saída", "Tokens no total", "Custo estimado (US$)"];

  const resumo = wb.addWorksheet("Resumo");
  resumo.columns = [{ header: "Tipo de uso" }, ...colsTotais.map((h) => ({ header: h }))];
  porFuncao.forEach((f) => resumo.addRow([ROTULO_FUNCAO_IA[f.funcao] ?? f.funcao, ...linhaTotais(f.totais)]));
  resumo.addRow(["Total", ...linhaTotais(total)]).font = { bold: true };
  cabecalho(resumo);

  const pessoas = wb.addWorksheet("Por pessoa");
  pessoas.columns = [{ header: "Pessoa" }, ...colsTotais.map((h) => ({ header: h }))];
  porPessoa.forEach((p) => pessoas.addRow([p.usuario, ...linhaTotais(p.totais)]));
  cabecalho(pessoas);

  const chamadas = wb.addWorksheet("Chamadas");
  chamadas.columns = ["Data e hora", "Pessoa", "Tipo de uso", "Modelo", "Itens", "Tokens de entrada", "Tokens de saída", "Custo estimado (US$)", "Duração (s)", "Resultado"].map((h) => ({ header: h }));
  registros.forEach((r) => chamadas.addRow([
    dataHoraBR(r.criadoEm), r.usuario, ROTULO_FUNCAO_IA[r.funcao] ?? r.funcao, r.modelo, r.itens,
    r.tokensEntrada, r.tokensSaida, Number(r.custoUsd.toFixed(6)), Math.round(r.duracaoMs / 100) / 10,
    r.sucesso ? "OK" : `Falhou: ${r.erro}`,
  ]));
  cabecalho(chamadas);

  const buffer = await wb.xlsx.writeBuffer();
  // Pelo helper único de download: é ele que registra a exportação na tela Logs.
  baixarArquivo(
    `consumo-ia-polobh-${mes}.xlsx`,
    new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
    { detalhe: { mes, linhas: registros.length } },
  );
  toast("Relatório de consumo de IA exportado.", "success");
}

function Numero({ rotulo, valor, detalhe }: { rotulo: string; valor: string; detalhe?: string }) {
  return (
    <div className="rounded-card border border-border bg-white px-4 py-3">
      <div className="text-xs font-bold text-muted-foreground">{rotulo}</div>
      <div className="font-bold text-2xl text-ink tabular-nums mt-0.5">{valor}</div>
      {detalhe && <div className="text-2xs text-ink-3">{detalhe}</div>}
    </div>
  );
}

export function ConsumoIaCard() {
  const [mes, setMes] = useState(mesAtual());
  const { data, loading } = useAsync(() => carregar(mes), [mes], { oQue: "o consumo de IA" });
  const registros = useMemo(() => data ?? [], [data]);
  const { total, porFuncao, porPessoa } = useMemo(() => resumirConsumo(registros), [registros]);

  return (
    <div className="space-y-4">
      <Card>
        <CardTitle hint="Tokens e custo estimado de cada revisão de texto e leitura de orçamento feita com IA. A conta oficial é a do painel da OpenAI.">
          Consumo de IA
        </CardTitle>
        <div className="flex flex-wrap items-end gap-3 mt-1">
          <label className="text-xs font-bold text-ink-2">
            Mês
            <Input type="month" className="mt-1 w-[170px]" value={mes} onChange={(e) => setMes(e.target.value || mesAtual())} />
          </label>
          <Button variant="secondary" size="sm" onClick={() => void exportarExcel(mes, registros)} disabled={!registros.length}>
            <IcDownload width={15} height={15} /> Exportar Excel
          </Button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-4">
          <Numero rotulo="Custo estimado" valor={formatarUsd(total.custoUsd)} detalhe="no mês escolhido" />
          <Numero rotulo="Chamadas" valor={String(total.chamadas)} detalhe={total.falhas ? `${total.falhas} com falha` : "nenhuma falha"} />
          <Numero rotulo="Tokens" valor={formatarTokens(total.tokensEntrada + total.tokensSaida)} detalhe={`${formatarTokens(total.tokensEntrada)} de entrada · ${formatarTokens(total.tokensSaida)} de saída`} />
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card padded={false}>
          <div className="px-5 pt-4"><CardTitle>Por tipo de uso</CardTitle></div>
          {porFuncao.length ? (
            <Table>
              <THead><Tr><Th>Tipo</Th><Th align="right">Chamadas</Th><Th align="right">Tokens</Th><Th align="right">Custo</Th></Tr></THead>
              <tbody>
                {porFuncao.map((f) => (
                  <Tr key={f.funcao}>
                    <Td>{ROTULO_FUNCAO_IA[f.funcao] ?? f.funcao}</Td>
                    <Td align="right">{f.totais.chamadas}</Td>
                    <Td align="right">{formatarTokens(f.totais.tokensEntrada + f.totais.tokensSaida)}</Td>
                    <Td align="right">{formatarUsd(f.totais.custoUsd)}</Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          ) : <EmptyState title={loading ? "Carregando…" : "Nenhum uso de IA neste mês."} />}
        </Card>
        <Card padded={false}>
          <div className="px-5 pt-4"><CardTitle>Por pessoa</CardTitle></div>
          {porPessoa.length ? (
            <Table>
              <THead><Tr><Th>Pessoa</Th><Th align="right">Chamadas</Th><Th align="right">Tokens</Th><Th align="right">Custo</Th></Tr></THead>
              <tbody>
                {porPessoa.map((p) => (
                  <Tr key={p.usuario}>
                    <Td>{p.usuario}</Td>
                    <Td align="right">{p.totais.chamadas}</Td>
                    <Td align="right">{formatarTokens(p.totais.tokensEntrada + p.totais.tokensSaida)}</Td>
                    <Td align="right">{formatarUsd(p.totais.custoUsd)}</Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          ) : <EmptyState title={loading ? "Carregando…" : "Nenhum uso de IA neste mês."} />}
        </Card>
      </div>

      <Card padded={false}>
        <div className="px-5 pt-4"><CardTitle hint="Até 100 por vez na tela, já com os filtros; a lista completa do mês vai no Excel">Chamadas</CardTitle></div>
        {registros.length ? (
          <ListaDeChamadas registros={registros} />
        ) : <EmptyState title={loading ? "Carregando…" : "Nenhum uso de IA neste mês."} />}
      </Card>
    </div>
  );
}

/* --------------------------------- chamadas --------------------------------- */

/** Quantas chamadas a tela desenha de uma vez; o resto vai no Excel. */
const LIMITE_NA_TELA = 100;

const tokensDe = (r: RegistroIa) => r.tokensEntrada + r.tokensSaida;
const resultadoDe = (r: RegistroIa) => (r.sucesso ? "OK" : "Falhou");

/**
 * Tokens e Custo mudam a cada chamada: só ordenam — no funil seriam uma lista de valores únicos,
 * que não separa nada. As outras colunas filtram.
 */
const COLUNAS_CHAMADAS: ColunaDeLista[] = [
  { rotulo: "Data e hora", chave: "quando", tipo: "data", classe: "whitespace-nowrap", formatarFiltro: (v) => dataBR(v) },
  { rotulo: "Pessoa", chave: "pessoa", tipo: "texto" },
  { rotulo: "Tipo", chave: "tipo", tipo: "texto" },
  { rotulo: "Modelo", chave: "modelo", tipo: "natural" },
  { rotulo: "Tokens", chave: "tokens", tipo: "numero", classe: "text-right" },
  { rotulo: "Custo", chave: "custo", tipo: "numero", classe: "text-right" },
  { rotulo: "Resultado", chave: "resultado", tipo: "texto" },
];
const ORDEM_CHAMADAS: Record<string, (r: RegistroIa) => ValorOrdenavel> = {
  quando: (r) => r.criadoEm,
  pessoa: (r) => r.usuario,
  tipo: (r) => ROTULO_FUNCAO_IA[r.funcao] ?? r.funcao,
  modelo: (r) => r.modelo,
  tokens: tokensDe,
  custo: (r) => r.custoUsd,
  resultado: resultadoDe,
};
const FILTRO_CHAMADAS: ExtratoresDeFiltro<RegistroIa> = {
  quando: (r) => diaDoCarimbo(r.criadoEm),
  pessoa: (r) => r.usuario,
  tipo: (r) => ROTULO_FUNCAO_IA[r.funcao] ?? r.funcao,
  modelo: (r) => r.modelo,
  resultado: resultadoDe,
};
const desempateChamadas = (a: RegistroIa, b: RegistroIa) => b.criadoEm.localeCompare(a.criadoEm) || String(a.id).localeCompare(String(b.id));

/**
 * As chamadas do mês. O funil filtra o MÊS INTEIRO carregado (não só as 100 da tela) e só depois
 * a tela corta nas 100 primeiras da ordem escolhida — filtrar "Falhou" mostra as falhas do mês,
 * e não as falhas que por acaso estavam entre as 100 mais recentes.
 */
function ListaDeChamadas({ registros }: { registros: RegistroIa[] }) {
  const filtrosColuna = useFiltrosDeColuna();
  // Registro datado: a mais recente primeiro.
  const { ordem, ordenarPor } = useOrdenacao({ chave: "quando", sentido: "desc" });
  const filtradas = ordenarPorColuna(filtrarPorColunas(registros, filtrosColuna.filtros, FILTRO_CHAMADAS), COLUNAS_CHAMADAS, ordem, ORDEM_CHAMADAS, desempateChamadas);
  const naTela = filtradas.slice(0, LIMITE_NA_TELA);
  return (
    <>
      <BarraFiltros
        contagem={filtradas.length > LIMITE_NA_TELA ? `${naTela.length} de ${filtradas.length} chamada(s)` : `${filtradas.length} chamada(s)`}
        filtrosDeColuna={filtrosColuna.ativos}
        onLimpar={filtrosColuna.limpar}
        className="border-b border-border-soft"
      />
      {filtradas.length === 0 ? (
        <EstadoVazio
          semCartao
          icone={Search}
          titulo="Nenhuma chamada encontrada."
          descricao="Nenhuma chamada com esses filtros."
          acao={<Button variant="secondary" onClick={filtrosColuna.limpar}>Limpar filtros</Button>}
        />
      ) : (
        <div className="overflow-x-auto">
          <Table>
            <CabecalhoDeColuna
              colunas={COLUNAS_CHAMADAS}
              ordem={ordem}
              onOrdenar={ordenarPor}
              itens={registros}
              valoresFiltro={FILTRO_CHAMADAS}
              filtros={filtrosColuna.filtros}
              onFiltros={filtrosColuna.setFiltros}
            />
            <tbody>
              {naTela.map((r) => (
                <Tr key={r.id}>
                  <Td className="whitespace-nowrap text-ink-2">{dataHoraBR(r.criadoEm)}</Td>
                  <Td>{r.usuario}</Td>
                  <Td>{ROTULO_FUNCAO_IA[r.funcao] ?? r.funcao}{r.itens ? <span className="text-ink-3"> · {r.itens}</span> : null}</Td>
                  <Td className="text-ink-2 text-xs">{r.modelo || "—"}</Td>
                  <Td align="right">{formatarTokens(tokensDe(r))}</Td>
                  <Td align="right">{formatarUsd(r.custoUsd)}</Td>
                  <Td>{r.sucesso ? <Badge tom="success">OK</Badge> : <span title={r.erro}><Badge tom="danger">Falhou</Badge></span>}</Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        </div>
      )}
    </>
  );
}
