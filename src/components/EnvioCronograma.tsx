/**
 * Envio dos cronogramas aos fornecedores.
 *
 * Cada fornecedor recebe o cronograma da OS DELE pelo WhatsApp, com o texto
 * padrão da Pólobh já escrito — o envio é de quem aperta "enviar" no
 * aplicativo. Não há e-mail a fornecedor (23/11/2026): o sistema não manda a
 * OS, nem o cronograma, por e-mail.
 *
 * É uma SEÇÃO do painel da aba Cronograma (24/11/2026), logo abaixo da linha do
 * tempo — não mais um segundo cartão empilhado embaixo do primeiro.
 *
 * No padrão de listas (24/11/2026, "tem que ter em todas as listas"): ordenar + funil em cada
 * coluna, busca e "Limpar filtros (N)" na barra. O funil de Cronograma oferece "Com etapas" /
 * "Sem etapas" — a pergunta é "de quem ainda falta preencher?" —, e a coluna ordena pela
 * quantidade de etapas.
 */
import { useDeferredValue, useMemo, useState } from "react";
import { Search } from "lucide-react";
import {
  Button, Table, Tr, Td, EmptyState, Badge,
} from "@/components/ui";
import { SecaoPainel } from "@/components/padrao/SecaoPainel";
import { BarraFiltros } from "@/components/padrao/BarraFiltros";
import { EstadoVazio } from "@/components/padrao/EstadoVazio";
import { CabecalhoDeColuna, type ColunaDeLista } from "@/components/padrao/CabecalhoDeColuna";
import { useFiltrosDeColunaGuardados, useOrdenacaoGuardada } from "@/hooks/useListaGuardada";
import { ordenarPorColuna, type ValorOrdenavel } from "@/components/padrao/ordenacaoTabela";
import { filtrarPorColunas, type ExtratoresDeFiltro } from "@/components/padrao/filtrosColuna";
import { textoWhatsAppCronograma } from "@/lib/email/templates";
import { idAncoraPendencia } from "@/lib/destaque";
import { ancoraCronogramaOs } from "@/domain/pendencias";
import { useNavigate } from "react-router-dom";
import { filaDeCronograma, type NaFilaCronograma } from "@/domain/envioCronograma";
import type { Ec, Os } from "@/data/types";

const COLUNAS: ColunaDeLista[] = [
  { rotulo: "Fornecedor", chave: "fornecedor", tipo: "texto" },
  { rotulo: "OS", chave: "os", tipo: "natural" },
  { rotulo: "Cronograma", chave: "cronograma", tipo: "numero" },
  { rotulo: "Ações", classe: "text-right", conteudo: <span className="sr-only">Ações</span> },
];
const VALORES_ORDEM: Record<string, (f: NaFilaCronograma) => ValorOrdenavel> = {
  fornecedor: (f) => f.fornecedor,
  os: (f) => f.os.numero,
  cronograma: (f) => f.etapas,
};
const VALORES_FILTRO: ExtratoresDeFiltro<NaFilaCronograma> = {
  ...VALORES_ORDEM,
  cronograma: (f) => (f.etapas ? "Com etapas" : "Sem etapas"),
};
/** Desempate estável: fornecedor (a ordem da fila), depois a OS. */
const desempate = (a: NaFilaCronograma, b: NaFilaCronograma) =>
  a.fornecedor.localeCompare(b.fornecedor, "pt-BR") || a.os.id.localeCompare(b.os.id);

export function EnvioCronograma({ oss, ecs }: { oss: Os[]; ecs: Ec[] }) {
  const navigate = useNavigate();
  const fila = useMemo(() => filaDeCronograma(oss, ecs), [oss, ecs]);
  const [busca, setBusca] = useState("");
  const buscaAdiada = useDeferredValue(busca);
  const filtrosColuna = useFiltrosDeColunaGuardados("envio-cronogramas", Object.keys(VALORES_FILTRO));
  // A ordem que a fila já tinha: fornecedor A→Z. Ordem e funis ficam guardados para o usuário.
  const { ordem, ordenarPor } = useOrdenacaoGuardada("envio-cronogramas", { chave: "fornecedor", sentido: "asc" });
  const base = useMemo(() => {
    const q = buscaAdiada.trim().toLocaleLowerCase("pt-BR");
    return q ? fila.filter((f) => `${f.fornecedor} ${f.os.numero}`.toLocaleLowerCase("pt-BR").includes(q)) : fila;
  }, [fila, buscaAdiada]);
  const lista = ordenarPorColuna(filtrarPorColunas(base, filtrosColuna.filtros, VALORES_FILTRO), COLUNAS, ordem, VALORES_ORDEM, desempate);
  function limparTudo() {
    setBusca("");
    filtrosColuna.limpar();
  }

  /**
   * WhatsApp (29/09/2026): abre a conversa com o texto padrão já escrito — o
   * envio é de quem aperta "enviar" no aplicativo. Não há disparo automático:
   * isso exigiria a API oficial do WhatsApp Business, contratada à parte.
   */
  function abrirWhatsApp(f: NaFilaCronograma) {
    if (!f.ec || !f.whatsapp) return;
    const url = `https://wa.me/${f.whatsapp}?text=${encodeURIComponent(textoWhatsAppCronograma(f.os, f.ec))}`;
    window.open(url, "_blank", "noopener,noreferrer");
  }

  if (!fila.length) {
    return (
      <SecaoPainel titulo="Envio dos cronogramas">
        <EmptyState
          title="Nenhuma OS neste projeto"
          hint="O cronograma enviado é o da OS de cada fornecedor. Emita as OSs na aba EC."
        />
      </SecaoPainel>
    );
  }

  return (
    <SecaoPainel
      sangrado
      titulo="Envio dos cronogramas"
      descricao="Cada fornecedor recebe pelo WhatsApp o cronograma da OS dele — texto padrão da Pólobh com as etapas, datas e horários"
    >

      <BarraFiltros
        busca={busca}
        onBusca={setBusca}
        placeholderBusca="Fornecedor ou OS"
        rotuloBusca="Buscar fornecedor ou OS"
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
              <Tr key={f.os.id} id={idAncoraPendencia(ancoraCronogramaOs(f.os.id))}>
                <Td className="font-bold text-foreground">{f.fornecedor}</Td>
                <Td className="text-xs text-muted-foreground">{f.os.numero}</Td>
                <Td>
                  {f.etapas ? (
                    <Badge tom="success">{f.etapas} etapa(s)</Badge>
                  ) : (
                    <Badge tom="neutral">sem etapas</Badge>
                  )}
                </Td>
                <Td align="right">
                  <div className="flex justify-end gap-1.5 whitespace-nowrap">
                    <Button variant="text" size="sm" onClick={() => navigate(`/ordens/${f.os.id}`)} title="Abrir a OS para preencher as etapas">
                      Abrir OS
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={!f.ec || !f.whatsapp}
                      title={f.whatsapp ? "Abre o WhatsApp com o texto padrão pronto" : "Fornecedor sem telefone cadastrado"}
                      onClick={() => abrirWhatsApp(f)}
                    >
                      WhatsApp
                    </Button>
                  </div>
                </Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      )}
    </SecaoPainel>
  );
}
