/**
 * A LISTA DE CLIENTES da tela Cadastros (27/11/2026) — a mesma forma da lista de
 * fornecedores: ID, cliente, documento, apelido e representante, com o olho
 * (ficha) e o lápis (formulário) na coluna de ações.
 *
 * Cabeçalho do design system 2.0 (01/12/2026): ordenar + funil por coluna, guardados por
 * usuário (`cadastros.clientes`, a mesma lista da ordenação que a main já lembrava).
 */
import { useEffect, useMemo, useState } from "react";
import { Search, Users } from "lucide-react";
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
import { rotuloIdFornecedor as rotuloId } from "@/domain/fornecedorCadastro";
import { novoCliente, tipoDoCliente } from "@/domain/clienteCadastro";
import { onlyDigits } from "@/lib/format";
import { useAuth } from "@/store/auth";
import type { Cliente } from "@/data/types";
import { FormularioCliente } from "./FormularioCliente";
import { Bloco, Janela } from "./pecas";
import { ExcluirCadastro } from "./ExcluirCadastro";
import { confirmar } from "@/store/confirm";
import { toast } from "@/store/toast";
import { cx } from "@/lib/format";

/** O que está aberto na janela: a ficha (só leitura) ou o formulário. */
type Aberto = { modo: "ver" | "editar" | "excluir"; cliente: Cliente } | null;

const nomeDe = (c: Cliente) => c.nome || c.razaoSocial;

/**
 * As colunas: UMA lista para desenhar, ordenar e filtrar. "Ações" não tem chave: não ordena
 * e não ganha funil.
 */
const COLUNAS: ColunaDeLista[] = [
  COLUNA_ID,
  { rotulo: "Cliente", chave: "cliente", tipo: "texto" },
  { rotulo: "CNPJ / CPF", chave: "documento", tipo: "texto", classe: "whitespace-nowrap" },
  { rotulo: "Apelido", chave: "apelido", tipo: "texto" },
  { rotulo: "Representante", chave: "representante", tipo: "texto" },
  { rotulo: "Ações", classe: "text-right" },
];

const VALORES_ORDEM: Record<string, (c: Cliente) => ValorOrdenavel> = {
  id: (c) => valorId(c.codigo),
  cliente: nomeDe,
  // Ordena pelos dígitos: a máscara não pode decidir a ordem.
  documento: (c) => onlyDigits(c.cnpjCpf),
  apelido: (c) => c.apelido,
  representante: (c) => c.representante.nome,
};
const VALORES_FILTRO: ExtratoresDeFiltro<Cliente> = {
  id: (c) => valorId(c.codigo),
  cliente: nomeDe,
  documento: (c) => c.cnpjCpf,
  apelido: (c) => c.apelido,
  representante: (c) => c.representante.nome,
};

/** Desempate estável: nome, depois id — colunas com o mesmo empate desenham a mesma ordem. */
const desempate = (a: Cliente, b: Cliente) =>
  (nomeDe(a) ?? "").localeCompare(nomeDe(b) ?? "", "pt-BR", { sensitivity: "base" }) || a.id.localeCompare(b.id);

export function ListaClientes({ pedidoNovo }: { /** Muda a cada clique em "Novo cliente" na barra da tela. */ pedidoNovo: number }) {
  const podeEditar = useAuth((s) => s.pode("fornecedores.editar"));
  const { data, loading, error, reload } = useAsync(() => repo.clientes.listar(), [], { oQue: "os clientes" });
  const [busca, setBusca] = useState("");
  const [aberto, setAberto] = useState<Aberto>(null);
  useEffect(() => {
    if (pedidoNovo) setAberto({ modo: "editar", cliente: novoCliente() });
  }, [pedidoNovo]);

  /**
   * INATIVAR / REATIVAR (27/11/2026). O inativo continua no cadastro e em tudo o
   * que já foi feito com ele; só deixa de ser sugerido no preenchimento.
   */
  async function definirAtivo(alvo: Cliente, ativo: boolean) {
    const nome = alvo.nome || alvo.razaoSocial || "o cliente";
    if (!ativo && !(await confirmar({
      titulo: `Inativar ${nome}?`,
      mensagem: "O registro continua no cadastro e nos documentos já feitos, mas deixa de ser sugerido no preenchimento. Dá para reativar depois.",
      confirmarTexto: "Inativar",
    }))) return;
    try {
      await repo.clientes.definirAtivo(alvo.id, ativo);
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
    return (data ?? []).filter((c) =>
      [rotuloId(c.codigo), c.apelido, c.nome, c.razaoSocial, c.cnpjCpf, onlyDigits(c.cnpjCpf), c.representante.nome, c.representante.email, c.representante.telefones]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [data, busca]);

  // Funil e ordem guardados por usuário; a ordem padrão segue Cliente A→Z, como era.
  const filtrosColuna = useFiltrosDeColunaGuardados("cadastros.clientes", Object.keys(VALORES_FILTRO));
  const { ordem, ordenarPor } = useOrdenacaoGuardada("cadastros.clientes", { chave: "cliente", sentido: "asc" });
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
          placeholderBusca="Buscar por ID, nome, apelido, CNPJ/CPF ou representante"
          rotuloBusca="Buscar cliente"
          larguraBusca="w-96"
          contagem={loading || error ? undefined : `${lista.length} cliente(s)`}
          filtrosDeColuna={filtrosColuna.ativos}
          onLimpar={filtrosColuna.limpar}
        />
      </div>

      {error ? (
        <AvisoErro erro={error} oQue="os clientes" onTentarDeNovo={reload} />
      ) : loading ? (
        <EsqueletoTabela colunas={COLUNAS.map((c) => c.rotulo)} rotulo="Carregando os clientes…" />
      ) : lista.length === 0 ? (
        (data?.length ?? 0) === 0 ? (
          <EstadoVazio
            semCartao
            icone={Users}
            titulo="Nenhum cliente cadastrado"
            descricao={podeEditar ? "Use “Novo cliente” para cadastrar o primeiro." : undefined}
          />
        ) : (
          // Vazio por busca ou funil: o "Limpar filtros" limpa os dois.
          <EstadoVazio
            semCartao
            icone={Search}
            titulo="Nenhum cliente encontrado."
            descricao="Nenhum cliente com essa busca ou esses filtros."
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
            {lista.map((c) => (
              <Tr key={c.id} className={cx(c.ativo === false && "opacity-60")}>
                <TdId codigo={c.codigo} />
                <Td>
                  <div className="font-bold text-ink">
                    {c.nome || c.razaoSocial || "(sem nome)"}
                    {c.ativo === false && <span className="ml-2 align-middle"><Badge tom="arquivado">Inativo</Badge></span>}
                  </div>
                  {c.nome && c.razaoSocial && c.nome !== c.razaoSocial && <div className="text-xs text-ink-2">{c.razaoSocial}</div>}
                </Td>
                <Td className="text-xs tabular-nums whitespace-nowrap">
                  {c.cnpjCpf || "—"}
                  <span className="ml-2 align-middle"><Badge tom="neutral">{tipoDoCliente(c)}</Badge></span>
                </Td>
                <Td className="text-xs font-bold text-ink-2">{c.apelido || "—"}</Td>
                <Td className="text-xs">
                  <div>{c.representante.nome || "—"}</div>
                  {(c.representante.email || c.representante.telefones) && (
                    <div className="text-2xs text-ink-3">{c.representante.email || c.representante.telefones}</div>
                  )}
                </Td>
                <Td align="right">
                  <div className="flex items-center justify-end gap-1">
                    <button type="button" title="Visualizar" aria-label={`Visualizar ${c.nome}`}
                      className="rounded-btn p-1.5 text-ink-3 hover:bg-muted hover:text-ink" onClick={() => setAberto({ modo: "ver", cliente: c })}>
                      <IcEye width={16} height={16} />
                    </button>
                    {podeEditar && (
                      <>
                        <button type="button" title="Editar" aria-label={`Editar ${c.nome}`}
                          className="rounded-btn p-1.5 text-ink-3 hover:bg-muted hover:text-ink" onClick={() => setAberto({ modo: "editar", cliente: c })}>
                          <IcPencil width={16} height={16} />
                        </button>
                        {c.ativo === false ? (
                          <button type="button" title="Reativar" aria-label={`Reativar ${c.nome}`}
                            className="rounded-btn p-1.5 text-ink-3 hover:bg-success-soft hover:text-success" onClick={() => void definirAtivo(c, true)}>
                            <IcPower width={16} height={16} />
                          </button>
                        ) : (
                          <button type="button" title="Inativar" aria-label={`Inativar ${c.nome}`}
                            className="rounded-btn p-1.5 text-ink-3 hover:bg-muted hover:text-ink" onClick={() => void definirAtivo(c, false)}>
                            <IcPowerOff width={16} height={16} />
                          </button>
                        )}
                        <button type="button" title="Excluir" aria-label={`Excluir ${c.nome}`}
                          className="rounded-btn p-1.5 text-ink-3 hover:bg-danger-soft hover:text-danger" onClick={() => setAberto({ modo: "excluir", cliente: c })}>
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
        <FichaCliente
          cliente={aberto.cliente}
          onClose={() => setAberto(null)}
          onEditar={podeEditar ? () => setAberto({ modo: "editar", cliente: aberto.cliente }) : undefined}
        />
      )}
      {aberto?.modo === "excluir" && (
        <ExcluirCadastro
          oQue="cliente"
          nome={aberto.cliente.nome || aberto.cliente.razaoSocial || "Cliente"}
          carregarUso={() => repo.clientes.uso(aberto.cliente.id)}
          // Quem pode ficar no lugar: só um DUPLICADO — outro registro com o mesmo CPF/CNPJ.
          destinos={(data ?? [])
            .filter((o) => o.id !== aberto.cliente.id && !!onlyDigits(o.cnpjCpf) && onlyDigits(o.cnpjCpf) === onlyDigits(aberto.cliente.cnpjCpf))
            .map((o) => ({ id: o.id, rotulo: `${rotuloId(o.codigo)} · ${o.nome || o.razaoSocial} · ${o.cnpjCpf || "sem documento"}` }))}
          excluir={(destinoId) => repo.clientes.excluir(aberto.cliente.id, destinoId)}
          onClose={() => setAberto(null)}
          onExcluido={() => { setAberto(null); reload(); }}
          onInativar={aberto.cliente.ativo === false ? undefined : () => void definirAtivo(aberto.cliente, false)}
        />
      )}
      {aberto?.modo === "editar" && (
        <FormularioCliente
          // A chave reinicia o formulário ao trocar de cliente (ou de "novo" para um existente).
          key={aberto.cliente.id || "novo"}
          inicial={aberto.cliente}
          todos={data ?? []}
          onClose={() => setAberto(null)}
          onSalvo={() => { setAberto(null); reload(); }}
        />
      )}
    </>
  );
}

function FichaCliente({ cliente: c, onClose, onEditar }: { cliente: Cliente; onClose: () => void; onEditar?: () => void }) {
  const tipo = tipoDoCliente(c);
  const Dado = ({ rotulo, valor }: { rotulo: string; valor?: string }) => (
    <div>
      <dt className="text-xs font-bold text-ink-3">{rotulo}</dt>
      <dd className="text-sm text-ink break-words">{valor?.trim() || "—"}</dd>
    </div>
  );
  return (
    <Janela
      titulo={c.nome || c.razaoSocial || "Cliente"}
      subtitulo={<>ID {rotuloId(c.codigo)} · {tipo === "CPF" ? "Pessoa física" : "Empresa"}</>}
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
            <Dado rotulo={tipo} valor={c.cnpjCpf} />
            <Dado rotulo="Apelido" valor={c.apelido} />
            <Dado rotulo={tipo === "CPF" ? "Nome completo" : "Razão social"} valor={c.razaoSocial} />
            {tipo === "CNPJ" && <Dado rotulo="Inscrição estadual" valor={c.inscricaoEstadual} />}
            {tipo === "CNPJ" && <Dado rotulo="Inscrição municipal" valor={c.inscricaoMunicipal} />}
          </dl>
        </Bloco>
        <Bloco titulo="Endereço">
          <dl><Dado rotulo="Endereço completo" valor={c.endereco} /></dl>
        </Bloco>
        <Bloco titulo="Representante">
          <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
            <Dado rotulo="Nome" valor={c.representante.nome} />
            <Dado rotulo="Cargo" valor={c.representante.cargo} />
            <Dado rotulo="Telefone" valor={c.representante.telefones} />
            <Dado rotulo="E-mail" valor={c.representante.email} />
          </dl>
        </Bloco>
      </div>
    </Janela>
  );
}
