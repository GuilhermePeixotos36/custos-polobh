/**
 * As OSs vinculadas a uma EC (tela da EC, "Ordens de Serviço vinculadas") no padrão de listas:
 * ordenar + funil em cada coluna, guardados por usuário (01/12/2026).
 *
 * Saiu da `EcDetail` como as listas do projeto saíram da `ProjetoDetail`: o estado (funis, ordem)
 * é só da lista. Sem busca: uma EC gera poucas OSs, e o funil de OS e de Fornecedor já acha a
 * linha. A barra fica pela contagem e pelo "Limpar filtros (N)".
 *
 * A ordem usa o nome de lista "ec.oss" e as chaves de coluna que a main já guardava (id, numero,
 * fornecedor, itens, valor, status): a ordenação que a pessoa tinha escolhida é convertida.
 *
 * Itens filtra por "1 item" / "N consolidados" — o que o selo da célula escreve —, mas ordena
 * pela quantidade. Valor OS só existe para quem vê o financeiro; sem ele a coluna nem é declarada,
 * e o funil não pode vazar o valor.
 */
import { Search } from "lucide-react";

import { Badge, Button, Table, Td, Tr, tomStatusOs } from "@/components/ui";
import { TdId } from "@/components/ColunaPendencias";
import { BarraFiltros } from "@/components/padrao/BarraFiltros";
import { EstadoVazio } from "@/components/padrao/EstadoVazio";
import { CabecalhoDeColuna, type ColunaDeLista } from "@/components/padrao/CabecalhoDeColuna";
import { ordenarPorColuna, type ValorOrdenavel } from "@/components/padrao/ordenacaoTabela";
import { filtrarPorColunas, type ExtratoresDeFiltro } from "@/components/padrao/filtrosColuna";
import { COLUNA_ID, GRUDE_LISTA, valorId } from "@/components/listas/celulas";
import { useFiltrosDeColunaGuardados, useOrdenacaoGuardada } from "@/hooks/useListaGuardada";
import { valorDaContratacao } from "@/domain/contratacaoOs";
import { brl } from "@/lib/format";
import type { Os } from "@/data/types";

const textoItens = (o: Os) => (o.ecLinhaIds.length > 1 ? `${o.ecLinhaIds.length} consolidados` : "1 item");
const valorDa = (o: Os) => valorDaContratacao(o.itens ?? []);

/** Desempate estável: número da OS, depois o id. */
const desempate = (a: Os, b: Os) => a.numero.localeCompare(b.numero, "pt-BR", { numeric: true }) || a.id.localeCompare(b.id);

export function ListaOssDaEc({ oss, verFinanceiro, onAbrir }: {
  oss: readonly Os[];
  /** Mostra a coluna Valor OS (permissão `financeiro`). */
  verFinanceiro: boolean;
  onAbrir: (os: Os) => void;
}) {
  const colunas: (ColunaDeLista | false)[] = [
    COLUNA_ID,
    { rotulo: "OS", chave: "numero", tipo: "natural" },
    { rotulo: "Fornecedor", chave: "fornecedor", tipo: "texto" },
    { rotulo: "Itens", chave: "itens", tipo: "numero", classe: "text-center" },
    verFinanceiro && { rotulo: "Valor OS", chave: "valor", tipo: "numero", classe: "text-right", formatarFiltro: (v) => brl(Number(v)) },
    { rotulo: "Status", chave: "status", tipo: "texto", classe: "text-center" },
  ];
  const valoresOrdem: Record<string, (o: Os) => ValorOrdenavel> = {
    id: (o) => valorId(o.codigo),
    numero: (o) => o.numero,
    fornecedor: (o) => o.fornecedor.razaoSocial,
    itens: (o) => o.ecLinhaIds.length,
    valor: (o) => valorDa(o),
    status: (o) => o.status,
  };
  const valoresFiltro: ExtratoresDeFiltro<Os> = {
    id: (o) => valorId(o.codigo),
    numero: (o) => o.numero,
    fornecedor: (o) => o.fornecedor.razaoSocial,
    itens: textoItens,
    // Sem valor ("a definir") cai no "(vazio)" do funil.
    ...(verFinanceiro ? { valor: (o: Os) => valorDa(o) || null } : {}),
    status: (o) => o.status,
  };
  const filtrosColuna = useFiltrosDeColunaGuardados("ec.oss", Object.keys(valoresFiltro));
  // Mantida a ordem de antes: pelo número da OS, crescente — a ordem em que foram emitidas.
  const { ordem, ordenarPor } = useOrdenacaoGuardada("ec.oss", { chave: "numero", sentido: "asc" });

  const lista = ordenarPorColuna(filtrarPorColunas(oss, filtrosColuna.filtros, valoresFiltro), colunas, ordem, valoresOrdem, desempate);

  return (
    <>
      <BarraFiltros
        contagem={`${lista.length} OS(s)`}
        filtrosDeColuna={filtrosColuna.ativos}
        onLimpar={filtrosColuna.limpar}
        className="border-b border-border-soft"
      />
      {lista.length === 0 ? (
        <EstadoVazio
          semCartao
          icone={Search}
          titulo="Nenhuma OS encontrada."
          descricao="Nenhuma OS com esses filtros."
          acao={<Button variant="secondary" onClick={filtrosColuna.limpar}>Limpar filtros</Button>}
        />
      ) : (
        <Table>
          <CabecalhoDeColuna
            colunas={colunas}
            ordem={ordem}
            onOrdenar={ordenarPor}
            itens={oss}
            valoresFiltro={valoresFiltro}
            filtros={filtrosColuna.filtros}
            onFiltros={filtrosColuna.setFiltros}
            className={GRUDE_LISTA}
          />
          <tbody>
            {lista.map((o) => (
              <Tr key={o.id} onClick={() => onAbrir(o)}>
                <TdId codigo={o.codigo} />
                <Td className="font-bold">{o.numero}</Td>
                <Td>{o.fornecedor.razaoSocial}</Td>
                <Td align="center">
                  <Badge tom={o.ecLinhaIds.length > 1 ? "info" : "neutral"}>{textoItens(o)}</Badge>
                </Td>
                {verFinanceiro && <Td align="right" className="font-bold">{valorDa(o) ? brl(valorDa(o)) : "a definir"}</Td>}
                <Td align="center"><Badge tom={tomStatusOs[o.status]}>{o.status}</Badge></Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      )}
    </>
  );
}
