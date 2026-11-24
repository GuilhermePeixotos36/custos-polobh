/**
 * A folha de Dados Úteis do projeto (sub-aba "Dados Úteis") no padrão de listas: ordenar + funil
 * em cada coluna (24/11/2026, "tem que ter em todas as listas").
 *
 * Saiu da `ProjetoDetail` pelo mesmo motivo das listas de EC e OS: a busca, os funis e a ordem são
 * estado só desta lista. O que ela mostra continua vindo de `dadosUteisDosFornecedores`.
 *
 * "Itens da EC" é uma LISTA por fornecedor: o funil oferece cada item por si, e marcar "Som"
 * mostra todo fornecedor que entrega som (ver `ExtratoresDeFiltro`). A ordem da coluna continua a
 * dos itens escritos em sequência, como era.
 */
import { useDeferredValue, useMemo, useState } from "react";
import { Search } from "lucide-react";

import { Button, Table, Td, Tr } from "@/components/ui";
import { BarraFiltros } from "@/components/padrao/BarraFiltros";
import { EstadoVazio } from "@/components/padrao/EstadoVazio";
import { CabecalhoDeColuna, useFiltrosDeColuna, type ColunaDeLista } from "@/components/padrao/CabecalhoDeColuna";
import { useOrdenacao } from "@/components/padrao/CabecalhoOrdenavel";
import { ordenarPorColuna, type ValorOrdenavel } from "@/components/padrao/ordenacaoTabela";
import { filtrarPorColunas, type ExtratoresDeFiltro } from "@/components/padrao/filtrosColuna";
import { ancoraFornecedorUtil, type LinhaDadosUteis } from "@/domain/dadosUteis";
import { idAncoraPendencia } from "@/lib/destaque";

const COLUNAS: ColunaDeLista[] = [
  { rotulo: "Nome Fantasia", chave: "fornecedor", tipo: "texto" },
  { rotulo: "Itens da EC", chave: "itens", tipo: "natural" },
  { rotulo: "Nome", chave: "contato", tipo: "texto" },
  { rotulo: "Telefone", chave: "telefone", tipo: "natural" },
  { rotulo: "E-mail", chave: "email", tipo: "texto" },
];

const VALORES_ORDEM: Record<string, (f: LinhaDadosUteis) => ValorOrdenavel> = {
  fornecedor: (f) => f.fornecedor,
  itens: (f) => f.itens.join(", "),
  contato: (f) => f.contato,
  telefone: (f) => f.telefone,
  email: (f) => f.email,
};
const VALORES_FILTRO: ExtratoresDeFiltro<LinhaDadosUteis> = {
  ...VALORES_ORDEM,
  itens: (f) => f.itens,
};

/** Desempate estável: nome, depois a chave (CNPJ). */
const desempate = (a: LinhaDadosUteis, b: LinhaDadosUteis) =>
  a.fornecedor.localeCompare(b.fornecedor, "pt-BR", { sensitivity: "base" }) || a.chave.localeCompare(b.chave);

export function ListaDadosUteis({ projetoId, fornecedores }: {
  projetoId: string;
  fornecedores: readonly LinhaDadosUteis[];
}) {
  const [busca, setBusca] = useState("");
  const buscaAdiada = useDeferredValue(busca);
  const filtrosColuna = useFiltrosDeColuna();
  // Cadastro: nome fantasia A→Z, a ordem que a folha já tinha.
  const { ordem, ordenarPor } = useOrdenacao({ chave: "fornecedor", sentido: "asc" });

  const base = useMemo(() => {
    const q = buscaAdiada.trim().toLocaleLowerCase("pt-BR");
    if (!q) return [...fornecedores];
    return fornecedores.filter((f) =>
      `${f.fornecedor} ${f.itens.join(" ")} ${f.contato} ${f.telefone} ${f.email}`.toLocaleLowerCase("pt-BR").includes(q));
  }, [fornecedores, buscaAdiada]);

  const lista = ordenarPorColuna(filtrarPorColunas(base, filtrosColuna.filtros, VALORES_FILTRO), COLUNAS, ordem, VALORES_ORDEM, desempate);

  function limparTudo() {
    setBusca("");
    filtrosColuna.limpar();
  }

  return (
    <>
      <BarraFiltros
        busca={busca}
        onBusca={setBusca}
        placeholderBusca="Fornecedor, item ou contato"
        rotuloBusca="Buscar fornecedor, item ou contato"
        contagem={`${lista.length} fornecedor(es)`}
        filtrosDeColuna={filtrosColuna.ativos}
        onLimpar={filtrosColuna.limpar}
        className="border-b border-border-soft movel:[&_input]:h-10"
      />
      {lista.length === 0 ? (
        <EstadoVazio
          semCartao
          icone={Search}
          titulo="Nenhum fornecedor encontrado."
          descricao="Nenhum fornecedor com esses filtros ou essa busca."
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
          />
          <tbody>
            {lista.map((f) => (
              <Tr key={f.chave} id={idAncoraPendencia(ancoraFornecedorUtil(projetoId, f.chave))}>
                <Td className="font-bold text-ink">{f.fornecedor}</Td>
                {/* Um item por linha: a lista corrida vira um bloco de texto
                    que ninguém bate com o olho. */}
                <Td className="text-xs">
                  {f.itens.length ? f.itens.map((it) => <div key={it}>{it}</div>) : "—"}
                </Td>
                <Td className="text-xs">{f.contato || "—"}</Td>
                <Td className="text-xs whitespace-nowrap">{f.telefone || "—"}</Td>
                <Td className="text-xs">{f.email || "—"}</Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      )}
    </>
  );
}
