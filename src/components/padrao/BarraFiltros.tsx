import { useId, useState, type ReactNode } from "react";
import { FilterX, Search, SlidersHorizontal } from "lucide-react";
import { filterSearchClass } from "@/components/padrao/FilterPills";
import { cn } from "@/lib/utils";

/**
 * A barra de filtros padrão das listas (o desenho da tela de Férias, nov/2026, pedido do
 * usuário: "padronize todos os filtros").
 *
 * Duas formas, conforme a lista tem ou não o funil por coluna (`CabecalhoDeColuna`):
 *
 * 1. **Lista com funil** (o caso de toda tabela de lista, decisão do dono do app em 24/11/2026:
 *    "os que já tiverem filtro no funil não precisam ter o botão Filtros"). A tela passa
 *    `filtrosDeColuna` (a quantidade de colunas filtradas, mesmo zero) e `onLimpar` (que desliga
 *    os funis). NÃO há botão "Filtros" nem painel: o filtro mora no cabeçalho de cada coluna, e
 *    dois lugares para filtrar a mesma coisa só fariam a pessoa perguntar qual vale. Fica:
 *    `acoes` (pílulas, período — sempre à vista), a contagem, um "Limpar filtros (N)" discreto
 *    quando há ao menos um funil ligado, e a busca à direita. O "Limpar filtros" é a única
 *    pista na barra de que a lista está filtrada — por isso traz a quantidade. Ele aparece DEPOIS
 *    da contagem, onde surgir não empurra as pílulas debaixo do cursor.
 *    Filtro de painel antigo vira o funil da coluna correspondente; o que não tem coluna fica em
 *    `acoes`, à vista — nunca escondido. O tipo não deixa passar `children` nesta forma.
 *
 * 2. **Lista sem funil** (lista de cartões, ou tela que ainda não tem coluna). À esquerda o botão
 *    "Filtros" com o contador de filtros ligados — filtro escondido sem contador é filtro
 *    esquecido — e a contagem; à direita a busca, sempre à vista. Os controles (selects com
 *    `filterControlClass`, caixas combinadas, checkboxes) moram no painel que o botão abre, com
 *    "Limpar filtros" quando há algum ligado. Tela só com busca não passa `children`, e o botão
 *    não aparece.
 *
 * Nas duas a busca não conta como filtro: ela já está à vista. O "Limpar filtros" do ESTADO VAZIO
 * (na tela, não aqui) limpa tudo — funis, busca e pílulas.
 */
type PropsComuns = {
  busca?: string;
  onBusca?: (valor: string) => void;
  placeholderBusca?: string;
  /** Nome acessível da busca quando difere do placeholder (ex.: "Buscar usuário"). */
  rotuloBusca?: string;
  /** Na lista com funil: desliga os funis. Na sem funil: limpa o painel. */
  onLimpar?: () => void;
  /** Texto curto depois dos controles, ex.: "12 colaborador(es)". */
  contagem?: ReactNode;
  /** Controles que ficam sempre à vista, à esquerda da contagem (ex.: competência, pílulas). */
  acoes?: ReactNode;
  larguraBusca?: string;
  className?: string;
};

type PropsComFunil = PropsComuns & {
  /** Quantas colunas da tabela estão filtradas pelo funil do cabeçalho. */
  filtrosDeColuna: number;
  children?: never;
  ativos?: never;
  abertoInicial?: never;
};

type PropsComPainel = PropsComuns & {
  filtrosDeColuna?: undefined;
  /** Quantos filtros do painel estão diferentes do padrão. */
  ativos?: number;
  /** Os controles do painel. */
  children?: ReactNode;
  abertoInicial?: boolean;
};

export function BarraFiltros(props: PropsComFunil | PropsComPainel) {
  const {
    busca, onBusca, placeholderBusca = "Buscar", rotuloBusca, onLimpar, contagem, acoes,
    larguraBusca = "w-72", className, filtrosDeColuna, children, ativos = 0, abertoInicial = false,
  } = props;
  const [aberto, setAberto] = useState(abertoInicial);
  const idPainel = useId();
  const comFunil = filtrosDeColuna !== undefined;
  const temPainel = !comFunil && !!children;

  return (
    <div className={className}>
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex flex-wrap items-center gap-3">
          {temPainel && (
            <button
              type="button"
              onClick={() => setAberto((v) => !v)}
              aria-expanded={aberto}
              aria-controls={idPainel}
              className="inline-flex h-9 items-center gap-2 rounded-full border border-input bg-card px-3.5 text-sm font-medium text-foreground hover:border-brand/50"
            >
              <SlidersHorizontal className="h-4 w-4" /> Filtros
              {ativos > 0 && (
                <span aria-label={`${ativos} filtro(s) ativo(s)`} className="rounded-full bg-brand px-1.5 text-2xs font-semibold text-primary-foreground tabular-nums">
                  {ativos}
                </span>
              )}
            </button>
          )}
          {acoes}
          {contagem !== undefined && <span className="text-xs tabular-nums text-muted-foreground">{contagem}</span>}
          {comFunil && filtrosDeColuna > 0 && onLimpar && (
            <button
              type="button"
              onClick={onLimpar}
              title="Desliga o filtro de todas as colunas"
              className="inline-flex items-center gap-1 rounded-sm text-xs font-semibold text-brand-forte hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
            >
              <FilterX aria-hidden className="h-3.5 w-3.5" />
              Limpar filtros ({filtrosDeColuna})
            </button>
          )}
        </div>
        {onBusca && (
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={busca ?? ""}
              onChange={(e) => onBusca(e.target.value)}
              placeholder={placeholderBusca}
              aria-label={rotuloBusca ?? placeholderBusca}
              className={cn(filterSearchClass, larguraBusca, "max-w-full")}
            />
          </div>
        )}
      </div>

      {temPainel && aberto && (
        <div id={idPainel} className="flex flex-wrap items-center gap-3 border-t border-border bg-muted/25 px-4 py-3">
          {children}
          {ativos > 0 && onLimpar && (
            <button type="button" onClick={onLimpar} className="text-xs font-semibold text-brand-forte hover:underline">
              Limpar filtros
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** Checkbox de filtro no mesmo desenho do painel de Férias. */
export function FiltroCheckbox({ checked, onChange, children }: {
  checked: boolean;
  onChange: (valor: boolean) => void;
  children: ReactNode;
}) {
  return (
    <label className="inline-flex items-center gap-2 text-sm text-navy">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4 rounded border-input accent-brand"
      />
      {children}
    </label>
  );
}
