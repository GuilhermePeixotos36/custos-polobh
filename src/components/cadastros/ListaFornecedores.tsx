/**
 * A LISTA DE FORNECEDORES da tela Cadastros (27/11/2026).
 *
 * Mostra o básico — ID, fornecedor, documento, perfil e contato — e uma coluna
 * de ações: o olho abre a ficha para leitura, o lápis o formulário
 * (`FormularioFornecedor`, o mesmo do "+" da EC).
 *
 * Cabeçalho do design system 2.0 (01/12/2026): ordenar + funil por coluna, guardados por
 * usuário (`cadastros.fornecedores`, a mesma lista da ordenação que a main já lembrava).
 */
import { useEffect, useMemo, useState } from "react";
import { Building2, Search } from "lucide-react";
import { Button, Table, Tr, Td, Badge, AvisoErro } from "@/components/ui";
import { IcEye, IcPencil, IcTrash, IcPower, IcPowerOff } from "@/components/icons";
import { BarraFiltros } from "@/components/padrao/BarraFiltros";
import { EsqueletoTabela } from "@/components/padrao/EsqueletoTabela";
import { EstadoVazio } from "@/components/padrao/EstadoVazio";
import { CabecalhoDeColuna, type ColunaDeLista } from "@/components/padrao/CabecalhoDeColuna";
import { ordenarPorColuna, type ValorOrdenavel } from "@/components/padrao/ordenacaoTabela";
import { filtrarPorColunas, type ExtratoresDeFiltro } from "@/components/padrao/filtrosColuna";
import { COLUNA_ID, GRUDE_LISTA, valorId } from "@/components/listas/celulas";
import { useFiltrosDeColunaGuardados, useOrdenacaoGuardada } from "@/hooks/useListaGuardada";
import { TdId } from "@/components/ColunaPendencias";
import { repo } from "@/data";
import { useAsync } from "@/hooks/useAsync";
import { gerarApelidoFornecedor, textoDoContato } from "@/domain/fornecedor";
import { linhasDosContatos, rotuloIdFornecedor, tipoDoFornecedor } from "@/domain/fornecedorCadastro";
import { onlyDigits } from "@/lib/format";
import { useAuth } from "@/store/auth";
import type { Fornecedor } from "@/data/types";
import { FormularioFornecedor, novoFornecedor } from "./FormularioFornecedor";
import { Bloco, Janela } from "./pecas";
import { ExcluirCadastro } from "./ExcluirCadastro";
import { confirmar } from "@/store/confirm";
import { toast } from "@/store/toast";
import { cx } from "@/lib/format";

/** O que está aberto na janela: a ficha (só leitura) ou o formulário. */
type Aberto = { modo: "ver" | "editar" | "excluir"; fornecedor: Fornecedor } | null;

const nomeDe = (f: Fornecedor) => f.nomeFantasia || f.razaoSocial;

/**
 * As colunas: UMA lista para desenhar, ordenar e filtrar. "Ações" não tem chave: não ordena
 * e não ganha funil.
 */
const COLUNAS: ColunaDeLista[] = [
  COLUNA_ID,
  { rotulo: "Fornecedor", chave: "fornecedor", tipo: "texto" },
  { rotulo: "CNPJ / CPF", chave: "documento", tipo: "texto", classe: "whitespace-nowrap" },
  { rotulo: "Perfil", chave: "perfil", tipo: "texto" },
  { rotulo: "Contato", chave: "contato", tipo: "texto" },
  { rotulo: "Ações", classe: "text-right" },
];

const VALORES_ORDEM: Record<string, (f: Fornecedor) => ValorOrdenavel> = {
  id: (f) => valorId(f.codigo),
  fornecedor: nomeDe,
  // Ordena pelos dígitos: a máscara não pode decidir a ordem.
  documento: (f) => onlyDigits(f.cnpj),
  perfil: (f) => f.perfilTributario,
  contato: (f) => f.email || f.telefone,
};
const VALORES_FILTRO: ExtratoresDeFiltro<Fornecedor> = {
  id: (f) => valorId(f.codigo),
  fornecedor: nomeDe,
  documento: (f) => f.cnpj,
  perfil: (f) => f.perfilTributario,
  contato: (f) => f.email || f.telefone,
};

/** Desempate estável: nome, depois id — colunas com o mesmo empate desenham a mesma ordem. */
const desempate = (a: Fornecedor, b: Fornecedor) =>
  (nomeDe(a) ?? "").localeCompare(nomeDe(b) ?? "", "pt-BR", { sensitivity: "base" }) || a.id.localeCompare(b.id);

export function ListaFornecedores({ pedidoNovo }: { /** Muda a cada clique em "Novo fornecedor" na barra da tela. */ pedidoNovo: number }) {
  const podeEditar = useAuth((s) => s.pode("fornecedores.editar"));
  const { data, loading, error, reload } = useAsync(() => repo.fornecedores.listar(), [], { oQue: "os fornecedores" });
  const [busca, setBusca] = useState("");
  const [aberto, setAberto] = useState<Aberto>(null);
  useEffect(() => {
    if (pedidoNovo) setAberto({ modo: "editar", fornecedor: novoFornecedor() });
  }, [pedidoNovo]);

  /**
   * INATIVAR / REATIVAR (27/11/2026). O inativo continua no cadastro e em tudo o
   * que já foi feito com ele; só deixa de ser sugerido no preenchimento.
   */
  async function definirAtivo(alvo: Fornecedor, ativo: boolean) {
    const nome = alvo.nomeFantasia || alvo.razaoSocial || "o fornecedor";
    if (!ativo && !(await confirmar({
      titulo: `Inativar ${nome}?`,
      mensagem: "O registro continua no cadastro e nos documentos já feitos, mas deixa de ser sugerido no preenchimento. Dá para reativar depois.",
      confirmarTexto: "Inativar",
    }))) return;
    try {
      await repo.fornecedores.definirAtivo(alvo.id, ativo);
      toast(ativo ? `${nome} foi reativado.` : `${nome} foi inativado.`, "success");
      setAberto(null);
      reload();
    } catch (e) {
      toast(`Não foi possível ${ativo ? "reativar" : "inativar"}: ${(e as Error).message}`, "danger");
    }
  }

  /** A lista depois da busca — é dela que o painel de cada funil tira os valores. */
  const base = useMemo(() => {
    const q = busca.trim().toLowerCase();
    if (!q) return data ?? [];
    // A busca cobre o que a tela mostra — inclusive o ID e os contatos.
    return (data ?? []).filter((f) =>
      [rotuloIdFornecedor(f.codigo), f.apelido, f.nomeFantasia, f.razaoSocial, f.cnpj, onlyDigits(f.cnpj), f.perfilTributario,
       f.email, f.telefone, ...(f.contatos ?? []).map(textoDoContato)]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [data, busca]);

  // Funil e ordem guardados por usuário; a ordem padrão segue Fornecedor A→Z, como era.
  const filtrosColuna = useFiltrosDeColunaGuardados("cadastros.fornecedores", Object.keys(VALORES_FILTRO));
  const { ordem, ordenarPor } = useOrdenacaoGuardada("cadastros.fornecedores", { chave: "fornecedor", sentido: "asc" });
  const lista = ordenarPorColuna(filtrarPorColunas(base, filtrosColuna.filtros, VALORES_FILTRO), COLUNAS, ordem, VALORES_ORDEM, desempate);

  /** O "Limpar filtros" do estado vazio limpa TUDO: busca e funis. */
  function limparTudo() {
    setBusca("");
    filtrosColuna.limpar();
  }

  return (
    <>
      <div className="border-b border-border-soft">
        <BarraFiltros
          busca={busca}
          onBusca={setBusca}
          placeholderBusca="Buscar por ID, nome, CNPJ/CPF ou contato"
          rotuloBusca="Buscar fornecedor"
          larguraBusca="w-96"
          contagem={loading || error ? undefined : `${lista.length} fornecedor(es)`}
          filtrosDeColuna={filtrosColuna.ativos}
          onLimpar={filtrosColuna.limpar}
        />
      </div>

      {error ? (
        <AvisoErro erro={error} oQue="os fornecedores" onTentarDeNovo={reload} />
      ) : loading ? (
        <EsqueletoTabela colunas={COLUNAS.map((c) => c.rotulo)} rotulo="Carregando os fornecedores…" />
      ) : lista.length === 0 ? (
        (data?.length ?? 0) === 0 ? (
          <EstadoVazio
            semCartao
            icone={Building2}
            titulo="Nenhum fornecedor cadastrado"
            descricao={podeEditar ? "Use “Novo fornecedor” para cadastrar o primeiro." : undefined}
          />
        ) : (
          // Vazio por busca ou funil: o "Limpar filtros" limpa os dois.
          <EstadoVazio
            semCartao
            icone={Search}
            titulo="Nenhum fornecedor encontrado."
            descricao="Nenhum fornecedor com essa busca ou esses filtros."
            acao={<Button variant="secondary" onClick={limparTudo}>Limpar filtros</Button>}
          />
        )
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
            className={GRUDE_LISTA}
          />
          <tbody>
            {lista.map((f) => (
              <Tr key={f.id} className={cx(f.ativo === false && "opacity-60")}>
                <TdId codigo={f.codigo} />
                <Td>
                  <div className="font-bold text-ink">
                    {f.nomeFantasia || f.razaoSocial || "(sem nome)"}
                    {f.ativo === false && <span className="ml-2 align-middle"><Badge tom="arquivado">Inativo</Badge></span>}
                  </div>
                  {f.nomeFantasia && f.razaoSocial && f.nomeFantasia !== f.razaoSocial && (
                    <div className="text-xs text-ink-2">{f.razaoSocial}</div>
                  )}
                </Td>
                <Td className="text-xs tabular-nums whitespace-nowrap">
                  {f.cnpj || "—"}
                  <span className="ml-2 align-middle"><Badge tom="neutral">{tipoDoFornecedor(f)}</Badge></span>
                </Td>
                <Td className="text-xs text-ink-2">{f.perfilTributario || "—"}</Td>
                <Td className="text-xs">
                  <div>{f.email || f.telefone || "—"}</div>
                  {(f.contatos?.length ?? 0) > 0 && (
                    <div className="text-2xs text-ink-3">
                      {f.contatos![0].nome || "contato sem nome"}
                      {f.contatos!.length > 1 && ` +${f.contatos!.length - 1}`}
                    </div>
                  )}
                </Td>
                <Td align="right">
                  <div className="flex items-center justify-end gap-1">
                    <button type="button" title="Visualizar" aria-label={`Visualizar ${f.razaoSocial}`}
                      className="rounded-btn p-1.5 text-ink-3 hover:bg-muted hover:text-ink" onClick={() => setAberto({ modo: "ver", fornecedor: f })}>
                      <IcEye width={16} height={16} />
                    </button>
                    {podeEditar && (
                      <>
                        <button type="button" title="Editar" aria-label={`Editar ${f.razaoSocial}`}
                          className="rounded-btn p-1.5 text-ink-3 hover:bg-muted hover:text-ink" onClick={() => setAberto({ modo: "editar", fornecedor: f })}>
                          <IcPencil width={16} height={16} />
                        </button>
                        {f.ativo === false ? (
                          <button type="button" title="Reativar" aria-label={`Reativar ${f.razaoSocial}`}
                            className="rounded-btn p-1.5 text-ink-3 hover:bg-success-soft hover:text-success" onClick={() => void definirAtivo(f, true)}>
                            <IcPower width={16} height={16} />
                          </button>
                        ) : (
                          <button type="button" title="Inativar" aria-label={`Inativar ${f.razaoSocial}`}
                            className="rounded-btn p-1.5 text-ink-3 hover:bg-muted hover:text-ink" onClick={() => void definirAtivo(f, false)}>
                            <IcPowerOff width={16} height={16} />
                          </button>
                        )}
                        <button type="button" title="Excluir" aria-label={`Excluir ${f.razaoSocial}`}
                          className="rounded-btn p-1.5 text-ink-3 hover:bg-danger-soft hover:text-danger" onClick={() => setAberto({ modo: "excluir", fornecedor: f })}>
                          <IcTrash width={16} height={16} />
                        </button>
                      </>
                    )}
                  </div>
                </Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      )}

      {aberto?.modo === "ver" && (
        <FichaFornecedor
          fornecedor={aberto.fornecedor}
          onClose={() => setAberto(null)}
          onEditar={podeEditar ? () => setAberto({ modo: "editar", fornecedor: aberto.fornecedor }) : undefined}
        />
      )}
      {aberto?.modo === "excluir" && (
        <ExcluirCadastro
          oQue="fornecedor"
          nome={aberto.fornecedor.nomeFantasia || aberto.fornecedor.razaoSocial || "Fornecedor"}
          carregarUso={() => repo.fornecedores.uso(aberto.fornecedor.id)}
          // Quem pode ficar no lugar: só um DUPLICADO — outro registro com o mesmo CPF/CNPJ.
          destinos={(data ?? [])
            .filter((o) => o.id !== aberto.fornecedor.id && !!onlyDigits(o.cnpj) && onlyDigits(o.cnpj) === onlyDigits(aberto.fornecedor.cnpj))
            .map((o) => ({ id: o.id, rotulo: `${rotuloIdFornecedor(o.codigo)} · ${o.nomeFantasia || o.razaoSocial} · ${o.cnpj || "sem documento"}` }))}
          excluir={(destinoId) => repo.fornecedores.excluir(aberto.fornecedor.id, destinoId)}
          onClose={() => setAberto(null)}
          onExcluido={() => { setAberto(null); reload(); }}
          onInativar={aberto.fornecedor.ativo === false ? undefined : () => void definirAtivo(aberto.fornecedor, false)}
        />
      )}
      {aberto?.modo === "editar" && (
        <FormularioFornecedor
          // A chave reinicia o formulário ao trocar de fornecedor (ou de "novo" para um existente).
          key={aberto.fornecedor.id || "novo"}
          inicial={aberto.fornecedor}
          todos={data ?? []}
          onClose={() => setAberto(null)}
          onSalvo={() => { setAberto(null); reload(); }}
        />
      )}
    </>
  );
}

/* ---------------------------------- ficha --------------------------------- */

function FichaFornecedor({ fornecedor: f, onClose, onEditar }: { fornecedor: Fornecedor; onClose: () => void; onEditar?: () => void }) {
  const tipo = tipoDoFornecedor(f);
  const linhas = linhasDosContatos(f.contatos);
  const Dado = ({ rotulo, valor, largo }: { rotulo: string; valor?: string; largo?: boolean }) => (
    <div className={largo ? "sm:col-span-2" : undefined}>
      <dt className="text-xs font-bold text-ink-3">{rotulo}</dt>
      <dd className="text-sm text-ink break-words">{valor?.trim() || "—"}</dd>
    </div>
  );
  return (
    <Janela
      titulo={f.nomeFantasia || f.razaoSocial || "Fornecedor"}
      subtitulo={<>ID {rotuloIdFornecedor(f.codigo)} · {tipo === "CPF" ? "Pessoa física" : "Empresa"}</>}
      onClose={onClose}
      rodape={
        <>
          <Button variant="secondary" onClick={onClose}>Fechar</Button>
          {onEditar && <Button icon={<IcPencil width={15} height={15} />} onClick={onEditar}>Editar</Button>}
        </>
      }
    >
      <div className="space-y-6">
        <Bloco titulo="Identificação">
          <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
            <Dado rotulo={tipo} valor={f.cnpj} />
            <Dado rotulo={tipo === "CPF" ? "Nome completo" : "Razão social"} valor={f.razaoSocial} />
            {tipo === "CNPJ" && <Dado rotulo="Nome fantasia" valor={f.nomeFantasia} />}
            <Dado rotulo="Apelido (título do contrato)" valor={f.apelido || gerarApelidoFornecedor(f.nomeFantasia, f.razaoSocial)} />
            <Dado rotulo="Perfil tributário" valor={f.perfilTributario} />
            {tipo === "CNPJ" && <Dado rotulo="Inscrição estadual" valor={f.inscricaoEstadual} />}
            {tipo === "CNPJ" && <Dado rotulo="Inscrição municipal" valor={f.inscricaoMunicipal} />}
          </dl>
        </Bloco>
        <Bloco titulo="Endereço">
          <dl><Dado rotulo="Endereço completo" valor={f.endereco} /></dl>
        </Bloco>
        <Bloco titulo="Contato">
          <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
            <Dado rotulo="Telefone" valor={f.telefone} />
            <Dado rotulo="E-mail" valor={f.email} />
          </dl>
          {linhas.length > 0 && (
            <ul className="mt-3 divide-y divide-border-soft rounded-btn border border-border-soft">
              {linhas.map((l, i) => (
                <li key={i} className="flex flex-wrap items-center gap-x-3 gap-y-0.5 px-3 py-2 text-sm">
                  <span className="font-bold text-ink">{l.nome || "Sem nome"}</span>
                  {l.funcao && <span className="text-ink-3">{l.funcao}</span>}
                  <span className="ml-auto text-ink-2">{l.tipo === "email" ? "E-mail" : "Telefone"}: <span className="text-ink">{l.valor || "—"}</span></span>
                </li>
              ))}
            </ul>
          )}
        </Bloco>
        {tipo === "CNPJ" && (f.cnaes?.length ?? 0) > 0 && (
          <Bloco titulo="CNAEs">
            <div className="flex flex-wrap gap-1.5">
              {f.cnaes!.map((c, i) => <span key={i} className="text-2xs bg-muted text-ink-2 rounded-pill px-2 py-1">{c}</span>)}
            </div>
          </Bloco>
        )}
      </div>
    </Janela>
  );
}
