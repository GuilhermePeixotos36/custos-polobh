import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { EnderecoCampos } from "@/components/EnderecoCampos";
import { textoDoQueFalta, validarEndereco } from "@/domain/endereco";
import { LegendaProjeto } from "@/components/layout/LegendaProjeto";
import { PageShell } from "@/components/layout/AppLayout";
import { BarraProjeto } from "@/components/layout/BarraSecao";
import {
  Card,
  CardTitle,
  Badge,
  Button,
  Field,
  Input,
  Textarea,
  NumberInput,
  CurrencyInput,
  Select,
  CarregandoTela,
  GRUDE_CABECALHO,
} from "@/components/ui";
import { IcCopy, IcEye, IcSearch, IcBack } from "@/components/icons";
import { repo } from "@/data";
import { useAsync } from "@/hooks/useAsync";
import { useResponsaveis } from "@/hooks/useResponsaveis";
import {
  calcularTotais,
  gastoPorLinhaViaOSs,
  numeroEc,
  tituloEc,
  producaoZerada,
  honorariosPadrao,
  encargosPadrao,
  limitarPercentual,
  rotuloTaxa,
  ROTULO_HONORARIOS_PADRAO,
  ROTULO_ENCARGOS_PADRAO,
  versaoOs,
  numeroOs,
} from "@/domain/calc";
import { motivoBloqueioEc, situacaoEc, ROTULO_SITUACAO_EC, TOM_SITUACAO_EC } from "@/domain/ec";
import { projetoInfoVazio } from "@/domain/projeto";
import { gerarRentabilidadeExcel } from "@/lib/excel";
import { gerarNovaVersaoEc } from "@/lib/novaVersaoEc";
import { revisarEc, type RevisaoEc } from "@/domain/revisaoEc";
import { RevisaoEcModal } from "@/components/RevisaoEcModal";
import { consultarCnpj } from "@/lib/cnpj";
import { AVISO_ORIGEM, buscarPorDocumento, ieDaBusca, useAoCompletarDocumento } from "@/lib/buscaPorDocumento";
import {
  avisarFalhaRevisao, lembrarRevisados, pendentesDeRevisao, revisarPendentes, somenteMaiusculas,
} from "@/lib/revisaoInterativa";
import { aplicarNaEc, camposDaEc } from "@/domain/revisaoTexto";
import { chaveDocumento } from "@/domain/travaEdicao";
import { useTravaEdicao } from "@/hooks/useTravaEdicao";
import { AvisoTravaEdicao } from "@/components/AvisoTravaEdicao";
import { useAuth } from "@/store/auth";
import { RentabilidadeItens } from "@/components/RentabilidadeItens";
import { EcGrupos } from "@/components/EcGrupos";
import { NavegadorPendencias } from "@/components/NavegadorPendencias";
import { ObservacoesGeraisEc } from "@/components/ObservacoesGeraisEc";
import { pendenciasDaTela } from "@/domain/pendencias";
import { comPerfilPeloDocumento, contatoDeTexto, mesclarContatos, semVazios } from "@/domain/fornecedor";
import { useMinhasPendencias, usePendencias } from "@/store/pendencias";
import { planoOsAoSalvarEc } from "@/domain/osAoSalvarEc";
import { osEmDiaComAEc } from "@/domain/osAcompanhaEc";
import { mesmoConteudo } from "@/lib/mesmoConteudo";
import { comDadosAtuaisDoProjeto } from "@/lib/projetoAoVivo";
import { confirmar } from "@/store/confirm";
import { useSugestoes } from "@/hooks/useSugestoes";
import { EcSubGuias, type SubGuiaEc } from "@/components/EcSubGuias";
import { flags } from "@/lib/flags";
import { toast } from "@/store/toast";
import { useUnsavedGuard } from "@/hooks/useUnsavedGuard";
import { podeDescartar } from "@/lib/cancelarEdicao";
import { brl, cx, maskCpfCnpjInput, onlyDigits } from "@/lib/format";
import type {
  Cliente,
  ContatoFornecedor,
  Ec,
  EcLinha,
  Fornecedor,
  ModalidadeProjeto,
  ProjetoInfo,
  TaxaConfig,
  Os,
} from "@/data/types";
import type { EcTotais } from "@/domain/calc";

/** Monta um Fornecedor completo a partir dos campos conhecidos (resto vazio). */
const fornecedorNovo = (p: Partial<Fornecedor>): Fornecedor =>
  comPerfilPeloDocumento<Fornecedor>({
  id: "",
  razaoSocial: "",
  nomeFantasia: "",
  cnpj: "",
  perfilTributario: "",
  endereco: "",
  inscricaoEstadual: "",
  inscricaoMunicipal: "",
  dadosBancarios: { tipoConta: "", banco: "", agencia: "", conta: "", chavePix: "" },
  representante: "",
  telefone: "",
  email: "",
  cnaes: [],
  contatos: [],
  ...p,
  });

const clienteVazio = (): Cliente => ({
  id: "",
  apelido: "",
  nome: "",
  razaoSocial: "",
  endereco: "",
  cnpjCpf: "",
  inscricaoEstadual: "",
  inscricaoMunicipal: "",
  representante: { nome: "", cargo: "", telefones: "", email: "" },
});

const projetoVazio = projetoInfoVazio;

export function EcForm() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const editando = Boolean(id);
  const { data: existente } = useAsync(() => (id ? repo.ecs.obter(id) : Promise.resolve(undefined)), [id]);

  const pode = useAuth((s) => s.pode);
  const podeEditar = pode("ecs.editar");
  const verFinanceiro = useAuth((s) => s.pode("financeiro"));
  /** A margem tem dono próprio desde 15/09/2026 — ver `PERMISSOES_ESPECIAIS`. */
  const verRentabilidade = useAuth((s) => s.pode("rentabilidade"));
  const [ec, setEc] = useState<Ec | null>(null);
  const [baseline, setBaseline] = useState("");
  /** O comparativo aberto pelo botão Revisar. `null` = fechado. */
  const [revisao, setRevisao] = useState<RevisaoEc | null>(null);
  const [cnpjLoading, setCnpjLoading] = useState(false);
  const [cnpjMsg, setCnpjMsg] = useState("");
  const [salvando, setSalvando] = useState(false);
  /** Tentou salvar com o endereço do cliente incompleto: os campos que faltam ficam contornados. */
  const [tentouSalvar, setTentouSalvar] = useState(false);
  /** "Revisar" em andamento (a IA leva alguns segundos). */
  const [revisando, setRevisando] = useState(false);
  /** Textos já revisados nesta edição (id → texto final): o "Salvar" não pergunta de novo. */
  const [jaRevisados, setJaRevisados] = useState<Map<string, string>>(() => new Map());
  const [mostrarSalvo, setMostrarSalvo] = useState(false);
  /** "Salvar na pasta" em andamento: o passo que está acontecendo. */
  const [enviandoPasta, setEnviandoPasta] = useState<string | null>(null);
  const [subaba, setSubaba] = useState<SubGuiaEc>("ec");
  // Fornecedores registrados — alimentam a lista suspensa por CNPJ na tabela de custos.
  const { data: fornData, reload: reloadForn } = useAsync(() => repo.fornecedores.listar(), []);
  const fornecedores = fornData ?? [];
  // Usuários do sistema — para atribuir observações dos itens.
  const { data: usuariosData } = useAsync(() => repo.auth.usuarios(), []);
  const usuarios = (usuariosData ?? []).map((u) => u.nome).filter(Boolean);
  const produtoresResponsaveis = useResponsaveis(usuariosData);
  // OS's desta EC — alimentam automaticamente o "Gasto" da rentabilidade por item.
  const { data: ossData } = useAsync(() => (id ? repo.oss.porEc(id) : Promise.resolve([])), [id]);
  const { itens: minhasPendencias } = useMinhasPendencias();
  // Valores já usados nestes campos em outras ECs (ver `domain/sugestoes`).
  const sugestoes = useSugestoes();

  // inicia o formulário e registra a "foto" base para detectar alterações
  const iniciar = (e: Ec) => {
    setEc(e);
    setBaseline(JSON.stringify(e));
  };

  useEffect(() => {
    if (editando) {
      if (existente) iniciar(structuredClone(existente));
    } else if (!ec) {
      const agora = new Date().toISOString();
      const projetoId = params.get("projeto") ?? "";
      const template = (params.get("template") ?? "") as Ec["template"];
      // A EC nasce EM BRANCO (09/10/2026): os grupos e itens padrão da
      // modalidade ficam como opções em "Adicionar grupo / item".
      const linhasIniciais: EcLinha[] = [];
      const montar = (cliente: Cliente, projeto: ReturnType<typeof projetoVazio>) =>
        iniciar({
          id: "",
          numero: numeroEc(cliente.nome || "Novo Cliente", projeto.titulo || "Novo Projeto", 1),
          slugPublico: "",
          observacoes: [],
          projetoId,
          template,
          versao: 1,
          // EC nova nasce NO AR — é a estimativa que passa a valer no projeto, e
          // a que estava lá vai para o arquivo (ver `domain/ec`). São dois
          // estados: o que não está no ar não se edita, então não faria sentido
          // criar uma EC já arquivada.
          status: "Ativa",
          ativa: true,
          clienteId: "",
          cliente,
          projeto,
          linhas: linhasIniciais,
          producao: producaoZerada(),
          honorarios: honorariosPadrao(),
          encargos: encargosPadrao(),
          responsavel: projeto.produtoraResponsavel || "",
          validadeDias: 30,
          criadoEm: agora,
          atualizadoEm: agora,
        });
      // Nova EC dentro de um Projeto: herda Cliente + infos do projeto.
      if (projetoId) {
        repo.projetos.obter(projetoId).then((pr) =>
          montar(pr?.cliente ?? clienteVazio(), pr?.info ?? projetoVazio())
        );
      } else {
        montar(clienteVazio(), projetoVazio());
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [existente, editando]);

  const t = useMemo(
    () => (ec ? calcularTotais(ec.linhas, ec.producao, ec.honorarios, ec.encargos) : null),
    [ec]
  );
  const gastoPorLinha = useMemo(
    () => (ec ? gastoPorLinhaViaOSs(ec.linhas, ossData ?? []) : {}),
    [ec, ossData]
  );
  // Pendências que se resolvem NESTA tela: as observações dos itens e os status
  // a emitir. O que a EC contabiliza mas mora na OS fica de fora — a pílula anda
  // em roda e não pode sair da tela no meio da volta (ver `pendenciasDaTela`).
  const pendenciasDaEc = useMemo(
    () => pendenciasDaTela(minhasPendencias, { ecId: id ?? "" }),
    [minhasPendencias, id]
  );
  /** Quantas pendências o usuário tem em cada linha — vira o badge do item. */
  const pendenciasPorLinha = useMemo(() => {
    const mapa: Record<string, number> = {};
    for (const p of pendenciasDaEc) {
      if (p.ancora) mapa[p.ancora] = (mapa[p.ancora] ?? 0) + 1;
    }
    return mapa;
  }, [pendenciasDaEc]);

  // A modalidade vale a de HOJE do projeto, e não a do dia em que a EC nasceu:
  // trocar Cultural por Corporativo tem de trocar também o modelo oferecido.
  const { data: projetoDaEc } = useAsync(
    () => (ec?.projetoId ? repo.projetos.obter(ec.projetoId) : Promise.resolve(undefined)),
    [ec?.projetoId]
  );
  const modalidadeAtual = (projetoDaEc?.info.modalidade || ec?.projeto.modalidade || ec?.template || "") as ModalidadeProjeto;

  const sujo = !!ec && baseline !== "" && JSON.stringify(ec) !== baseline;
  const guarda = useUnsavedGuard(sujo);

  /**
   * TRAVA DE PRESENÇA (25/09/2026). A tela da EC é o formulário inteiro: abrir
   * já é editar. Por isso a posse é tomada na abertura, e quem chegar depois vê
   * o aviso em vez do formulário.
   *
   * Fica ANTES do "Carregando…" abaixo: hook depois de um retorno antecipado
   * muda a quantidade de hooks entre a primeira renderização e a seguinte, e o
   * React derruba a tela ("Rendered more hooks…") no instante em que a EC chega.
   */
  const trava = useTravaEdicao(id ? chaveDocumento("ec", id) : "", editando);

  /**
   * EC SEM PROJETO: o cliente pelo CPF/CNPJ, sozinho (18/11/2026) — o cadastro
   * de clientes primeiro, a Receita depois, assim que o documento fica completo.
   * Também antes do "Carregando…", pela mesma regra dos hooks.
   */
  const formularioAberto = !!ec && !(editando && (!!motivoBloqueioEc(ec) || trava.travado));
  useAoCompletarDocumento(ec?.cliente.cnpjCpf ?? "", formularioAberto && !ec?.projetoId, () => void consultar());

  if (!ec || !t) {
    return <PageShell title="Carregando…">{null}</PageShell>;
  }

  // Trava de edição: edita-se a EC que está NO AR (ver `domain/ec`). A arquivada
  // fica preservada — para mexer nela, traga-a de volta ou copie para uma versão
  // nova.
  const bloqueio = motivoBloqueioEc(ec);
  if (editando && bloqueio) {
    return (
      <PageShell title="Edição bloqueada">
        <Card>
          <CardTitle>Esta EC não pode mais ser editada</CardTitle>
          <p className="mt-2 text-sm text-ink-2">
            A EC <b>{tituloEc(ec)}</b> {bloqueio}. O arquivo fica preservado — para
            alterar algo, abra o detalhe e escolha: <b>Tornar EC ativa</b>, que a traz de volta ao
            ar, ou <b>Gerar nova versão</b> (02, 03…), que copia esta para uma versão nova e
            arquiva a que estiver valendo.
          </p>
          <div className="mt-4 flex gap-2">
            <Button size="sm" onClick={() => navigate(`/estimativas/${ec.id}`)}>Ver EC / gerar nova versão</Button>
          </div>
        </Card>
      </PageShell>
    );
  }

  /*
   * Outra pessoa está com esta EC. A tela inteira é o formulário, então não há
   * "modo leitura" para onde cair: o que se mostra é o aviso, com o caminho de
   * volta e — se a posse já caducou — o botão de assumir.
   */
  if (editando && trava.travado) {
    return (
      <PageShell title="EC em edição por outra pessoa">
        <AvisoTravaEdicao trava={trava} />
        <Card>
          <CardTitle>Espere um instante</CardTitle>
          <p className="mt-2 text-sm text-ink-2">
            Duas pessoas editando a mesma EC ao mesmo tempo é como o trabalho de uma some: quem
            salva por último grava por cima. Por isso o sistema segura a vez.
          </p>
          <p className="mt-2 text-sm text-ink-2">
            Assim que a outra pessoa fechar a EC, ela libera sozinha. Se o computador dela tiver
            sido desligado no meio, a vez também cai sozinha em pouco mais de um minuto.
          </p>
          <div className="mt-4 flex gap-2">
            <Button size="sm" variant="secondary" onClick={() => navigate(`/estimativas/${ec.id}`)}>
              Ver a EC (sem editar)
            </Button>
            <Button size="sm" onClick={trava.tentarDeNovo}>Tentar de novo</Button>
          </div>
        </Card>
      </PageShell>
    );
  }

  const upd = (patch: Partial<Ec>) => setEc((e) => (e ? { ...e, ...patch } : e));
  const updCli = (patch: Partial<Cliente>) =>
    setEc((e) => (e ? { ...e, cliente: { ...e.cliente, ...patch } } : e));
  const updProj = (patch: Partial<ProjetoInfo>) =>
    setEc((e) => (e ? { ...e, projeto: { ...e.projeto, ...patch } } : e));

  const numero = numeroEc(ec.cliente.nome || "Cliente", ec.projeto.titulo || "Projeto", ec.versao);
  const temProjeto = Boolean(ec.projetoId);

  /** Valida o CNPJ na Receita e registra o fornecedor no sistema (chamado pela tabela de custos). */
  async function validarFornecedor(cnpj: string): Promise<string | null> {
    try {
      // A validação agora também roda sozinha (18/11/2026), e pode chegar antes
      // de a lista de fornecedores carregar: quem já está no cadastro não é
      // registrado de novo.
      const existente = await repo.fornecedores.porCnpj(cnpj).catch(() => undefined);
      if (existente) {
        await reloadForn();
        return existente.nomeFantasia || existente.razaoSocial || null;
      }
      const d = await consultarCnpj(cnpj);
      await repo.fornecedores.salvar(fornecedorNovo({ cnpj: d.cnpj, razaoSocial: d.razaoSocial, nomeFantasia: d.nomeFantasia, endereco: d.endereco, perfilTributario: d.perfilTributario, telefone: d.telefone, email: d.email, inscricaoEstadual: d.inscricaoEstadual || "Isenta", inscricaoMunicipal: d.inscricaoMunicipal, cnaes: d.cnaes }));
      await reloadForn();
      const nome = d.nomeFantasia || d.razaoSocial;
      toast(`Fornecedor ${nome} registrado no sistema.`, "success");
      return nome;
    } catch (e) {
      toast((e as Error).message, "danger");
      return null;
    }
  }

  /**
   * Ao salvar a EC, garante o cadastro de cada fornecedor citado e acumula os
   * contatos.
   *
   * O campo da EC é uma linha de texto solta ("Maria (31) 99999-0000"), então
   * ela é separada em nome/telefone/e-mail antes de entrar na agenda do
   * fornecedor — e um contato de mesmo nome COMPLETA o que já existe em vez de
   * virar uma segunda Maria (ver `mesclarContatos`).
   */
  async function acumularFornecedores(linhas: EcLinha[]) {
    const porCnpj = new Map<string, { cnpjRaw: string; razao: string; contatos: ContatoFornecedor[] }>();
    for (const l of linhas) {
      const d = onlyDigits(l.fornecedorCnpj);
      // CPF entra também: pessoa física vira fornecedor cadastrado como as demais.
      if (d.length !== 14 && d.length !== 11) continue;
      if (!porCnpj.has(d)) porCnpj.set(d, { cnpjRaw: l.fornecedorCnpj, razao: l.fornecedorRazao, contatos: [] });
      const e = porCnpj.get(d)!;
      if (!e.razao && l.fornecedorRazao) e.razao = l.fornecedorRazao;
      const c = contatoDeTexto(l.fornecedorContato);
      if (c) e.contatos = mesclarContatos(e.contatos, [c]);
    }
    // Em paralelo: um fornecedor não depende do outro.
    await Promise.all(
      [...porCnpj].map(async ([digits, info]) => {
        const existente = fornecedores.find((f) => onlyDigits(f.cnpj) === digits);
        if (existente) {
          const atuais = existente.contatos ?? [];
          const juntos = mesclarContatos(atuais, info.contatos);
          // Só grava se mudou de fato: sem isto, salvar a mesma EC duas vezes
          // reescreveria todos os fornecedores dela sem nenhum motivo.
          if (!mesmoConteudo(juntos, atuais)) {
            await repo.fornecedores.salvar({ ...existente, contatos: juntos });
          }
        } else {
          await repo.fornecedores.salvar(fornecedorNovo({ cnpj: info.cnpjRaw, razaoSocial: info.razao, contatos: info.contatos }));
        }
      })
    );
  }

  async function consultar() {
    setCnpjMsg("");
    setCnpjLoading(true);
    try {
      // O cadastro de clientes primeiro (18/11/2026): é a memória da casa.
      const digitos = onlyDigits(ec!.cliente.cnpjCpf);
      const d = await buscarPorDocumento(digitos, { clientes: true });
      if (!d) {
        setCnpjMsg("Documento sem cadastro: preencha os dados do cliente.");
        return;
      }
      // Valor vazio na fonte não apaga o que está na tela; e a resposta que
      // chega depois de o documento mudar de novo é descartada.
      setEc((e) =>
        e && onlyDigits(e.cliente.cnpjCpf) === digitos
          ? {
              ...e,
              cliente: {
                ...e.cliente,
                ...semVazios({
                  nome: d.nomeFantasia || d.razaoSocial,
                  razaoSocial: d.razaoSocial,
                  endereco: d.endereco,
                  inscricaoMunicipal: d.inscricaoMunicipal,
                }),
                inscricaoEstadual: ieDaBusca(d, e.cliente.inscricaoEstadual),
              },
            }
          : e,
      );
      setCnpjMsg(AVISO_ORIGEM[d.origem]);
    } catch (e) {
      setCnpjMsg((e as Error).message);
    } finally {
      setCnpjLoading(false);
    }
  }

  /**
   * Revisar: manda à IA SÓ os textos alterados ainda não revisados (28/10/2026;
   * antes só padronizava maiúsculas) e ABRE O COMPARATIVO do que muda ao salvar.
   *
   * A ordem importa: a revisão acontece primeiro, e o comparativo já mostra o
   * texto corrigido. Ao contrário, a pessoa conferiria uma coisa e gravaria
   * outra — as correções entrariam depois da conferência, sem passar por olho
   * nenhum.
   */
  async function revisar() {
    if (!ec) return;
    // O comparativo é contra a última versão GRAVADA, que é o que a baseline
    // guarda desde o carregamento da tela.
    const gravada = baseline ? (JSON.parse(baseline) as Ec) : null;
    const pendentes = pendentesDeRevisao(camposDaEc(ec.linhas), camposDaEc(gravada?.linhas ?? []), jaRevisados);
    setRevisando(true);
    const { textos, falhou } = await revisarPendentes(pendentes);
    setRevisando(false);
    const corrigida = { ...ec, linhas: aplicarNaEc(ec.linhas, textos) };
    setEc(corrigida);
    if (falhou) await avisarFalhaRevisao();
    else setJaRevisados(lembrarRevisados(jaRevisados, pendentes, textos));
    setRevisao(revisarEc(gravada, corrigida));
  }

  /**
   * SALVAR: só grava (06/11/2026). Sem revisão por IA, sem versão nova e sem
   * Dropbox — isso tudo é do botão "Salvar na pasta" (ver `lib/salvarEcNaPasta`).
   * Os textos ainda não revisados recebem só a regra de maiúsculas da casa.
   * Ao concluir, o botão mostra "Salvo" por um instante e a pessoa vai para a
   * visualização da EC (a não ser que `navegar` seja false).
   */
  /**
   * Leva às OS o que a gravação da EC decidiu (ver `planoOsAoSalvarEc`).
   *
   * A EC já está salva quando isto roda. As OS são relidas — a foto que a tela
   * tinha é de quando a EC abriu —, e uma falha aqui não desfaz a EC: avisa
   * qual OS ficou para trás, para a pessoa resolver nela.
   */
  async function aplicarPlanoNasOs(salvo: Ec, plano: { arquivar: Os[]; novaVersao: Os[] }, linhasAntes: EcLinha[] | null) {
    // EC nova, ou EC sem OS nenhuma: não há o que levar.
    if (!linhasAntes || !(ossData ?? []).length) return;
    const existentes = new Set(salvo.linhas.map((l) => l.id));
    const atuais = await repo.oss.porEc(salvo.id);
    const falhas: string[] = [];
    let arquivadas = 0;
    let novas = 0;
    let atualizadas = 0;
    /** As que saem de cena nesta gravação — não são postas em dia. */
    const foraDeCena = new Set([...plano.arquivar, ...plano.novaVersao].map((o) => o.id));
    for (const alvo of plano.arquivar) {
      const o = atuais.find((x) => x.id === alvo.id);
      if (!o || o.status === "Arquivada") continue;
      try {
        await repo.oss.salvar({ ...o, ecLinhaIds: o.ecLinhaIds.filter((id) => existentes.has(id)), status: "Arquivada" });
        arquivadas += 1;
      } catch (e) {
        falhas.push(`${o.numero}: ${(e as Error).message}`);
      }
    }
    if (plano.novaVersao.length) {
      const viva = await comDadosAtuaisDoProjeto(salvo);
      for (const alvo of plano.novaVersao) {
        const o = atuais.find((x) => x.id === alvo.id);
        if (!o || o.status === "Arquivada") continue;
        try {
          const ids = o.ecLinhaIds.filter((id) => existentes.has(id));
          const versao = versaoOs(atuais, salvo.id, o.fornecedor.cnpj, o.fornecedor.razaoSocial);
          const numeroNovo = numeroOs(viva, o.fornecedor, versao, undefined, ids);
          const nova = await repo.oss.gerarNovaVersao(o, { numero: numeroNovo, projeto: viva.projeto, cliente: viva.cliente });
          atuais.push(nova); // a próxima do mesmo fornecedor conta esta — e ela é posta em dia logo abaixo
          novas += 1;
        } catch (e) {
          falhas.push(`${o.numero}: ${(e as Error).message}`);
        }
      }
    }
    /*
     * A OS ATIVA ACOMPANHA A EC (ver `domain/osAcompanhaEc`): valores, descritivo
     * e título das OS ainda não emitidas são postos em dia agora, e não só
     * quando alguém as abrir. A nova versão que acabou de nascer entra aqui
     * também — ela é cópia da emitida e precisa receber o que mudou.
     */
    for (const o of atuais) {
      if (foraDeCena.has(o.id) || o.status !== "Ativa") continue;
      try {
        const base = { ...o, ecLinhaIds: o.ecLinhaIds.filter((id) => existentes.has(id)) };
        const emDia = osEmDiaComAEc(base, linhasAntes, salvo.linhas);
        if (emDia === base) continue;
        await repo.oss.salvar(emDia);
        if (!plano.novaVersao.some((x) => x.fornecedor?.cnpj === o.fornecedor?.cnpj && x.fornecedor?.razaoSocial === o.fornecedor?.razaoSocial)) atualizadas += 1;
      } catch (e) {
        falhas.push(`${o.numero}: ${(e as Error).message}`);
      }
    }
    if (arquivadas || novas || atualizadas) {
      const partes = [
        arquivadas ? `${arquivadas} OS ${arquivadas === 1 ? "arquivada" : "arquivadas"}` : "",
        novas ? `${novas} ${novas === 1 ? "nova versão de OS criada, ativa" : "novas versões de OS criadas, ativas"}, para revisar e emitir` : "",
        atualizadas ? `${atualizadas} OS ${atualizadas === 1 ? "ativa atualizada" : "ativas atualizadas"} com a EC` : "",
      ].filter(Boolean);
      toast(`${partes.join(" e ")}.`, "success");
      usePendencias.getState().carregar(true);
    }
    if (falhas.length) {
      toast(`A EC foi salva, mas não foi possível concluir nas OS: ${falhas.join("; ")}. Resolva na tela da OS.`, "danger");
    }
  }

  async function salvar(opcoes: { navegar?: boolean } = {}): Promise<Ec | null> {
    const navegar = opcoes.navegar ?? true;
    // O endereço do cliente, quando há, tem de estar completo (Marisa, 13/11/2026).
    // Só na EC avulsa: dentro de um Projeto o cliente é editado em Dados Gerais.
    if (!temProjeto && ec!.cliente.endereco.trim()) {
      const end = validarEndereco(ec!.cliente.endereco);
      if (!end.completo) {
        setTentouSalvar(true);
        toast(`Endereço do cliente incompleto. ${textoDoQueFalta(end.faltando)}`, "danger");
        return null;
      }
    }
    const gravada = baseline ? (JSON.parse(baseline) as Ec) : null;
    const pendentes = pendentesDeRevisao(camposDaEc(ec!.linhas), camposDaEc(gravada?.linhas ?? []), jaRevisados);
    /*
     * AS OS QUE ESTA GRAVAÇÃO ALCANÇA (27/11/2026) — ver `domain/osAoSalvarEc`.
     * O que vem de EXCLUSÃO de item já foi dito e aceito na hora de excluir. O
     * que vem de ALTERAÇÃO em item de OS já emitida é perguntado aqui: a OS
     * emitida é o documento que saiu, e só uma nova versão leva a mudança.
     */
    const planoOs = planoOsAoSalvarEc(gravada, ec!, ossData ?? []);
    let reemitirEditadas = false;
    if (planoOs.novaVersaoPorEdicao.length) {
      const lista = planoOs.novaVersaoPorEdicao
        .map(({ os, itens }) => `• “${os.numero}” — ${itens.join(", ")}`)
        .join("\n");
      const n = planoOs.novaVersaoPorEdicao.length;
      reemitirEditadas = await confirmar({
        titulo: n === 1 ? "A alteração alcança uma OS já emitida" : `A alteração alcança ${n} OS já emitidas`,
        mensagem:
          `${lista}\n\nGerar nova versão ${n === 1 ? "dessa OS" : "dessas OS"}? A emitida vai para o arquivo e a nova nasce ATIVA, ` +
          "com todo o preenchimento preservado e os dados novos da EC, para revisar e emitir de novo. " +
          "Sem isso, a OS emitida continua como saiu, diferente da EC.",
        confirmarTexto: n === 1 ? "Salvar e gerar nova versão da OS" : "Salvar e gerar novas versões",
        cancelarTexto: "Só salvar a EC",
      });
    }
    setSalvando(true);
    try {
      const linhas = pendentes.length ? aplicarNaEc(ec!.linhas, somenteMaiusculas(pendentes)) : ec!.linhas;
      const alvo: Ec = { ...ec!, linhas, numero };
      const salvo = await repo.ecs.salvar({
        ...alvo,
        responsavel: alvo.responsavel || alvo.projeto.produtoraResponsavel,
      });
      // A EC primeiro, as OS depois: se a EC não gravar, nenhuma OS é tocada.
      await aplicarPlanoNasOs(salvo, {
        arquivar: planoOs.arquivar,
        novaVersao: [...planoOs.novaVersaoPorExclusao, ...(reemitirEditadas ? planoOs.novaVersaoPorEdicao.map((x) => x.os) : [])],
      }, gravada?.linhas ?? null);
      // Versão que já está na pasta e acabou de mudar: o aviso diz o que vai
      // acontecer, para ninguém achar que a pasta foi atualizada.
      if (navegar && salvo.baixadaEm && verFinanceiro) {
        toast(`EC salva. A pasta do projeto continua com a versão (${String(salvo.versao).padStart(2, "0")}) como estava; use "Salvar na pasta" para levar estas alterações como a versão (${String(salvo.versao + 1).padStart(2, "0")}).`, "info");
      }
      setEc(salvo);
      // Registra/atualiza os fornecedores citados e acumula seus contatos — em
      // segundo plano: a EC já está gravada, e a pessoa não espera por isto.
      void acumularFornecedores(ec!.linhas).catch(() => {});
      setBaseline(JSON.stringify(salvo));
      setSalvando(false);
      if (navegar) {
        setJaRevisados(new Map());
        setMostrarSalvo(true);
        setTimeout(() => navigate(`/estimativas/${salvo.id}`), 250);
      }
      return salvo;
    } catch (e) {
      toast(`Erro ao salvar: ${(e as Error).message}`, "danger");
      setSalvando(false);
      return null;
    }
  }

  /** "Salvar na pasta": grava o que está em edição e leva a EC para o Dropbox do projeto. */
  async function salvarNaPasta() {
    if (!ec) return;
    const gravada = sujo || !/^[0-9a-f-]{36}$/i.test(ec.id) ? await salvar({ navegar: false }) : ec;
    if (!gravada) return;
    setEnviandoPasta("Salvando…");
    try {
      const { salvarEcNaPasta } = await import("@/lib/salvarEcNaPasta");
      const final = await salvarEcNaPasta(gravada, { jaRevisados, aoAndar: setEnviandoPasta });
      if (final) {
        setJaRevisados(new Map());
        guarda.liberar();
        navigate(`/estimativas/${final.id}`);
      }
    } finally {
      setEnviandoPasta(null);
    }
  }

  const rentabilidadeCard = verFinanceiro ? (
    <Card padded={false}>
      <div className="p-5"><CardTitle>Rentabilidade por item</CardTitle></div>
      <RentabilidadeItens
        ec={ec}
        gastoPorLinha={gastoPorLinha}
        podeEditar
        onCustosInternos={(custosInternos) => setEc((e) => (e ? { ...e, custosInternos } : e))}
        onExportar={() => void gerarRentabilidadeExcel(ec, gastoPorLinha)}
      />
    </Card>
  ) : null;

  const resumoCard = (
    <Card padded={false}>
      <div className="p-5 pb-3"><CardTitle>Resumo dos Custos</CardTitle></div>
      <ResumoCustos
        t={t}
        honorarios={ec.honorarios}
        encargos={ec.encargos}
        honorariosRotulo={ec.honorariosRotulo}
        encargosRotulo={ec.encargosRotulo}
        onHonorarios={(honorarios) => upd({ honorarios })}
        onEncargos={(encargos) => upd({ encargos })}
        onHonorariosRotulo={(honorariosRotulo) => upd({ honorariosRotulo })}
        onEncargosRotulo={(encargosRotulo) => upd({ encargosRotulo })}
      />
    </Card>
  );

  const voltarUrl = ec.projetoId ? `/projetos/${ec.projetoId}?aba=ec` : "/projetos";
  // Mesma leitura do EcDetail e da lista do projeto (ver `domain/ec`): ou a EC
  // está no ar ("Ativa"), ou está no arquivo ("Arquivada").
  const situacao = situacaoEc(ec);
  const statusBadge = <Badge tom={TOM_SITUACAO_EC[situacao]}>{ROTULO_SITUACAO_EC[situacao]}</Badge>;

  return (
    <PageShell
      title={tituloEc({ ...ec, numero })}
      titleAdornment={statusBadge}
      legenda={<LegendaProjeto info={ec.projeto} projetoId={ec.projetoId} />}
      // As ações grudam junto com o título (ver PageShell): em EC longa, elas
      // continuam à mão enquanto se rola a lista de itens.
      acoes={
        <>
          <button onClick={() => navigate(voltarUrl)} className="inline-flex items-center gap-1.5 text-sm text-ink-2 hover:text-ink font-semibold shrink-0">
            <IcBack width={16} height={16} /> Voltar ao projeto
          </button>
          {/* A BARRA DA EDIÇÃO é a mesma do modo leitura (ver EcDetail), com
              "Editar EC" trocado pelo par Revisar + Salvar — um botão para cada
              função. "Revisar" mostra o que mudou antes de gravar. As ações que
              partem da EC GRAVADA (nova versão, PDF) ficam à mão. Emitir OS NÃO
              está aqui: a emissão é só da EC já salva (29/09/2026). */}
          <div className="flex gap-2 flex-wrap">
            {/* CANCELAR EDIÇÃO (28/10/2026): volta à EC salva (ou ao projeto, se
                ela ainda não existe), perguntando antes se há algo digitado. */}
            <Button
              variant="text"
              size="sm"
              disabled={salvando}
              onClick={async () => {
                if (!(await podeDescartar(sujo))) return;
                guarda.liberar();
                navigate(id ? `/estimativas/${id}` : voltarUrl);
              }}
            >
              Cancelar edição
            </Button>
            <Button variant="secondary" size="sm" onClick={() => void revisar()} disabled={salvando || revisando} title="Corrige a ortografia dos textos alterados (IA) e mostra o que muda ao salvar">
              {revisando ? "Revisando…" : "Revisar"}
            </Button>
            <Button size="sm" onClick={() => void salvar()} disabled={salvando || mostrarSalvo}>
              {salvando ? "Salvando…" : mostrarSalvo ? "Salvo" : "Salvar"}
            </Button>
            {/* SALVAR NA PASTA (06/11/2026): oferece a revisão, cria a versão
                seguinte se a da pasta já mudou e envia o Excel ao Dropbox.
                Só para quem VÊ os valores (11/11/2026): para os outros o banco
                devolve os valores Pólobh e Cliente vazios, e a planilha iria
                para a pasta zerada — e a pasta nunca substitui um arquivo. */}
            {podeEditar && verFinanceiro && (
              <Button
                variant="secondary"
                size="sm"
                disabled={salvando || revisando || !!enviandoPasta}
                onClick={() => void salvarNaPasta()}
                title="Revisa os textos, salva e envia as duas planilhas da EC (Completa e Financeiro) para a pasta Dropbox do projeto. Se a versão da pasta já mudou, cria a versão seguinte."
              >
                Salvar na pasta
              </Button>
            )}
            {salvando && <CarregandoTela texto="Salvando…" />}
            {revisando && <CarregandoTela texto="Revisando os textos…" />}
            {enviandoPasta && <CarregandoTela texto={enviandoPasta} />}
            {!!ec.id && podeEditar && (
              <Button variant="secondary" size="sm" icon={<IcCopy width={16} height={16} />}
                onClick={async () => {
                  const nova = await gerarNovaVersaoEc(ec, { alteracoesNaoSalvas: sujo });
                  if (nova) navigate(`/estimativas/${nova.id}/editar`);
                }}>
                Gerar Nova Versão EC
              </Button>
            )}
            {/* Sem "baixar Excel" (11/11/2026, pedido da Marisa): as duas planilhas
                da EC vão juntas para a pasta do projeto pelo "Salvar na pasta". */}
            {!!ec.id && (
              <Button variant="secondary" size="sm" icon={<IcEye width={16} height={16} />} onClick={() => navigate(`/estimativas/${ec.id}/imprimir`)}>
                EC PDF
              </Button>
            )}
          </div>
        </>
      }
      // Grudam com o cabeçalho: trocar de subaba no meio da lista de itens não
      // pode obrigar a voltar ao topo.
      // O segundo cabeçalho do projeto por cima das vistas da EC — ver EcDetail.
      subabas={
        <>
          {ec.projetoId && <BarraProjeto projetoId={ec.projetoId} atual="ec" />}
          <EcSubGuias atual={subaba} onChange={setSubaba} temResumo={verFinanceiro} temRentabilidade={verRentabilidade} />
        </>
      }
    >
      {/* Pílula flutuante que salta entre as pendências desta EC. */}
      {subaba === "ec" && <NavegadorPendencias pendencias={pendenciasDaEc} />}

      {/* A conversa geral grava sozinha, fora do formulário — por isso só
          aparece depois que a EC existe, quando já há onde gravar. Fica no alto
          de todas as vistas (custos, resumo, rentabilidade), como conversa única. */}
      {!!ec.id && (
        <div className="mb-4">
          <ObservacoesGeraisEc ecId={ec.id} observacoes={ec.observacoes ?? []} usuarios={usuarios} />
        </div>
      )}

      {verFinanceiro && subaba === "resumo" && <div className="space-y-4">{resumoCard}</div>}
      {verRentabilidade && subaba === "rentabilidade" && <div className="space-y-4">{rentabilidadeCard}</div>}

      {subaba === "ec" && (
      <div className="space-y-4">
        {/* Cliente e Projeto só aparecem em EC avulsa; dentro de um Projeto os dados
            ficam na aba "Dados Gerais" e não são reeditados aqui. */}
        {!temProjeto && (
        <>
        {/* Cliente */}
        <Card>
          <CardTitle action={
            <Button variant="soft" size="sm" icon={<IcSearch width={15} height={15} />} onClick={consultar} disabled={cnpjLoading || !flags.consultaCnpj}>
              {cnpjLoading ? "Consultando…" : "Consultar CNPJ"}
            </Button>
          }>Cliente</CardTitle>
          {cnpjMsg && <div className="mb-3 text-[12.5px] text-info bg-info-soft rounded-btn px-3 py-2">{cnpjMsg}</div>}
          <div className="grid md:grid-cols-2 gap-4">
            <Field label="CNPJ/CPF"><Input value={ec.cliente.cnpjCpf} onChange={(e) => updCli({ cnpjCpf: maskCpfCnpjInput(e.target.value) })} inputMode="numeric" placeholder="00.000.000/0000-00" /></Field>
            <Field label="Cliente (nome)"><Input formato="titulo" sugestoes={sugestoes.valores.clienteNome} value={ec.cliente.nome} onChange={(e) => updCli({ nome: e.target.value })} /></Field>
            <Field label="Razão Social" className="md:col-span-2"><Input formato="titulo-empresa" sugestoes={sugestoes.valores.clienteRazaoSocial} value={ec.cliente.razaoSocial} onChange={(e) => updCli({ razaoSocial: e.target.value })} /></Field>
            <Field label="Endereço" className="md:col-span-2"><EnderecoCampos value={ec.cliente.endereco} mostrarErros={tentouSalvar} onChange={(endereco) => updCli({ endereco })} /></Field>
            <Field label="Inscrição Estadual"><Input value={ec.cliente.inscricaoEstadual} onChange={(e) => updCli({ inscricaoEstadual: e.target.value })} /></Field>
            <Field label="Inscrição Municipal"><Input value={ec.cliente.inscricaoMunicipal} onChange={(e) => updCli({ inscricaoMunicipal: e.target.value })} /></Field>
            <Field label="Representante"><Input formato="titulo" sugestoes={sugestoes.valores.representante} value={ec.cliente.representante.nome} onChange={(e) => updCli({ representante: { ...ec.cliente.representante, nome: e.target.value } })} /></Field>
            <Field label="E-mail do representante"><Input sugestoes={sugestoes.valores.representanteEmail} value={ec.cliente.representante.email} onChange={(e) => updCli({ representante: { ...ec.cliente.representante, email: e.target.value } })} /></Field>
          </div>
        </Card>

        {/* Projeto */}
        <Card>
          <CardTitle>Projeto</CardTitle>
          <div className="grid md:grid-cols-2 gap-4">
            <Field label="Título do evento" className="md:col-span-2"><Input sugestoes={sugestoes.valores.nomeProjeto} value={ec.projeto.titulo} onChange={(e) => updProj({ titulo: e.target.value })} /></Field>
            <Field label="Local"><Input formato="titulo" sugestoes={sugestoes.valores.local} value={ec.projeto.local} onChange={(e) => updProj({ local: e.target.value })} /></Field>
            <Field label="Endereço do local"><Input formato="titulo" sugestoes={sugestoes.valores.enderecoLocal} value={ec.projeto.enderecoLocal} onChange={(e) => updProj({ enderecoLocal: e.target.value })} /></Field>
            <Field label="Nº de participantes"><Input type="number" value={ec.projeto.participantes ?? ""} onChange={(e) => updProj({ participantes: e.target.value ? Number(e.target.value) : null })} /></Field>
            {/* Seletor, não texto livre: este nome é quem recebe as pendências do projeto. */}
            <Field label="Produtora responsável">
              <Select value={ec.projeto.produtoraResponsavel} onChange={(e) => updProj({ produtoraResponsavel: e.target.value })}>
                <option value="">Selecione…</option>
                {produtoresResponsaveis.map((u) => <option key={u.id} value={u.nome}>{u.nome}</option>)}
              </Select>
            </Field>
            <Field label="Pré-evento"><Input type="date" value={ec.projeto.preEvento} onChange={(e) => updProj({ preEvento: e.target.value })} /></Field>
            <Field label="Evento"><Input type="date" value={ec.projeto.evento} onChange={(e) => updProj({ evento: e.target.value })} /></Field>
            <Field label="Pós-evento"><Input type="date" value={ec.projeto.posEvento} onChange={(e) => updProj({ posEvento: e.target.value })} /></Field>
            <Field label="Horário"><Input sugestoes={sugestoes.valores.horario} value={ec.projeto.horario} onChange={(e) => updProj({ horario: e.target.value })} placeholder="08h às 18h" /></Field>
            <Field label="Roteiro" className="md:col-span-2"><Textarea value={ec.projeto.roteiro} onChange={(e) => updProj({ roteiro: e.target.value })} /></Field>
          </div>
        </Card>
        </>
        )}

        {/* Estimativa de custos — grupos e itens com arrastar/soltar e colapso */}
        <Card padded={false}>
          <div className="p-5 pb-3">
            <CardTitle hint="Arraste pela alça para reordenar grupos e itens (inclusive entre grupos). Clique na seta para expandir/retrair.">
              Estimativa de custos
            </CardTitle>
          </div>
          <div data-tour="ec-grupos" className="px-5 pb-5">
            <EcGrupos
              linhas={ec.linhas}
              onChange={(linhas) => upd({ linhas })}
              verFinanceiro={verFinanceiro}
              fornecedores={fornecedores}
              usuarios={usuarios}
              sugestoes={sugestoes}
              pendenciasPorLinha={pendenciasPorLinha}
              onValidarFornecedor={validarFornecedor}
              modalidade={modalidadeAtual}
              oss={ossData ?? undefined}
            />
          </div>
        </Card>

        {/* Totais (Resumo dos Custos) permanece como último bloco da guia geral da EC — só financeiro */}
        {verFinanceiro && resumoCard}
      </div>
      )}

      {/* O comparativo do Revisar: confere e salva daqui mesmo. */}
      {revisao && (
        <RevisaoEcModal
          revisao={revisao}
          salvando={salvando}
          onVoltar={() => setRevisao(null)}
          onSalvar={async () => {
            const ok = await salvar();
            if (ok) setRevisao(null);
          }}
        />
      )}
    </PageShell>
  );
}

/**
 * Editor de uma taxa: alterna entre percentual (%) e valor fixo (R$).
 *
 * No modo percentual o valor é travado em 0–100,00% (não existe taxa de 150%) e,
 * quando `comMinimo`, aparece o campo de taxa mínima: o sistema cobra o maior
 * entre o percentual e esse piso.
 */
function TaxaEditor({ cfg, onChange, comMinimo = false }: { cfg: TaxaConfig; onChange: (c: TaxaConfig) => void; comMinimo?: boolean }) {
  return (
    <div className="inline-flex items-center gap-1.5 flex-wrap">
      <Select
        className="!h-8 !w-[68px] !px-2 !text-[12px]"
        value={cfg.modo}
        onChange={(e) => {
          const modo = e.target.value as TaxaConfig["modo"];
          onChange({ ...cfg, modo, valor: cfg.modo === modo ? cfg.valor : 0 });
        }}
      >
        <option value="percentual">%</option>
        <option value="fixo">R$</option>
      </Select>
      {cfg.modo === "percentual" ? (
        <>
          <div className="relative">
            <NumberInput
              className="!h-8 !w-24 !px-2 !pr-6 !text-[12px] text-right"
              min={0}
              max={100}
              step={0.01}
              value={Math.round(limitarPercentual(cfg.valor || 0) * 10000) / 100}
              onValue={(v) => onChange({ ...cfg, modo: "percentual", valor: limitarPercentual((v || 0) / 100) })}
            />
            <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[12px] text-ink-3">%</span>
          </div>
          {comMinimo && (
            <label className="inline-flex items-center gap-1.5 text-[11.5px] text-ink-3">
              mín.
              <CurrencyInput
                className="!h-8 !w-28 !px-2 !text-[12px]"
                value={cfg.minimo || 0}
                onValue={(v) => onChange({ ...cfg, minimo: v })}
                title="Taxa mínima: quando o percentual render menos que este valor, cobra-se o mínimo"
              />
            </label>
          )}
        </>
      ) : (
        <CurrencyInput className="!h-8 !w-32 !px-2 !text-[12px]" value={cfg.valor || 0} onValue={(v) => onChange({ ...cfg, modo: "fixo", valor: v })} />
      )}
    </div>
  );
}

/** Tabela "Resumo dos Custos" (Pólobh × Cliente), espelhando a EC original. */
function ResumoCustos({
  t,
  honorarios,
  encargos,
  honorariosRotulo,
  encargosRotulo,
  onHonorarios,
  onEncargos,
  onHonorariosRotulo,
  onEncargosRotulo,
}: {
  t: EcTotais;
  honorarios: TaxaConfig;
  encargos: TaxaConfig;
  honorariosRotulo?: string;
  encargosRotulo?: string;
  onHonorarios: (c: TaxaConfig) => void;
  onEncargos: (c: TaxaConfig) => void;
  onHonorariosRotulo: (v: string) => void;
  onEncargosRotulo: (v: string) => void;
}) {
  const rotuloClasse =
    "font-semibold text-ink bg-transparent outline-none border-b border-dashed border-transparent hover:border-border focus:border-primary-dark min-w-0 flex-1 mr-2";
  const subTotalCliente = Math.round((t.somaCliente + t.honorariosCliente) * 100) / 100;
  return (
    <div className="overflow-x-auto md:overflow-visible">
      <table className="w-full text-sm border-t border-border">
        <thead>
          <tr className="text-left bg-[#FAFAFB] border-b border-border">
            <th className={cx("px-4 py-2 bg-[#FAFAFB] text-[10.5px] font-extrabold uppercase tracking-[0.06em] text-ink-3", GRUDE_CABECALHO)}>Descrição</th>
            <th className={cx("px-4 py-2 bg-[#FAFAFB] text-right text-[10.5px] font-extrabold uppercase tracking-[0.06em] text-ink-3", GRUDE_CABECALHO)}>Pólobh</th>
            <th className={cx("px-4 py-2 bg-[#FAFAFB] text-right text-[10.5px] font-extrabold uppercase tracking-[0.06em] text-ink-3", GRUDE_CABECALHO)}>Cliente</th>
          </tr>
        </thead>
        <tbody>
          <ResumoLinha desc="Soma dos fornecedores" polobh={t.somaFornecedores} cliente={t.somaCliente} />
          <tr className="border-b border-border-soft">
            <td className="px-4 py-2.5">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <input className={rotuloClasse} value={honorariosRotulo ?? ""} placeholder={ROTULO_HONORARIOS_PADRAO} onChange={(e) => onHonorariosRotulo(e.target.value)} title="Rótulo editável — aparece também na planilha" />
                <TaxaEditor cfg={honorarios} onChange={onHonorarios} comMinimo />
              </div>
              <p className="mt-1 text-[11.5px] text-ink-3">{rotuloTaxa(honorarios, t.honorariosMinimoAplicado)}</p>
            </td>
            <td className="px-4 py-2.5 text-right font-display font-bold text-ink whitespace-nowrap">{brl(t.honorariosPolobh)}</td>
            <td className="px-4 py-2.5 text-right font-display font-bold text-ink whitespace-nowrap">{brl(t.honorariosCliente)}</td>
          </tr>
          <tr className="border-b border-border-soft">
            <td className="px-4 py-2.5">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <input className={rotuloClasse} value={encargosRotulo ?? ""} placeholder={ROTULO_ENCARGOS_PADRAO} onChange={(e) => onEncargosRotulo(e.target.value)} title="Rótulo editável — aparece também na planilha" />
                <TaxaEditor cfg={encargos} onChange={onEncargos} />
              </div>
            </td>
            <td className="px-4 py-2.5 text-right font-display font-bold text-ink whitespace-nowrap">{brl(t.encargos)}</td>
            <td className="px-4 py-2.5 text-right text-ink-3">—</td>
          </tr>
          <ResumoLinha desc="Sub-total" polobh={t.subTotalPolobh} cliente={subTotalCliente} strong />
          <tr className="bg-primary-soft">
            <td className="px-4 py-3 font-bold text-ink">Valor Total Bruto (Custo Total do Projeto)</td>
            <td className="px-4 py-3 text-right font-display font-bold text-primary-dark whitespace-nowrap" colSpan={2}>{brl(t.valorTotalBruto)}</td>
          </tr>
          <tr>
            <td className="px-4 pt-3 pb-1 text-[11.5px] font-bold italic text-ink-3" colSpan={3}>Sendo:</td>
          </tr>
          <ResumoLinha desc="Faturamento Pólobh — NF Pólobh × Cliente" polobh={t.faturamentoPolobh} colSpanValor />
          <ResumoLinha desc="Faturamento Terceiros — NF's Terceiros × Cliente" polobh={t.faturamentoTerceiros} colSpanValor />
        </tbody>
      </table>
    </div>
  );
}

function ResumoLinha({
  desc,
  polobh,
  cliente,
  strong,
  colSpanValor,
}: {
  desc: string;
  polobh: number;
  cliente?: number;
  strong?: boolean;
  /** Valor único mesclando as duas colunas (Pólobh+Cliente) — alinha à direita com o Valor Total Bruto. */
  colSpanValor?: boolean;
}) {
  return (
    <tr className="border-b border-border-soft">
      <td className={cx("px-4 py-2.5", strong ? "font-bold text-ink" : "font-semibold text-ink")}>{desc}</td>
      {colSpanValor ? (
        <td className="px-4 py-2.5 text-right whitespace-nowrap font-display font-bold text-ink" colSpan={2}>{brl(polobh)}</td>
      ) : (
        <>
          <td className="px-4 py-2.5 text-right whitespace-nowrap font-display font-bold text-ink">{brl(polobh)}</td>
          <td className="px-4 py-2.5 text-right whitespace-nowrap font-display font-bold text-ink">{cliente === undefined ? "" : brl(cliente)}</td>
        </>
      )}
    </tr>
  );
}
