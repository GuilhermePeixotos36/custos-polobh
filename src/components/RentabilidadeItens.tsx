import { useState } from "react";
import { brl, pct, cx } from "@/lib/format";
import { Button, Input, CurrencyInput } from "@/components/ui";
import { BarraFiltros } from "@/components/padrao/BarraFiltros";
import { CabecalhoDeColuna, type ColunaDeLista } from "@/components/padrao/CabecalhoDeColuna";
import { ordenarPorColuna, type ValorOrdenavel } from "@/components/padrao/ordenacaoTabela";
import { filtrarPorColunas, type ExtratoresDeFiltro } from "@/components/padrao/filtrosColuna";
import { GRUDE_LISTA } from "@/components/listas/celulas";
import { useFiltrosDeColunaGuardados, useOrdenacaoGuardada } from "@/hooks/useListaGuardada";
import { IcDownload, IcEye, IcPlus } from "@/components/icons";
import { calcularRentabilidade, type CustoInterno, type LinhaRentabilidade } from "@/domain/rentabilidade";
import type { Ec } from "@/data/types";

/** Cor do percentual de rentabilidade. */
function tomRent(p: number | null): string {
  if (p === null) return "text-ink-3";
  if (p < 0) return "text-danger";
  if (p < 0.1) return "text-warning";
  return "text-success";
}

/** A faixa da rentabilidade — as mesmas três cores de `tomRent`, que é o que se procura no funil. */
function faixaRent(p: number | null): string {
  if (p === null) return "";
  if (p < 0) return "Negativa";
  if (p < 0.1) return "Abaixo de 10%";
  return "10% ou mais";
}

/**
 * Colunas no padrão de listas (24/11/2026, "tem que ter em todas as listas").
 *
 * - **Item** ordena pela POSIÇÃO na EC, não pelo nome: a ordem padrão desta tabela é a do
 *   documento (é com ele na mão que se confere a margem), e assim ela continua a um clique de
 *   distância, como manda o padrão — o segundo clique inverte. O funil de Item oferece os nomes.
 * - Os valores em reais só ordenam: cada item tem o seu, e o funil seria uma lista de valores
 *   únicos. A Rentabilidade filtra pela faixa (negativa / abaixo de 10% / 10% ou mais), e a
 *   Justificativa por "Com justificativa" / "Sem justificativa".
 */
const COLUNAS: ColunaDeLista[] = [
  // `px-3`: o mesmo recuo das células desta tabela, mais apertada que as listas comuns.
  { rotulo: "Item", chave: "item", tipo: "natural", classe: "px-3" },
  { rotulo: "Valor na EC", chave: "valorEc", tipo: "numero", classe: "px-3 text-right" },
  { rotulo: "Valor Líquido OS", chave: "valorOs", tipo: "numero", classe: "px-3 text-right" },
  { rotulo: "Rentabilidade", chave: "rent", tipo: "numero", classe: "px-3 text-right" },
  { rotulo: "Justificativa Rentabilidade", chave: "justificativa", tipo: "texto", classe: "px-3" },
];
const FILTROS: ExtratoresDeFiltro<LinhaRentabilidade> = {
  item: (l) => l.item,
  rent: (l) => faixaRent(l.percent),
  justificativa: (l) => (l.justificativa ? "Com justificativa" : "Sem justificativa"),
};

const novoId = () =>
  globalThis.crypto?.randomUUID?.() ?? `ci-${Math.random().toString(36).slice(2)}`;

/**
 * A RENTABILIDADE do projeto — redesenhada em 15/09/2026 (ver
 * `domain/rentabilidade`, onde mora a conta).
 *
 * As colunas passaram a ser as do check-list: **Item · Valor na EC · Valor
 * Líquido OS · Rentabilidade · Justificativa**. Entraram as linhas de
 * honorários e encargos (elas estão no total da EC, e sem elas a tabela não
 * batia com o documento) e os **custos internos**, lançados aqui — a diária da
 * equipe, o combustível, o que a casa gasta e não cobra item a item.
 *
 * A JUSTIFICATIVA é a do BV do item, e abre no clique: o texto costuma ter duas
 * linhas e, em coluna fixa, empurraria os valores para fora da tela. Era a
 * informação que obrigava a abrir a EC item a item para achar.
 *
 * O percentual do rodapé é sobre o **valor total da EC**, como pedido.
 */
export function RentabilidadeItens({
  ec,
  gastoPorLinha,
  podeEditar = false,
  onCustosInternos,
  onExportar,
  onImprimir,
}: {
  ec: Ec;
  gastoPorLinha?: Record<string, number>;
  /** Custos internos são lançados aqui; a EC os guarda (ver `Ec.custosInternos`). */
  podeEditar?: boolean;
  onCustosInternos?: (custos: CustoInterno[]) => void;
  onExportar?: () => void;
  onImprimir?: () => void;
}) {
  const custos = ec.custosInternos ?? [];
  const r = calcularRentabilidade(ec, gastoPorLinha ?? {}, custos);
  const [justificativaAberta, setJustificativaAberta] = useState<string | null>(null);

  // Funil e ordem guardados por usuário (lista "rentabilidade"; `usePreferencia`). A ordem do
  // documento (Item pela posição na EC, ver `COLUNAS`) é a padrão.
  const filtrosColuna = useFiltrosDeColunaGuardados("rentabilidade", Object.keys(FILTROS));
  const { ordem, ordenarPor } = useOrdenacaoGuardada("rentabilidade", { chave: "item", sentido: "asc" });

  const mudarCusto = (id: string, patch: Partial<CustoInterno>) =>
    onCustosInternos?.(custos.map((c) => (c.id === id ? { ...c, ...patch } : c)));

  const posicao = new Map(r.linhas.map((l, i) => [l.id, i]));
  const valoresOrdem: Record<string, (l: LinhaRentabilidade) => ValorOrdenavel> = {
    item: (l) => String(posicao.get(l.id) ?? 0),
    valorEc: (l) => l.valorEc,
    valorOs: (l) => l.valorLiquidoOs,
    rent: (l) => l.percent,
    justificativa: (l) => l.justificativa,
  };
  const visiveis = ordenarPorColuna(
    filtrarPorColunas(r.linhas, filtrosColuna.filtros, FILTROS), COLUNAS, ordem, valoresOrdem,
    (a, b) => (posicao.get(a.id) ?? 0) - (posicao.get(b.id) ?? 0),
  );
  const filtrando = filtrosColuna.ativos > 0;

  // Agrupa só para exibir: os grupos na ordem de aparição na EC, e dentro de cada um as linhas na
  // ordem escolhida no cabeçalho. Grupo sem linha visível (pelo funil) some.
  const ordemGrupo = new Map<string, number>();
  for (const l of r.linhas) if (!ordemGrupo.has(l.grupo)) ordemGrupo.set(l.grupo, ordemGrupo.size);
  const porGrupo = new Map<string, LinhaRentabilidade[]>();
  for (const l of visiveis) porGrupo.set(l.grupo, [...(porGrupo.get(l.grupo) ?? []), l]);
  const grupos = [...porGrupo]
    .sort(([a], [b]) => (ordemGrupo.get(a) ?? 0) - (ordemGrupo.get(b) ?? 0))
    .map(([nome, itens]) => ({ nome, itens }));

  return (
    <div>
      {/* A barra do padrão (contagem e "Limpar filtros (N)") divide a fileira com os botões de
          exportar, que continuam à direita. */}
      <div className="flex flex-wrap items-center justify-between gap-2 pr-3">
        <BarraFiltros
          contagem={`${visiveis.length} item(ns)`}
          filtrosDeColuna={filtrosColuna.ativos}
          onLimpar={filtrosColuna.limpar}
        />
        <div className="flex flex-wrap items-center justify-end gap-2">
        {onExportar && (
          <Button variant="secondary" size="sm" icon={<IcDownload width={15} height={15} />} onClick={onExportar}>
            Rentabilidade Excel
          </Button>
        )}
        {onImprimir && (
          <Button variant="secondary" size="sm" icon={<IcEye width={15} height={15} />} onClick={onImprimir}>
            Rentabilidade PDF
          </Button>
        )}
        </div>
      </div>

      {/* `md:overflow-visible`: o cabeçalho das colunas gruda abaixo do da página (main), e um
          contêiner com rolagem horizontal prenderia o sticky. */}
      <div className="overflow-x-auto md:overflow-visible">
        {/* Lista do padrão: cabeçalho e réguas vêm da `lista-matriz`. */}
        <table className="lista-matriz w-full text-sm border-t border-border">
          <CabecalhoDeColuna
            colunas={COLUNAS}
            ordem={ordem}
            onOrdenar={ordenarPor}
            itens={r.linhas}
            valoresFiltro={FILTROS}
            filtros={filtrosColuna.filtros}
            onFiltros={filtrosColuna.setFiltros}
            className={GRUDE_LISTA}
          />
          <tbody>
            {r.linhas.length === 0 && (
              <tr>
                <td colSpan={5} className="px-3 py-6 text-center text-ink-3 text-xs">
                  Nenhum item com custo na EC ou pagamento por OS ainda.
                </td>
              </tr>
            )}
            {r.linhas.length > 0 && visiveis.length === 0 && (
              <tr>
                <td colSpan={5} className="px-3 py-6 text-center text-xs text-muted-foreground">
                  <p className="font-semibold text-foreground">Nenhum item encontrado.</p>
                  <p className="mt-1">Nenhum item com esses filtros.</p>
                  <div className="mt-3 flex justify-center">
                    <Button variant="secondary" size="sm" onClick={filtrosColuna.limpar}>Limpar filtros</Button>
                  </div>
                </td>
              </tr>
            )}
            {grupos.map((g) => (
              <FragmentoGrupo key={g.nome} nome={g.nome}>
                {g.itens.map((l) => (
                  <tr key={l.id} className="align-top">
                    <td className="px-3 py-2.5 pl-6">
                      <div className={cx("font-semibold", l.origem === "item" ? "text-ink" : "text-ink-2 italic")}>
                        {l.item}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-right font-bold text-ink whitespace-nowrap">{brl(l.valorEc)}</td>
                    <td className="px-3 py-2.5 text-right font-semibold text-ink whitespace-nowrap">{brl(l.valorLiquidoOs)}</td>
                    <td className={cx("px-3 py-2.5 text-right font-bold whitespace-nowrap", tomRent(l.percent))}>
                      {l.percent === null ? "—" : pct(l.percent)}
                    </td>
                    <td className="px-3 py-2.5 text-xs text-ink-2 max-w-[18rem]">
                      {l.justificativa ? (
                        justificativaAberta === l.id ? (
                          <button type="button" onClick={() => setJustificativaAberta(null)} className="text-left">
                            {l.justificativa}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setJustificativaAberta(l.id)}
                            className="font-bold text-brand-forte hover:underline"
                            title="Ver a justificativa do BV deste item"
                          >
                            ver justificativa
                          </button>
                        )
                      ) : (
                        <span className="text-ink-3">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </FragmentoGrupo>
            ))}

            {/* CUSTOS INTERNOS — lançados aqui, guardados na EC. */}
            {podeEditar && onCustosInternos && (
              <>
                <tr className="bg-muted/60">
                  <td colSpan={5} className="px-3 py-1.5">
                    <span className="text-xs font-semibold text-muted-foreground">
                      Lançar custo interno
                    </span>
                    <span className="ml-2 text-2xs text-ink-3">
                      o que a Pólobh gasta e não está na EC — entra no cálculo, não no documento
                    </span>
                  </td>
                </tr>
                {custos.map((c) => (
                  <tr key={c.id}>
                    <td className="px-3 py-1.5 pl-6" colSpan={2}>
                      <Input
                        className="h-9! text-xs!"
                        value={c.descricao}
                        onChange={(e) => mudarCusto(c.id, { descricao: e.target.value })}
                        placeholder="Ex.: diária da equipe de produção"
                        aria-label="Descrição do custo interno"
                      />
                    </td>
                    <td className="px-3 py-1.5">
                      <CurrencyInput
                        className="h-9! text-xs!"
                        value={c.valor}
                        onValue={(valor) => mudarCusto(c.id, { valor })}
                        aria-label="Valor do custo interno"
                      />
                    </td>
                    <td className="px-3 py-1.5" colSpan={2}>
                      <button
                        type="button"
                        onClick={() => onCustosInternos(custos.filter((x) => x.id !== c.id))}
                        className="text-xs font-bold text-ink-3 hover:text-danger"
                      >
                        Excluir
                      </button>
                    </td>
                  </tr>
                ))}
                <tr>
                  <td colSpan={5} className="px-3 py-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      icon={<IcPlus width={15} height={15} />}
                      onClick={() => onCustosInternos([...custos, { id: novoId(), descricao: "", valor: 0 }])}
                    >
                      Custo interno
                    </Button>
                  </td>
                </tr>
              </>
            )}

            {r.linhas.length > 0 && (
              <tr className="bg-muted/40">
                {/* O total é sempre o do projeto inteiro: filtrar a tela não muda a margem da EC. */}
                <td className="px-3 py-2.5 font-bold text-ink">
                  Total do projeto
                  {filtrando && <span className="block text-2xs font-normal text-ink-3">todos os itens, sem os filtros</span>}
                </td>
                <td className="px-3 py-2.5 text-right font-bold text-ink">{brl(r.totalEc)}</td>
                <td className="px-3 py-2.5 text-right font-bold text-ink">{brl(r.totalLiquidoOs)}</td>
                <td className={cx("px-3 py-2.5 text-right font-bold", tomRent(r.percentSobreEc))}>
                  {r.percentSobreEc === null ? "—" : pct(r.percentSobreEc)}
                </td>
                <td />
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="px-3 py-2 text-2xs text-ink-3">
        Valor na EC = o que o documento cobrou · Valor Líquido OS = o que saiu, pelas OSs e pelos custos internos ·
        Rentabilidade = (EC − líquido) ÷ EC, e o total é calculado sobre o valor total da EC.
        Honorários e encargos entram como linha porque compõem esse total.
      </p>
    </div>
  );
}

/** Cabeçalho do grupo + suas linhas (o grupo é só organização visual). */
function FragmentoGrupo({ nome, children }: { nome: string; children: React.ReactNode }) {
  return (
    <>
      <tr className="bg-muted/60">
        {/* Nome de grupo da EC: caixa alta mantida (é o rótulo do documento). */}
        <td colSpan={5} className="px-3 py-1.5 text-xs font-bold uppercase tracking-wide text-muted-foreground">
          {nome}
        </td>
      </tr>
      {children}
    </>
  );
}
