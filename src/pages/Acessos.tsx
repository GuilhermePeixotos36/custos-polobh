/**
 * ACESSOS — Usuários e Grupos de permissão (padrão de Acessos, 26/11/2026).
 *
 * Substitui Configurações › Usuários e Áreas. Toda escrita passa pelo banco (RPCs) ou pela Edge
 * `acessos` — a tela só evita o erro: quem recusa é o servidor. Regras que valem sempre:
 *   · login só com e-mail e senha; a senha definida aqui é PROVISÓRIA (a pessoa troca no 1º acesso);
 *   · CPF obrigatório, validado e único; fora do campo de digitação aparece sempre mascarado;
 *   · nunca se exclui: inativa; inativo não se edita (primeiro ativa);
 *   · quem não é Administrador de sistema nunca concede mais do que tem.
 */
import { Fragment, useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Search, ShieldCheck, Users } from "lucide-react";
import { PageShell } from "@/components/layout/AppLayout";
import { SubGuias } from "@/components/layout/SubGuias";
import { Badge, Button, CaixaCombinada, Field, Input, Select, Table, Tr, Td, Toggle, type Tom } from "@/components/ui";
import { IcEye, IcPencil, IcPlus } from "@/components/icons";
import { BarraFiltros } from "@/components/padrao/BarraFiltros";
import { EsqueletoTabela } from "@/components/padrao/EsqueletoTabela";
import { EstadoVazio } from "@/components/padrao/EstadoVazio";
import { JanelaModal } from "@/components/padrao/JanelaModal";
import { CabecalhoJanela } from "@/components/padrao/CabecalhoJanela";
import { CabecalhoDeColuna, type ColunaDeLista } from "@/components/padrao/CabecalhoDeColuna";
import { ordenarPorColuna, type ValorOrdenavel } from "@/components/padrao/ordenacaoTabela";
import { filtrarPorColunas, type ExtratoresDeFiltro } from "@/components/padrao/filtrosColuna";
import { GRUDE_LISTA } from "@/components/listas/celulas";
import { useFiltrosDeColunaGuardados, useOrdenacaoGuardada } from "@/hooks/useListaGuardada";
import { sairSeConfirmar } from "@/lib/guardaDeSaida";
import { useAuth } from "@/store/auth";
import { toast } from "@/store/toast";
import { confirmar } from "@/store/confirm";
import { dataHoraBR } from "@/lib/format";
import { ACOES_PADRAO, CATALOGO, ROTULO_ACAO, type ModuloAcesso } from "@/config/acessos/catalogo";
import { carregarCadastro, salvarItemCadastro, type ItemCadastro, type TipoCadastro } from "@/lib/acessos/cadastros";
import {
  carregarGrupos, carregarUsuarios, conferirDuplicidade, criarUsuario, definirAcessoDoUsuario, definirSenha, salvarGrupo,
  ErroDaEdge, type GrupoAcesso, type UsuarioDoAcesso,
} from "@/lib/acessos/acessosStore";
import { alternarAcao, alternarModulo, moduloTemPermissao, permissoesValidas, pode as podePermissao, resumoDoGrupo, type Permissao } from "@/lib/acessos/permissoes";
import { errosDeDuplicidade, errosDosDados, normalizarBusca, ROTULO_STATUS, type ErrosDosDados } from "@/lib/acessos/usuarios";
import { formatarCpf, motivoDoCpfInvalido } from "@/lib/acessos/cpf";
import { gerarSenha, motivoDaSenhaInvalida } from "@/lib/acessos/senha";

type Aba = "usuarios" | "grupos" | "setores" | "funcoes";
const TOM_STATUS: Record<string, Tom> = { ativo: "success", pendente: "warning", inativo: "neutral" };

/** O que quem está na tela pode conceder (a mesma regra do banco, só para não oferecer o que ele recusaria). */
function concedivel(g: GrupoAcesso, eu: { sistema: boolean; papel: string; permissoes: Permissao[] }): boolean {
  if (!g.ativo) return false;
  if (eu.sistema) return true;
  if (g.sistema) return false;
  if (g.papelBase !== "Producao" && g.papelBase !== eu.papel) return false;
  return g.permissoes.every((p) => podePermissao(eu.permissoes, p.tela, p.acao));
}

export function Acessos() {
  const podeAcao = useAuth((s) => s.podeAcao);
  const usuarioLogado = useAuth((s) => s.usuario);
  const grupoSistema = useAuth((s) => s.grupoSistema);
  const minhasPermissoes = useAuth((s) => s.permissoesGrupo);
  const verUsuarios = podeAcao("acessos.usuarios", "ver");
  const verGrupos = podeAcao("acessos.grupos", "ver");
  const [aba, setAba] = useState<Aba>(verUsuarios ? "usuarios" : "grupos");
  const [grupos, setGrupos] = useState<GrupoAcesso[]>([]);
  const [usuarios, setUsuarios] = useState<UsuarioDoAcesso[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [busca, setBusca] = useState("");
  const [novoUsuario, setNovoUsuario] = useState(false);
  const [editando, setEditando] = useState<UsuarioDoAcesso | null>(null);
  const [vendo, setVendo] = useState<UsuarioDoAcesso | null>(null);
  const [grupoAberto, setGrupoAberto] = useState<GrupoAcesso | "novo" | null>(null);
  const [setores, setSetores] = useState<ItemCadastro[]>([]);
  const [funcoes, setFuncoes] = useState<ItemCadastro[]>([]);
  const [itemAberto, setItemAberto] = useState<{ tipo: TipoCadastro; item: ItemCadastro | null } | null>(null);
  const editarCadastros = podeAcao("acessos.usuarios", "editar");

  const eu = useMemo(
    () => ({ sistema: grupoSistema, papel: usuarioLogado?.papel ?? "", permissoes: minhasPermissoes }),
    [grupoSistema, usuarioLogado?.papel, minhasPermissoes],
  );

  const recarregar = useCallback(async () => {
    setCarregando(true);
    try {
      const [g, u, st, fn] = await Promise.all([
        carregarGrupos(verUsuarios),
        verUsuarios ? carregarUsuarios() : Promise.resolve([]),
        verUsuarios ? carregarCadastro("setor") : Promise.resolve([]),
        verUsuarios ? carregarCadastro("funcao") : Promise.resolve([]),
      ]);
      setGrupos(g);
      setSetores(st);
      setFuncoes(fn);
      setUsuarios([...u].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")));
      setErro("");
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível carregar os acessos.");
    } finally {
      setCarregando(false);
    }
  }, [verUsuarios]);

  useEffect(() => {
    void recarregar();
  }, [recarregar]);

  const nomeDoGrupo = (id: string | null) => grupos.find((g) => g.id === id)?.nome ?? "—";
  const sistemaId = grupos.find((g) => g.sistema)?.id;
  const concedidos = grupos.filter((g) => concedivel(g, eu));
  async function alternarStatus(u: UsuarioDoAcesso) {
    const ativar = u.status === "inativo";
    const ok = await confirmar({
      titulo: ativar ? `Ativar ${u.nome}?` : `Inativar ${u.nome}?`,
      mensagem: ativar
        ? "A pessoa volta a entrar no app, com o grupo de permissão que tinha."
        : "A pessoa deixa de entrar no app. Nada é apagado: dá para ativar de novo depois.",
      confirmarTexto: ativar ? "Ativar" : "Inativar",
      tom: ativar ? "primary" : "danger",
    });
    if (!ok) return;
    try {
      await definirAcessoDoUsuario({ usuarioId: u.id, grupoId: null, status: ativar ? "ativo" : "inativo" });
      toast(ativar ? "Usuário ativado." : "Usuário inativado.", "success");
      await recarregar();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Não foi possível alterar o usuário.", "danger");
    }
  }

  const abas = [
    ...(verUsuarios ? [{ key: "usuarios" as const, label: "Usuários" }] : []),
    ...(verGrupos ? [{ key: "grupos" as const, label: "Grupos de permissão" }] : []),
    ...(verUsuarios ? [{ key: "setores" as const, label: "Setores" }, { key: "funcoes" as const, label: "Funções" }] : []),
  ];
  const botaoNovo =
    aba === "usuarios" && podeAcao("acessos.usuarios", "criar") ? (
      <Button icon={<IcPlus width={16} height={16} />} onClick={() => setNovoUsuario(true)}>Novo usuário</Button>
    ) : aba === "grupos" && podeAcao("acessos.grupos", "criar") ? (
      <Button icon={<IcPlus width={16} height={16} />} onClick={() => setGrupoAberto("novo")}>Novo grupo</Button>
    ) : (aba === "setores" || aba === "funcoes") && editarCadastros ? (
      <Button icon={<IcPlus width={16} height={16} />} onClick={() => setItemAberto({ tipo: aba === "setores" ? "setor" : "funcao", item: null })}>
        {aba === "setores" ? "Novo setor" : "Nova função"}
      </Button>
    ) : undefined;

  return (
    <PageShell
      title="Acessos"
      subtitle="Quem entra no app e o que cada grupo pode fazer."
      topAction={botaoNovo}
      // Listas de ponta a ponta no painel da pasta: barra de filtros e tabela, sem outro cartão em volta.
      painelSemRecuo
      subabas={<SubGuias<Aba> rotulo="Acessos" atual={aba} onChange={setAba} abas={abas} />}
    >
      {carregando && !usuarios.length && !grupos.length ? (
        <EsqueletoTabela colunas={["Nome", "E-mail", "CPF", "Grupo de permissão", "Status", "Ações"]} rotulo="Carregando os acessos…" />
      ) : erro ? (
        <div className="p-6 text-center text-danger font-semibold" role="alert">{erro}</div>
      ) : aba === "usuarios" ? (
        <ListaUsuarios
          usuarios={usuarios}
          grupos={grupos}
          busca={busca}
          onBusca={setBusca}
          sistemaId={sistemaId}
          euId={usuarioLogado?.id}
          euSouSistema={grupoSistema}
          onVer={setVendo}
          onEditar={setEditando}
          onAlternarStatus={(u) => void alternarStatus(u)}
        />
      ) : aba === "setores" || aba === "funcoes" ? (
        <ListaCadastro
          tipo={aba === "setores" ? "setor" : "funcao"}
          itens={aba === "setores" ? setores : funcoes}
          usuarios={usuarios}
          podeEditar={editarCadastros}
          onAbrir={(tipo, item) => setItemAberto({ tipo, item })}
          onAlterado={() => void recarregar()}
        />
      ) : (
        <ListaGrupos grupos={grupos} onAbrir={setGrupoAberto} />
      )}

      {novoUsuario && (
        <NovoUsuario grupos={concedidos} setores={ativosNomes(setores)} funcoes={ativosNomes(funcoes)} onClose={() => setNovoUsuario(false)} onCriado={() => { setNovoUsuario(false); void recarregar(); }} />
      )}
      {editando && (
        <EditarUsuario usuario={editando} grupos={concedidos} setores={ativosNomes(setores, editando.setor)} funcoes={ativosNomes(funcoes, editando.cargo)} onClose={() => setEditando(null)} onSalvo={() => { setEditando(null); void recarregar(); }} />
      )}
      {itemAberto && (
        <ItemCadastroPopup tipo={itemAberto.tipo} item={itemAberto.item} onClose={() => setItemAberto(null)}
          onSalvo={() => { setItemAberto(null); void recarregar(); }} />
      )}
      {vendo && <DetalhesUsuario usuario={vendo} grupo={nomeDoGrupo(vendo.grupoId)} onClose={() => setVendo(null)} />}
      {grupoAberto && (
        <GrupoPopup
          grupo={grupoAberto === "novo" ? null : grupoAberto}
          somenteLeitura={grupoAberto !== "novo" && (grupoAberto.sistema || !podeAcao("acessos.grupos", "editar"))}
          eu={eu}
          onClose={() => setGrupoAberto(null)}
          onSalvo={() => { setGrupoAberto(null); void recarregar(); }}
        />
      )}
    </PageShell>
  );
}

/* ------------------------------------------------------------------------------------------------ */

/**
 * As listas de Usuários e de Grupos no cabeçalho do design system 2.0 (01/12/2026): ordenar +
 * funil por coluna, guardados por usuário (`acessos.usuarios`, `acessos.grupos`).
 */

const COLUNAS_USUARIOS: ColunaDeLista[] = [
  { rotulo: "Nome", chave: "nome", tipo: "texto" },
  { rotulo: "E-mail", chave: "email", tipo: "texto" },
  { rotulo: "CPF", chave: "cpf", tipo: "texto", classe: "whitespace-nowrap" },
  { rotulo: "Grupo de permissão", chave: "grupo", tipo: "texto" },
  { rotulo: "Status", chave: "status", tipo: "texto" },
  { rotulo: "Ações", classe: "text-right" },
];

/** Desempate estável: nome, depois e-mail. */
const desempateUsuario = (a: UsuarioDoAcesso, b: UsuarioDoAcesso) =>
  a.nome.localeCompare(b.nome, "pt-BR") || a.email.localeCompare(b.email, "pt-BR");

function ListaUsuarios({ usuarios, grupos, busca, onBusca, sistemaId, euId, euSouSistema, onVer, onEditar, onAlternarStatus }: {
  usuarios: UsuarioDoAcesso[]; grupos: GrupoAcesso[]; busca: string; onBusca: (b: string) => void;
  sistemaId: string | undefined; euId: string | undefined; euSouSistema: boolean;
  onVer: (u: UsuarioDoAcesso) => void; onEditar: (u: UsuarioDoAcesso) => void; onAlternarStatus: (u: UsuarioDoAcesso) => void;
}) {
  const podeAcao = useAuth((s) => s.podeAcao);
  const nomeDoGrupo = useCallback((id: string | null) => grupos.find((g) => g.id === id)?.nome ?? "—", [grupos]);

  const valoresOrdem: Record<string, (u: UsuarioDoAcesso) => ValorOrdenavel> = {
    nome: (u) => u.nome,
    email: (u) => u.email,
    cpf: (u) => u.cpfMascarado,
    grupo: (u) => (u.grupoId ? nomeDoGrupo(u.grupoId) : undefined),
    status: (u) => ROTULO_STATUS[u.status],
  };
  const valoresFiltro: ExtratoresDeFiltro<UsuarioDoAcesso> = valoresOrdem;
  const filtrosColuna = useFiltrosDeColunaGuardados("acessos.usuarios", Object.keys(valoresFiltro));
  // A main entregava os usuários por nome A→Z; a ordem padrão continua essa.
  const { ordem, ordenarPor } = useOrdenacaoGuardada("acessos.usuarios", { chave: "nome", sentido: "asc" });

  /** A lista depois da busca — é dela que o painel de cada funil tira os valores. */
  const base = useMemo(() => {
    const q = normalizarBusca(busca);
    if (!q) return usuarios;
    return usuarios.filter((u) => normalizarBusca(`${u.nome} ${u.email} ${u.cpfMascarado} ${u.cargo} ${nomeDoGrupo(u.grupoId)}`).includes(q));
  }, [usuarios, busca, nomeDoGrupo]);
  const filtrados = ordenarPorColuna(filtrarPorColunas(base, filtrosColuna.filtros, valoresFiltro), COLUNAS_USUARIOS, ordem, valoresOrdem, desempateUsuario);

  /** O "Limpar filtros" do estado vazio limpa TUDO: busca e funis. */
  function limparTudo() {
    onBusca("");
    filtrosColuna.limpar();
  }

  return (
    <>
      <div className="border-b border-border-soft">
        <BarraFiltros
          busca={busca}
          onBusca={onBusca}
          placeholderBusca="Buscar por nome, e-mail, CPF ou cargo"
          rotuloBusca="Buscar usuário"
          larguraBusca="w-96"
          contagem={`${filtrados.length} usuário(s)`}
          filtrosDeColuna={filtrosColuna.ativos}
          onLimpar={filtrosColuna.limpar}
        />
      </div>
      {filtrados.length === 0 ? (
        usuarios.length === 0 ? (
          <EstadoVazio semCartao icone={Users} titulo="Nenhum usuário encontrado." />
        ) : (
          <EstadoVazio
            semCartao
            icone={Search}
            titulo="Nenhum usuário encontrado."
            descricao="Nenhum usuário com essa busca ou esses filtros."
            acao={<Button variant="secondary" onClick={limparTudo}>Limpar filtros</Button>}
          />
        )
      ) : (
        <Table>
          <CabecalhoDeColuna
            colunas={COLUNAS_USUARIOS}
            ordem={ordem}
            onOrdenar={ordenarPor}
            itens={base}
            valoresFiltro={valoresFiltro}
            filtros={filtrosColuna.filtros}
            onFiltros={filtrosColuna.setFiltros}
            className={GRUDE_LISTA}
          />
          <tbody>
            {filtrados.map((u) => {
              const ehEu = u.id === euId;
              const doAdmin = u.grupoId === sistemaId;
              const travado = ehEu || (doAdmin && !euSouSistema);
              return (
                <Tr key={u.id}>
                  <Td className="font-semibold text-ink">
                    {u.nome}
                    {u.senhaProvisoria && <span className="ml-2"><Badge tom="warning">Senha provisória</Badge></span>}
                  </Td>
                  <Td className="text-xs text-ink-2">{u.email}</Td>
                  <Td className="text-xs text-ink-2">{u.cpfMascarado || "—"}</Td>
                  <Td className="text-xs">{nomeDoGrupo(u.grupoId)}</Td>
                  <Td><Badge tom={TOM_STATUS[u.status]}>{ROTULO_STATUS[u.status]}</Badge></Td>
                  <Td align="right">
                    <div className="flex items-center justify-end gap-1">
                      <button type="button" title="Ver detalhes" className="rounded-btn p-1.5 text-ink-3 hover:bg-muted hover:text-ink" onClick={() => onVer(u)}>
                        <IcEye width={16} height={16} />
                      </button>
                      {u.status !== "inativo" && podeAcao("acessos.usuarios", "editar") && (
                        <button type="button" disabled={travado} title={travado ? (ehEu ? "Você não pode alterar o seu próprio acesso." : "Só um Administrador de sistema altera membros desse grupo.") : "Editar"}
                          className="rounded-btn p-1.5 text-ink-3 hover:bg-muted hover:text-ink disabled:opacity-40 disabled:cursor-not-allowed" onClick={() => onEditar(u)}>
                          <IcPencil width={16} height={16} />
                        </button>
                      )}
                      {(u.status === "inativo" ? podeAcao("acessos.usuarios", "editar") : podeAcao("acessos.usuarios", "inativar")) && (
                        <Button size="sm" variant="secondary" disabled={travado} onClick={() => onAlternarStatus(u)}>
                          {u.status === "inativo" ? "Ativar" : "Inativar"}
                        </Button>
                      )}
                    </div>
                  </Td>
                </Tr>
              );
            })}
          </tbody>
        </Table>
      )}
    </>
  );
}

const COLUNAS_GRUPOS: ColunaDeLista[] = [
  { rotulo: "Grupo", chave: "grupo", tipo: "texto" },
  { rotulo: "Permissões", chave: "permissoes", tipo: "texto" },
  { rotulo: "Usuários", chave: "usuarios", tipo: "numero" },
  { rotulo: "Status", chave: "status", tipo: "texto" },
  { rotulo: "Ações", classe: "text-right" },
];

const resumoDe = (g: GrupoAcesso) => (g.sistema ? "Tudo liberado" : resumoDoGrupo(g.permissoes));

const VALORES_GRUPOS: Record<string, (g: GrupoAcesso) => ValorOrdenavel> = {
  grupo: (g) => g.nome,
  permissoes: resumoDe,
  usuarios: (g) => g.usuariosAtivos,
  status: (g) => (g.ativo ? "Ativo" : "Inativo"),
};

const desempateGrupo = (a: GrupoAcesso, b: GrupoAcesso) => a.nome.localeCompare(b.nome, "pt-BR") || a.id.localeCompare(b.id);

function ListaGrupos({ grupos, onAbrir }: { grupos: GrupoAcesso[]; onAbrir: (g: GrupoAcesso) => void }) {
  const podeAcao = useAuth((s) => s.podeAcao);
  const filtrosColuna = useFiltrosDeColunaGuardados("acessos.grupos", Object.keys(VALORES_GRUPOS));
  const { ordem, ordenarPor } = useOrdenacaoGuardada("acessos.grupos", { chave: "grupo", sentido: "asc" });
  // O grupo de sistema fica SEMPRE no topo, em qualquer ordem ou filtro: é a referência da lista.
  const lista = useMemo(() => {
    const ordenados = ordenarPorColuna(filtrarPorColunas(grupos, filtrosColuna.filtros, VALORES_GRUPOS), COLUNAS_GRUPOS, ordem, VALORES_GRUPOS, desempateGrupo);
    return [...ordenados.filter((g) => g.sistema), ...ordenados.filter((g) => !g.sistema)];
  }, [grupos, filtrosColuna.filtros, ordem]);

  return (
    <>
      <div className="border-b border-border-soft">
        <BarraFiltros
          contagem={`${lista.length} grupo(s)`}
          filtrosDeColuna={filtrosColuna.ativos}
          onLimpar={filtrosColuna.limpar}
        />
      </div>
      {lista.length === 0 ? (
        grupos.length === 0 ? (
          <EstadoVazio semCartao icone={ShieldCheck} titulo="Nenhum grupo de permissão cadastrado." />
        ) : (
          <EstadoVazio
            semCartao
            icone={Search}
            titulo="Nenhum grupo encontrado."
            descricao="Nenhum grupo com esses filtros."
            acao={<Button variant="secondary" onClick={filtrosColuna.limpar}>Limpar filtros</Button>}
          />
        )
      ) : (
        <Table>
          <CabecalhoDeColuna
            colunas={COLUNAS_GRUPOS}
            ordem={ordem}
            onOrdenar={ordenarPor}
            itens={grupos}
            valoresFiltro={VALORES_GRUPOS}
            filtros={filtrosColuna.filtros}
            onFiltros={filtrosColuna.setFiltros}
            className={GRUDE_LISTA}
          />
          <tbody>
            {lista.map((g) => (
              <Tr key={g.id}>
                <Td className="font-semibold text-ink">{g.nome}{g.sistema && <span className="ml-2"><Badge tom="info">Sistema</Badge></span>}</Td>
                <Td className="text-xs text-ink-2">{resumoDe(g)}</Td>
                <Td className="text-xs">{g.usuariosAtivos ?? "—"}</Td>
                <Td><Badge tom={g.ativo ? "success" : "neutral"}>{g.ativo ? "Ativo" : "Inativo"}</Badge></Td>
                <Td align="right">
                  <button type="button" title={g.sistema ? "Ver" : "Editar"} className="rounded-btn p-1.5 text-ink-3 hover:bg-muted hover:text-ink" onClick={() => onAbrir(g)}>
                    {g.sistema || !podeAcao("acessos.grupos", "editar") ? <IcEye width={16} height={16} /> : <IcPencil width={16} height={16} />}
                  </button>
                </Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      )}
    </>
  );
}

/* ------------------------------------------------------------------------------------------------ */

/**
 * O popup da tela: `JanelaModal` + `CabecalhoJanela` do padrão (faixa navy, ESC, saída animada).
 * Formulário passa `sujo` (e `novo`): ESC, clique fora e o X perguntam antes de descartar.
 */
/** As larguras dos popups da tela, como classe estática (o Tailwind não lê classe montada em tempo de execução). */
const LARGURA_POPUP = { 440: "max-w-[440px]", 520: "max-w-[520px]", 560: "max-w-[560px]", 880: "max-w-[880px]" } as const;

function Popup({ titulo, subtitulo, largura = 520, onClose, children, rodape, sujo = false, novo = false }: {
  titulo: string; subtitulo?: string; largura?: keyof typeof LARGURA_POPUP; onClose: () => void; children: ReactNode; rodape?: ReactNode;
  sujo?: boolean; novo?: boolean;
}) {
  return (
    <JanelaModal
      onFechar={onClose}
      fecharNoVeu={!sujo}
      sujo={sujo}
      novo={novo}
      rotulo={titulo}
      className={`flex max-h-[90vh] w-full flex-col overflow-hidden bg-card ${LARGURA_POPUP[largura]}`}
    >
      <CabecalhoJanela titulo={titulo} subtitulo={subtitulo} onFechar={onClose} />
      <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">{children}</div>
      {rodape && <div className="flex justify-end gap-2 border-t border-border-soft px-6 py-4">{rodape}</div>}
    </JanelaModal>
  );
}

const Erro = ({ texto }: { texto?: string }) => (texto ? <p className="mt-1 text-xs font-semibold text-danger">{texto}</p> : null);

function CampoSenha({ senha, setSenha }: { senha: string; setSenha: (s: string) => void }) {
  const motivo = senha ? motivoDaSenhaInvalida(senha) : null;
  return (
    <div>
      <div className="flex gap-2">
        <Input type="text" value={senha} onChange={(e) => setSenha(e.target.value)} autoComplete="new-password" placeholder="Digite ou gere uma senha" />
        <Button type="button" variant="secondary" onClick={() => setSenha(gerarSenha())}>Gerar</Button>
      </div>
      <p className="mt-1 text-xs text-ink-3">Mínimo de 8 caracteres, com letra e número. É provisória: a pessoa troca no primeiro acesso.</p>
      <Erro texto={motivo ?? undefined} />
    </div>
  );
}

function NovoUsuario({ grupos, setores, funcoes, onClose, onCriado }: {
  grupos: GrupoAcesso[]; setores: string[]; funcoes: string[]; onClose: () => void; onCriado: () => void;
}) {
  const [passo, setPasso] = useState<"dados" | "senha" | "pronto">("dados");
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [cpf, setCpf] = useState("");
  const [setor, setSetor] = useState("");
  const [cargo, setCargo] = useState("");
  const [grupoId, setGrupoId] = useState("");
  const [senha, setSenha] = useState("");
  const [erros, setErros] = useState<ErrosDosDados>({});
  const [enviando, setEnviando] = useState(false);
  // Cadastro novo: qualquer campo preenchido já é motivo para perguntar antes de descartar (o "pronto" não, já foi gravado).
  const sujo = passo !== "pronto" && !!(nome || email || cpf || setor || cargo || grupoId || senha);
  const sair = () => void sairSeConfirmar(sujo, onClose, { novo: true });

  async function continuar() {
    const e = errosDosDados({ nome, email, cpf, grupoId: grupoId || null });
    setErros(e);
    if (Object.keys(e).length) return;
    setEnviando(true);
    try {
      const dup = errosDeDuplicidade(await conferirDuplicidade(email, cpf));
      setErros(dup);
      if (!Object.keys(dup).length) setPasso("senha");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Não foi possível conferir os dados.", "danger");
    } finally {
      setEnviando(false);
    }
  }

  async function criar() {
    if (motivoDaSenhaInvalida(senha)) return;
    setEnviando(true);
    try {
      await criarUsuario({ origem: "avulso", nome: nome.trim(), email: email.trim(), cpf, cargo: cargo.trim(), setor: setor.trim(), senha, grupoId });
      setPasso("pronto");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Não foi possível cadastrar o usuário.";
      if (err instanceof ErroDaEdge && (err.codigo === "EMAIL_DUPLICADO" || err.codigo === "CPF_DUPLICADO")) {
        setErros(err.codigo === "EMAIL_DUPLICADO" ? { email: msg } : { cpf: msg });
        setPasso("dados");
      } else {
        toast(msg, "danger");
      }
    } finally {
      setEnviando(false);
    }
  }

  if (passo === "pronto") {
    return (
      <Popup titulo="Usuário cadastrado" onClose={onCriado} rodape={<Button onClick={onCriado}>Concluir</Button>}>
        <p className="text-sm text-ink-2">Passe à pessoa o login e a senha abaixo. A senha aparece só agora e é provisória: no primeiro acesso o app pede uma nova.</p>
        <div className="mt-3 rounded-btn bg-muted/40 p-3 text-sm">
          <div><b>Login:</b> {email.trim().toLowerCase()}</div>
          <div><b>Senha:</b> <span className="font-mono select-all">{senha}</span></div>
        </div>
      </Popup>
    );
  }
  if (passo === "senha") {
    return (
      <Popup titulo="Login e senha" subtitulo={nome} onClose={onClose} sujo={sujo} novo
        rodape={<><Button variant="secondary" onClick={() => setPasso("dados")} disabled={enviando}>Voltar</Button><Button onClick={() => void criar()} disabled={enviando || !!motivoDaSenhaInvalida(senha)}>{enviando ? "Cadastrando…" : "Cadastrar"}</Button></>}>
        <Field label="Login" className="mb-4"><Input value={email.trim().toLowerCase()} disabled /></Field>
        <Field label="Senha inicial" obrigatorio><CampoSenha senha={senha} setSenha={setSenha} /></Field>
      </Popup>
    );
  }
  return (
    <Popup titulo="Novo usuário" subtitulo="Dados do usuário" onClose={onClose} largura={560} sujo={sujo} novo
      rodape={<><Button variant="secondary" onClick={sair}>Cancelar</Button><Button onClick={() => void continuar()} disabled={enviando}>{enviando ? "Conferindo…" : "Continuar"}</Button></>}>
      <div className="grid gap-3">
        <Field label="Nome" obrigatorio><Input value={nome} onChange={(e) => setNome(e.target.value)} /><Erro texto={erros.nome} /></Field>
        <Field label="E-mail corporativo" obrigatorio><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} /><Erro texto={erros.email} /></Field>
        <Field label="CPF" obrigatorio><Input inputMode="numeric" value={cpf} onChange={(e) => setCpf(formatarCpf(e.target.value))} placeholder="000.000.000-00" /><Erro texto={erros.cpf} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Setor"><CaixaCombinada valor={setor} opcoes={setores} onChange={setSetor} vazio="Nenhum setor com esse nome. Cadastre na aba Setores." /></Field>
          <Field label="Cargo/função"><CaixaCombinada valor={cargo} opcoes={funcoes} onChange={setCargo} vazio="Nenhuma função com esse nome. Cadastre na aba Funções." /></Field>
        </div>
        <Field label="Grupo de permissão" obrigatorio>
          <Select value={grupoId} onChange={(e) => setGrupoId(e.target.value)}>
            <option value="">Escolha o grupo</option>
            {grupos.map((g) => <option key={g.id} value={g.id}>{g.nome}</option>)}
          </Select>
          <Erro texto={erros.grupo} />
        </Field>
      </div>
    </Popup>
  );
}

function EditarUsuario({ usuario, grupos, setores, funcoes, onClose, onSalvo }: {
  usuario: UsuarioDoAcesso; grupos: GrupoAcesso[]; setores: string[]; funcoes: string[]; onClose: () => void; onSalvo: () => void;
}) {
  const liberar = usuario.status === "pendente";
  const [nome, setNome] = useState(usuario.nome);
  const [setor, setSetor] = useState(usuario.setor);
  const [cargo, setCargo] = useState(usuario.cargo);
  const [grupoId, setGrupoId] = useState(usuario.grupoId ?? "");
  const [cpf, setCpf] = useState("");
  const [novaSenha, setNovaSenha] = useState<string | null>(null);
  const [erroCpf, setErroCpf] = useState("");
  const [enviando, setEnviando] = useState(false);
  const opcoes = grupos.some((g) => g.id === usuario.grupoId) || !usuario.grupoId ? grupos : [...grupos];
  const sujo = nome !== usuario.nome || setor !== usuario.setor || cargo !== usuario.cargo || grupoId !== (usuario.grupoId ?? "") || !!cpf || novaSenha !== null;
  const sair = () => void sairSeConfirmar(sujo, onClose);

  async function salvar() {
    if (cpf) {
      const m = motivoDoCpfInvalido(cpf);
      if (m) { setErroCpf(m); return; }
      if (!usuario.cpfMascarado || cpf) {
        const dup = errosDeDuplicidade(await conferirDuplicidade("", cpf, usuario.id));
        if (dup.cpf) { setErroCpf(dup.cpf); return; }
      }
    }
    if (liberar && !grupoId) { toast("Escolha o grupo de permissão para liberar o acesso.", "warning"); return; }
    if (novaSenha !== null && motivoDaSenhaInvalida(novaSenha)) return;
    setEnviando(true);
    try {
      await definirAcessoDoUsuario({
        usuarioId: usuario.id,
        grupoId: grupoId && grupoId !== usuario.grupoId ? grupoId : null,
        status: liberar ? "ativo" : undefined,
        nome: nome.trim() !== usuario.nome ? nome.trim() : null,
        setor: setor.trim() !== usuario.setor ? setor.trim() : null,
        cargo: cargo.trim() !== usuario.cargo ? cargo.trim() : null,
        cpf: cpf || null,
      });
      if (novaSenha) await definirSenha(usuario.id, novaSenha);
      toast(novaSenha ? `Salvo. Nova senha provisória: ${novaSenha}` : "Usuário salvo.", "success");
      onSalvo();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Não foi possível salvar.", "danger");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Popup titulo={liberar ? "Liberar acesso" : "Editar usuário"} subtitulo={usuario.email} onClose={onClose} largura={560} sujo={sujo}
      rodape={<><Button variant="secondary" onClick={sair}>Cancelar</Button><Button onClick={() => void salvar()} disabled={enviando}>{enviando ? "Salvando…" : "Salvar"}</Button></>}>
      <div className="grid gap-3">
        <Field label="Nome" obrigatorio><Input value={nome} onChange={(e) => setNome(e.target.value)} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Setor"><CaixaCombinada valor={setor} opcoes={setores} onChange={setSetor} vazio="Nenhum setor com esse nome. Cadastre na aba Setores." /></Field>
          <Field label="Cargo/função"><CaixaCombinada valor={cargo} opcoes={funcoes} onChange={setCargo} vazio="Nenhuma função com esse nome. Cadastre na aba Funções." /></Field>
        </div>
        <Field label="Grupo de permissão" obrigatorio>
          <Select value={grupoId} onChange={(e) => setGrupoId(e.target.value)}>
            {!grupoId && <option value="">Escolha o grupo</option>}
            {usuario.grupoId && !opcoes.some((g) => g.id === usuario.grupoId) && <option value={usuario.grupoId}>(grupo atual)</option>}
            {opcoes.map((g) => <option key={g.id} value={g.id}>{g.nome}</option>)}
          </Select>
        </Field>
        <Field label={usuario.cpfMascarado ? `CPF (atual: ${usuario.cpfMascarado})` : "CPF (ainda não informado)"}>
          <Input inputMode="numeric" value={cpf} onChange={(e) => { setCpf(formatarCpf(e.target.value)); setErroCpf(""); }} placeholder={usuario.cpfMascarado ? "Alterar CPF" : "000.000.000-00"} />
          <Erro texto={erroCpf} />
        </Field>
        {novaSenha === null ? (
          <div><Button size="sm" variant="secondary" onClick={() => setNovaSenha(gerarSenha())}>Definir nova senha</Button></div>
        ) : (
          <Field label="Nova senha (provisória)"><CampoSenha senha={novaSenha} setSenha={setNovaSenha} /></Field>
        )}
      </div>
    </Popup>
  );
}

function DetalhesUsuario({ usuario, grupo, onClose }: { usuario: UsuarioDoAcesso; grupo: string; onClose: () => void }) {
  const linha = (rotulo: string, valor: string) => (
    <div><div className="text-xs font-semibold text-muted-foreground">{rotulo}</div><div className="text-sm text-ink">{valor || "—"}</div></div>
  );
  return (
    <Popup titulo="Detalhes do usuário" subtitulo={usuario.nome} onClose={onClose} rodape={<Button onClick={onClose}>Fechar</Button>}>
      <div className="grid grid-cols-2 gap-3">
        {linha("E-mail", usuario.email)}
        {linha("CPF", usuario.cpfMascarado)}
        {linha("Grupo de permissão", grupo)}
        {linha("Status", ROTULO_STATUS[usuario.status])}
        {linha("Setor", usuario.setor)}
        {linha("Cargo/função", usuario.cargo)}
        {linha("Senha", usuario.senhaProvisoria ? "Provisória (ainda não trocada)" : "Definida pela pessoa")}
        {linha("Último acesso", usuario.ultimoAcesso ? dataHoraBR(usuario.ultimoAcesso) : "")}
      </div>
    </Popup>
  );
}

function GrupoPopup({ grupo, somenteLeitura, eu, onClose, onSalvo }: {
  grupo: GrupoAcesso | null; somenteLeitura: boolean; eu: { sistema: boolean; papel: string; permissoes: Permissao[] };
  onClose: () => void; onSalvo: () => void;
}) {
  const [nome, setNome] = useState(grupo?.nome ?? "");
  const [descricao, setDescricao] = useState(grupo?.descricao ?? "");
  const [ativo, setAtivo] = useState(grupo?.ativo ?? true);
  const [permissoes, setPermissoes] = useState<Permissao[]>(grupo?.permissoes ?? []);
  const [enviando, setEnviando] = useState(false);
  const alcanco = (tela: string, acao: string) => eu.sistema || podePermissao(eu.permissoes, tela, acao);
  const [fotoInicial] = useState(() => JSON.stringify({ nome: grupo?.nome ?? "", descricao: grupo?.descricao ?? "", ativo: grupo?.ativo ?? true, permissoes: grupo?.permissoes ?? [] }));
  const sujo = !somenteLeitura && JSON.stringify({ nome, descricao, ativo, permissoes }) !== fotoInicial;
  const sair = () => void sairSeConfirmar(sujo, onClose, { novo: !grupo });

  async function salvar() {
    setEnviando(true);
    try {
      await salvarGrupo({ id: grupo?.id, nome: nome.trim(), descricao: descricao.trim(), ativo, permissoes: permissoesValidas(permissoes) });
      toast("Grupo salvo.", "success");
      onSalvo();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Não foi possível salvar o grupo.", "danger");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Popup titulo={grupo ? (somenteLeitura ? grupo.nome : "Editar Grupo de Permissão") : "Novo Grupo de Permissão"} onClose={onClose} largura={880} sujo={sujo} novo={!grupo}
      rodape={somenteLeitura ? <Button onClick={onClose}>Fechar</Button> : <><Button variant="secondary" onClick={sair}>Cancelar</Button><Button onClick={() => void salvar()} disabled={enviando || nome.trim().length < 2}>{enviando ? "Salvando…" : "Salvar"}</Button></>}>
      <fieldset disabled={somenteLeitura} className="min-w-0 border-0 p-0 m-0">
        <Field label="Nome do grupo" obrigatorio><Input value={nome} onChange={(e) => setNome(e.target.value)} /></Field>
        <Field label="Descrição" className="mt-3"><Input value={descricao} onChange={(e) => setDescricao(e.target.value)} /></Field>
        {grupo && !grupo.sistema && (
          <label className="mt-3 flex items-center gap-2 text-sm"><Toggle checked={ativo} onChange={setAtivo} /> Grupo ativo</label>
        )}
        {grupo?.sistema ? (
          <p className="mt-4 text-sm text-ink-2">O Administrador de sistema libera tudo, inclusive Acessos e Logs. Não se renomeia, não se inativa e nunca fica sem usuário ativo.</p>
        ) : (
          <div className="mt-4 space-y-4">
            {CATALOGO.map((m) => (
              <MatrizDoModulo key={m.id} modulo={m} permissoes={permissoes} setPermissoes={setPermissoes} alcanco={alcanco} />
            ))}
          </div>
        )}
      </fieldset>
    </Popup>
  );
}

/* ------------------------------------------------------------------------------------------------ */

/** Nomes ativos do cadastro, em ordem; inclui o valor atual da pessoa mesmo que tenha sido inativado. */
function ativosNomes(itens: ItemCadastro[], atual?: string): string[] {
  const nomes = itens.filter((i) => i.ativo).map((i) => i.nome);
  return atual && !nomes.includes(atual) ? [...nomes, atual] : nomes;
}

const caixaMatriz = "w-[15px] h-[15px] accent-brand align-middle";

/**
 * Um módulo da matriz: tabela com a coluna "Funcionalidade", uma coluna por ação padrão que o
 * módulo usa (Ver, Criar, Editar, Inativar) e, embaixo de cada funcionalidade, as subfunções dela
 * como sub-linhas, com a caixa na coluna "Subfunção".
 */
function MatrizDoModulo({ modulo, permissoes, setPermissoes, alcanco }: {
  modulo: ModuloAcesso;
  permissoes: Permissao[];
  setPermissoes: (f: (p: Permissao[]) => Permissao[]) => void;
  alcanco: (tela: string, acao: string) => boolean;
}) {
  const [aberto, setAberto] = useState(() => moduloTemPermissao(permissoes, modulo.id));
  const colunas = ACOES_PADRAO.filter((a) => modulo.telas.some((t) => t.acoes.includes(a)));
  const temSub = modulo.telas.some((t) => t.extras?.length);

  const caixa = (tela: string, acao: string, rotulo: string) => {
    const marcado = podePermissao(permissoes, tela, acao);
    const fora = !alcanco(tela, acao);
    return (
      <input type="checkbox" className={`${caixaMatriz} ${fora ? "opacity-40" : ""}`} checked={marcado} disabled={fora && !marcado}
        aria-label={rotulo} title={fora ? "Você só pode conceder o que você mesmo tem." : rotulo}
        onChange={(e) => setPermissoes((p) => alternarAcao(p, tela, acao, e.target.checked))} />
    );
  };

  return (
    <div className="rounded-card border border-border overflow-hidden">
      <div className="flex items-center justify-between px-3 py-2 bg-muted/40">
        <div className="font-bold text-sm">{modulo.rotulo}</div>
        <label className="flex items-center gap-2 text-xs font-semibold text-ink-2">
          Acesso ao módulo
          <Toggle checked={aberto} onChange={(v) => { setAberto(v); if (!v) setPermissoes((p) => alternarModulo(p, modulo.id, false)); }} />
        </label>
      </div>
      {aberto && (
        <table className="w-full text-sm border-t border-border">
          <thead>
            <tr className="text-xs font-semibold text-muted-foreground">
              <th className="text-left font-bold px-3 py-2">Funcionalidade</th>
              {colunas.map((a) => <th key={a} className="w-[84px] text-center font-bold px-2 py-2">{ROTULO_ACAO[a]}</th>)}
              {temSub && <th className="w-[96px] text-center font-bold px-2 py-2">Subfunção</th>}
            </tr>
          </thead>
          <tbody>
            {modulo.telas.map((t) => (
              <Fragment key={t.chave}>
                <tr className="border-t border-border">
                  <td className="px-3 py-2 font-semibold text-ink">{t.rotulo}</td>
                  {colunas.map((a) => (
                    <td key={a} className="text-center px-2 py-2">
                      {t.acoes.includes(a) ? caixa(t.chave, a, `${t.rotulo} · ${ROTULO_ACAO[a]}`) : <span className="text-ink-3">—</span>}
                    </td>
                  ))}
                  {temSub && <td />}
                </tr>
                {(t.extras ?? []).map((x) => (
                  <tr key={x.chave} className="bg-muted/40">
                    <td className="pl-8 pr-3 py-1.5 text-ink-2"><span className="text-ink-3 mr-1.5">↳</span>{x.rotulo}</td>
                    {colunas.map((a) => <td key={a} />)}
                    <td className="text-center px-2 py-1.5">{caixa(t.chave, x.chave, `${t.rotulo} · ${x.rotulo}`)}</td>
                  </tr>
                ))}
              </Fragment>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

function ListaCadastro({ tipo, itens, usuarios, podeEditar, onAbrir, onAlterado }: {
  tipo: TipoCadastro; itens: ItemCadastro[]; usuarios: UsuarioDoAcesso[]; podeEditar: boolean;
  onAbrir: (tipo: TipoCadastro, item: ItemCadastro) => void; onAlterado: () => void;
}) {
  const rotulo = tipo === "setor" ? "Setor" : "Função";
  const quantos = useCallback((nome: string) => usuarios.filter((u) => (tipo === "setor" ? u.setor : u.cargo) === nome).length, [usuarios, tipo]);
  const nomeDaLista = tipo === "setor" ? "acessos.setores" : "acessos.funcoes";

  const colunas: ColunaDeLista[] = [
    { rotulo, chave: "nome", tipo: "texto" },
    { rotulo: "Usuários", chave: "usuarios", tipo: "numero" },
    { rotulo: "Status", chave: "status", tipo: "texto" },
    { rotulo: "Ações", classe: "text-right" },
  ];
  const valores: Record<string, (i: ItemCadastro) => ValorOrdenavel> = {
    nome: (i) => i.nome,
    usuarios: (i) => quantos(i.nome),
    status: (i) => (i.ativo ? "Ativo" : "Inativo"),
  };
  const desempate = (a: ItemCadastro, b: ItemCadastro) => a.nome.localeCompare(b.nome, "pt-BR") || a.id.localeCompare(b.id);
  const filtrosColuna = useFiltrosDeColunaGuardados(nomeDaLista, Object.keys(valores));
  const { ordem, ordenarPor } = useOrdenacaoGuardada(nomeDaLista, { chave: "nome", sentido: "asc" });
  const lista = ordenarPorColuna(filtrarPorColunas(itens, filtrosColuna.filtros, valores), colunas, ordem, valores, desempate);

  async function alternar(item: ItemCadastro) {
    const ok = await confirmar({
      titulo: item.ativo ? `Inativar "${item.nome}"?` : `Ativar "${item.nome}"?`,
      mensagem: item.ativo
        ? "Deixa de aparecer na lista do cadastro de usuário. Quem já está nele continua com o nome gravado."
        : "Volta a aparecer na lista do cadastro de usuário.",
      confirmarTexto: item.ativo ? "Inativar" : "Ativar",
      tom: item.ativo ? "danger" : "primary",
    });
    if (!ok) return;
    try {
      await salvarItemCadastro(tipo, { id: item.id, nome: item.nome, ativo: !item.ativo });
      toast(item.ativo ? "Inativado." : "Ativado.", "success");
      onAlterado();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Não foi possível alterar.", "danger");
    }
  }

  const plural = tipo === "setor" ? "setor(es)" : "função(ões)";
  return (
    <>
      <div className="border-b border-border-soft">
        <BarraFiltros contagem={`${lista.length} ${plural}`} filtrosDeColuna={filtrosColuna.ativos} onLimpar={filtrosColuna.limpar} />
      </div>
      {lista.length === 0 ? (
        itens.length === 0 ? (
          <EstadoVazio semCartao icone={Users} titulo={tipo === "setor" ? "Nenhum setor cadastrado." : "Nenhuma função cadastrada."} />
        ) : (
          <EstadoVazio
            semCartao
            icone={Search}
            titulo={tipo === "setor" ? "Nenhum setor encontrado." : "Nenhuma função encontrada."}
            descricao="Nada com esses filtros."
            acao={<Button variant="secondary" onClick={filtrosColuna.limpar}>Limpar filtros</Button>}
          />
        )
      ) : (
        <Table>
          <CabecalhoDeColuna
            colunas={colunas}
            ordem={ordem}
            onOrdenar={ordenarPor}
            itens={itens}
            valoresFiltro={valores}
            filtros={filtrosColuna.filtros}
            onFiltros={filtrosColuna.setFiltros}
            className={GRUDE_LISTA}
          />
          <tbody>
            {lista.map((i) => (
              <Tr key={i.id}>
                <Td className="font-semibold text-ink">{i.nome}</Td>
                <Td className="text-xs">{quantos(i.nome)}</Td>
                <Td><Badge tom={i.ativo ? "success" : "neutral"}>{i.ativo ? "Ativo" : "Inativo"}</Badge></Td>
                <Td align="right">
                  {podeEditar && (
                    <div className="flex items-center justify-end gap-1">
                      <button type="button" title="Editar" className="rounded-btn p-1.5 text-ink-3 hover:bg-muted hover:text-ink" onClick={() => onAbrir(tipo, i)}>
                        <IcPencil width={16} height={16} />
                      </button>
                      <Button size="sm" variant="secondary" onClick={() => void alternar(i)}>{i.ativo ? "Inativar" : "Ativar"}</Button>
                    </div>
                  )}
                </Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      )}
    </>
  );
}

function ItemCadastroPopup({ tipo, item, onClose, onSalvo }: {
  tipo: TipoCadastro; item: ItemCadastro | null; onClose: () => void; onSalvo: () => void;
}) {
  const [nome, setNome] = useState(item?.nome ?? "");
  const [enviando, setEnviando] = useState(false);
  const sujo = nome !== (item?.nome ?? "");
  const sair = () => void sairSeConfirmar(sujo, onClose, { novo: !item });
  const titulo = item ? (tipo === "setor" ? "Editar setor" : "Editar função") : tipo === "setor" ? "Novo setor" : "Nova função";

  async function salvar() {
    setEnviando(true);
    try {
      await salvarItemCadastro(tipo, { id: item?.id, nome });
      toast("Salvo.", "success");
      onSalvo();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Não foi possível salvar.", "danger");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Popup titulo={titulo} onClose={onClose} largura={440} sujo={sujo} novo={!item}
      rodape={<><Button variant="secondary" onClick={sair}>Cancelar</Button><Button onClick={() => void salvar()} disabled={enviando || nome.trim().length < 2}>{enviando ? "Salvando…" : "Salvar"}</Button></>}>
      <Field label="Nome" obrigatorio>
        <Input value={nome} onChange={(e) => setNome(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && nome.trim().length >= 2) void salvar(); }} autoFocus />
      </Field>
      {item && <p className="mt-2 text-xs text-ink-3">Renomear leva o novo nome a todos os usuários que já estão neste {tipo === "setor" ? "setor" : "cargo"}.</p>}
    </Popup>
  );
}
