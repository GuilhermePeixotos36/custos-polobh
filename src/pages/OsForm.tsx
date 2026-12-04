import { createContext, useContext, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { EnderecoCampos } from "@/components/EnderecoCampos";
import { comDadosAtuaisDoProjeto, osComDadosAtuais } from "@/lib/projetoAoVivo";
import { LegendaProjeto } from "@/components/layout/LegendaProjeto";
import { PageShell } from "@/components/layout/AppLayout";
import { BarraProjeto } from "@/components/layout/BarraSecao";
import {
  Button,
  Input,
  TelefoneInput,
  Textarea,
  Select,
  NumberInput,
  CurrencyInput,
  Badge,
  tomStatusOs,
  CarregandoTela,
  ChaveNaoSeAplica,
  AvisoNaoSeAplica,
  MarcaObrigatorio,
  Stepper,
  StepperItem,
  StepperTrigger,
  StepperIndicator,
  StepperTitle,
  StepperDescription,
  StepperSeparator,
  GRUDE_CABECALHO,
} from "@/components/ui";
import { IcBack, IcCheck, IcCopy, IcDoc, IcDownload, IcEye, IcPencil, IcSearch, IcSend, IcSpark, IcCadeado } from "@/components/icons";
import { CardConversa } from "@/components/CardConversa";
import { repo } from "@/data";
import { useAsync } from "@/hooks/useAsync";
import {
  agruparPorFornecedor,
  descritivoConsolidado,
  descritivoFinanceiro,
  bvConsolidado,
  numeroOs,
  versaoOs,
  textoObjetoContrato,
  FORMA_PAGAMENTO_PADRAO,
  OBS_CONTRATO_PADRAO,
  rotuloNumeroEc,
} from "@/domain/calc";
import { datasDoEvento, ETAPAS_CRONOGRAMA, horariosDoEvento } from "@/domain/projeto";
import { bancariosDoHistorico, bancariosVazios, cadastroAtualizadoPelaOs, comPerfilPeloDocumento, doCadastro, opcoesPerfilTributario, semVazios } from "@/domain/fornecedor";
import { listarBancos } from "@/lib/bancos";
import { mesmaConta, rotuloConta } from "@/domain/contasBancarias";
import { useEmpresas } from "@/store/empresas";
import { consultarCnpj } from "@/lib/cnpj";
import { AVISO_ORIGEM, buscarPorDocumento, documentoCompleto, ieDaBusca, useAoCompletarDocumento } from "@/lib/buscaPorDocumento";
import { gerarDescritivo } from "@/lib/ai";
import { flags } from "@/lib/flags";
import { brl, cx, dataBR, maskCpfCnpjInput, onlyDigits } from "@/lib/format";
import { useAuth } from "@/store/auth";
import { toast } from "@/store/toast";
import { confirmar } from "@/store/confirm";
import { usePendencias, useMinhasPendencias } from "@/store/pendencias";
import { useSugestoes } from "@/hooks/useSugestoes";
import { urlCredenciamento } from "@/lib/links";
import { calcularAcerto, type CampoAcerto } from "@/domain/acertoFinanceiro";
import { clausulasPadrao, modeloDaOs, type ChaveClausula, type ClausulasDaCasa, type ModeloContrato } from "@/domain/contratoModelo";
import { ContratoPreview } from "@/components/ContratoPreview";
import { baixarOsSimplificada, entregarOsPdf } from "@/lib/osPdf";
import { useAbreNoTab } from "@/hooks/useNavegacaoPorTeclado";
import { DOCUMENTOS_DO_FATURAMENTO, MEIOS_PAGAMENTO, meioDePagamento, prazoDePagamento, type MeioPagamento } from "@/domain/pagamentoOs";
import { quantidadeDoContrato } from "@/domain/contratoDocumento";
import { blobDoPdf, clausulasDaCasa, emitirContratoPdf, prepararContratoPdf, type PreparoContrato } from "@/lib/contratoPdf";
import { dadosDoTomador, opcoesDeTomador, RETENCOES_PADRAO, TOMADOR_OUTRO } from "@/domain/tomadorOs";
import { editaFinanceiro, vezDoBloco, type AreaOs, comValidacaoDeContrato, fasesDoCaminho, editaProducao, ESPERANDO_FASE, faseAnterior, faseDaOs, osEmitida, ROTULO_FASE, type FaseOs } from "@/domain/faseOs";
import { RevisaoEcModal } from "@/components/RevisaoEcModal";
import { revisarOs } from "@/domain/revisaoOs";
import type { RevisaoEc } from "@/domain/revisaoEc";
import { ListaArrastavel, ItemArrastavel } from "@/components/ListaArrastavel";
import { MoverSetas, moverNaLista } from "@/components/MoverSetas";
import { InscricaoMunicipalInput } from "@/components/InscricaoMunicipalInput";
import { TextosJaUsados } from "@/components/TextosJaUsados";
import { destacarElemento, idAncoraPendencia, idBlocoGrupoExtra } from "@/lib/destaque";
import { Chevron, idSecao, useSecaoRecolhivel } from "@/components/layout/Recolher";
import { ancoraCronogramaOs, pendenciasDaTela } from "@/domain/pendencias";
import { NavegadorPendencias } from "@/components/NavegadorPendencias";
import {
  bvDaContratacao,
  bvDoItem,
  formaDoItem,
  documentoFiscalDaContratacao,
  valorDaContratacao,
  alinharAoValorContratado,
  COLUNAS_CONTRATACAO,
  itemDaLinhaEc,
  resumoContratacao,
  problemasDaContratacao,
  sincronizarContratacao,
} from "@/domain/contratacaoOs";
import {
  CAMPOS_LOGISTICA, CAMPOS_INFRAESTRUTURA, exigeNovaVersaoPorFornecedor, osIncentivada, incentivoDoContrato,
  incentivoDaNota, incentivoDosDadosGerais, incentivoFaltando,
  itensDoBloco, temContrato, dispensaDeContratoPendente, comContratoReativadoPelaEc, idsLinhasPedindoContrato,
} from "@/domain/os";
import { aplicarMudancaDeStatus } from "@/domain/statusEc";
import { auditar } from "@/store/logs";
import { useUnsavedGuard } from "@/hooks/useUnsavedGuard";
import { juntarEdicoes } from "@/domain/juntarEdicoes";
import { apagarRascunho, guardarRascunho, lerRascunho } from "@/lib/rascunhoLocal";
import { mesmoConteudo } from "@/lib/mesmoConteudo";
import { podeDescartar } from "@/lib/cancelarEdicao";
import type {
  DadosBancarios,
  GrupoExtraOs,
  TomadorAvulso,
  ItemExtraOs,
  ItemContratacaoOs,
  DocumentoFiscal,
  Ec,
  EcLinha,
  Fornecedor,
  Modalidade,
  Observacao,
  Os,
  ProjetoInfo,
} from "@/data/types";
import {
  avisarFalhaRevisao, lembrarRevisados, pendentesDeRevisao, perguntarRevisao, revisarPendentes, somenteMaiusculas,
} from "@/lib/revisaoInterativa";
import { aplicarNaOs, camposDaOs } from "@/domain/revisaoTexto";
import { chaveDocumento } from "@/domain/travaEdicao";
import { useTravaEdicao } from "@/hooks/useTravaEdicao";
import { AvisoTravaEdicao } from "@/components/AvisoTravaEdicao";

const MODALIDADES: Modalidade[] = ["Produto", "Serviço", "Locação", "Produto + Serviço", "Locação + Serviço"];
/** Âncora do campo que trava a emissão quando está em branco. */
const ID_FORMA_PAGAMENTO = "os-forma-pagamento";

const fornecedorVazio = (razao = "", cnpj = ""): Fornecedor => ({
  id: "", razaoSocial: razao, nomeFantasia: "", cnpj, perfilTributario: "", endereco: "",
  inscricaoEstadual: "", inscricaoMunicipal: "",
  dadosBancarios: { tipoConta: "", banco: "", agencia: "", conta: "", chavePix: "" },
  representante: "", telefone: "", email: "",
});

/**
 * Status de controle usados nos campos de texto da EC ("Código de Serviço",
 * "Pedido de Compra"). Não são valores reais — não devem vazar para a OS.
 */
const STATUS_CONTROLE_EC = ["pendente", "não se aplica", "nao se aplica"];

/** Id curto para chave de lista (React) — parcelas e etapas do cronograma. */
const novoId = () =>
  globalThis.crypto?.randomUUID?.() ?? `it-${Math.random().toString(36).slice(2)}`;

/** Primeiro valor de verdade da lista (ignora vazios e os status de controle da EC). */
/** A ordem de compra como a EC a escreveu nos itens da OS — valores distintos, na ordem dos itens. */
const ordemDeCompraDaEc = (linhas: Pick<EcLinha, "pedidoCompra">[]): string =>
  [...new Set(linhas.map((l) => (l.pedidoCompra ?? "").trim()).filter(Boolean))].join(" · ");

const primeiroPreenchido = (vals: (string | undefined | null)[]): string =>
  vals.find((v) => v && v.trim() && !STATUS_CONTROLE_EC.includes(v.trim().toLowerCase()))?.trim() ?? "";

/**
 * Sugere a modalidade a partir do texto dos itens consolidados e do CNAE.
 * É só uma sugestão exibida ao usuário — a modalidade vai no documento que o
 * fornecedor assina, então nunca é preenchida automaticamente.
 */
function sugerirModalidade(linhas: EcLinha[], f: Fornecedor): Modalidade | "" {
  const texto = [
    ...linhas.map((l) => `${l.grupo} ${l.item} ${l.descricao}`),
    ...(f.cnaes ?? []),
  ]
    .join(" ")
    .toLowerCase();
  if (!texto.trim()) return "";

  const tem = (re: RegExp) => re.test(texto);
  const locacao = tem(/loca(ç|c)(ã|a)o|aluguel|aluga|sonoriza|ilumina|estrutura|palco|tenda|mobili(á|a)rio/);
  const servico = tem(/servi(ç|c)o|opera(ç|c)(ã|a)o|montagem|desmontagem|t(é|e)cnic|equipe|acompanhamento|assessoria|produ(ç|c)(ã|a)o/);
  const produto = tem(/produto|material|impress(ã|a)o|brinde|fornecimento|confec(ç|c)(ã|a)o|comunica(ç|c)(ã|a)o visual/);

  if (locacao && servico) return "Locação + Serviço";
  if (produto && servico) return "Produto + Serviço";
  if (locacao) return "Locação";
  if (produto) return "Produto";
  if (servico) return "Serviço";
  return "";
}

/**
 * Cronograma inicial do fornecedor a partir do cronograma do evento.
 * Cada faixa preenchida de cada etapa vira uma linha; sem cronograma, cai no Evento.
 */
function cronogramaDoProjeto(projeto: ProjetoInfo): Os["cronograma"] {
  const itens: Os["cronograma"] = [];
  for (const { key, label } of ETAPAS_CRONOGRAMA) {
    if ((projeto.etapasOcultas ?? []).includes(key)) continue;
    for (const f of projeto.cronograma?.[key] ?? []) {
      if (!f.data && !f.inicio && !f.fim) continue;
      itens.push({
        id: novoId(),
        etapa: label,
        data: f.data,
        horario: [f.inicio, f.fim].filter(Boolean).join(" às "),
        atividades: "",
      });
    }
  }
  return itens.length
    ? itens
    : [{ id: novoId(), etapa: "Evento", data: projeto.evento, horario: projeto.horario, atividades: "" }];
}

/** Nome de um campo da OS para o aviso de junção ("financeiro.tomador" → "Faturamento"). */
const ROTULO_BLOCO_OS: Record<string, string> = {
  numero: "título", descritivo: "descritivo dos serviços", entrega: "entrega", itens: "valores dos itens",
  orcamento: "orçamento", financeiro: "faturamento", contrato: "dados para contrato", fornecedor: "fornecedor",
  cronograma: "cronograma", logistica: "logística", infraestrutura: "infraestrutura", credenciamento: "credenciamento",
  gruposExtras: "outros blocos", observacoesGerais: "observações gerais", observacoes: "observações", modalidade: "modalidade",
  projeto: "dados do projeto", cliente: "cliente", status: "status", fase: "fase", ecLinhaIds: "itens da EC",
};
function rotuloDoCampoOs(caminho: string): string {
  const topo = caminho.split(".")[0] || "OS";
  return ROTULO_BLOCO_OS[topo] ?? topo;
}

/**
 * Preenche automaticamente tudo o que já se sabe pelo Projeto/EC.
 * Só toca em campo vazio — nunca sobrescreve o que a equipe digitou. É idempotente,
 * então roda tanto ao criar a OS quanto ao abrir uma já existente.
 */
function aplicarAutoPreenchimento(osOriginal: Os, ec: Ec): Os {
  // Fornecedor com CPF: perfil "Pessoa Física (Recibo Simples)" quando ainda está vazio.
  const linhasDaOs = ec.linhas.filter((l) => osOriginal.ecLinhaIds.includes(l.id));
  // Contrato dispensado pela OS e depois pedido de novo na EC: vale a EC.
  const os = comContratoReativadoPelaEc(
    { ...osOriginal, fornecedor: comPerfilPeloDocumento(osOriginal.fornecedor) },
    linhasDaOs
  );
  const incentivada = osIncentivada(os);
  /** Os dados do projeto incentivado acompanham os Dados Gerais: cultural e ainda não emitida. */
  const incentivoAoVivo = incentivada && !osEmitida(os);
  const linhas = ec.linhas.filter((l) => os.ecLinhaIds.includes(l.id));
  const descritivo = os.descritivo || descritivoConsolidado(linhas);

  // Documento fiscal: vem do "Documento PG" já marcado nos itens da EC.
  const docEc = primeiroPreenchido(linhas.map((l) => l.faturaNf));
  const docFiscalEc = (["Recibo Simples", "Fatura", "Nota Fiscal", "Fatura e Nota Fiscal"] as string[]).includes(docEc) ? (docEc as DocumentoFiscal) : "";

  // Código de serviço e ordem de compra: o que já estiver nos itens
  // consolidados. Desde 15/09/2026 os dois são decididos AQUI e devolvidos à
  // EC — este auto-preenchimento é o que faz a OS reaberta (e a EC que já
  // recebeu a devolução) continuarem dizendo a mesma coisa.
  const codigoServico = primeiroPreenchido(linhas.map((l) => l.codigoServico));
  // A ORDEM DE COMPRA é da EC (27/11/2026): a OS mostra o que os itens dizem,
  // inclusive "Não se Aplica", e não a edita.
  const ordemCompra = ordemDeCompraDaEc(linhas);
  // CNAE: só quando o cadastro do fornecedor tem um único — vários exigem escolha.
  const cnaeUnico = os.fornecedor.cnaes?.length === 1 ? os.fornecedor.cnaes[0] : "";

  const descritivoNf = os.financeiro.descritivoNf || descritivoFinanceiro(linhas) || descritivo;

  /**
   * BV: vem pronto do que foi combinado item a item na EC.
   *
   * Somar os valores em reais é o único jeito exato quando os itens saíram com
   * BVs diferentes — o percentual é recomposto sobre o total. Só preenche o que
   * está zerado/vazio, como todo o resto deste auto-preenchimento: OS antiga
   * com BV ajustado à mão não é desfeita.
   */
  const bvEc = bvConsolidado(linhas);
  const bvPercentual = os.financeiro.bvPercentual || bvEc.percentual;
  const bvValor = os.financeiro.bvValor || bvEc.valor;

  /**
   * A contratação acompanha os itens que a OS consolida: o que já foi negociado
   * fica, o que entrou agora chega com os valores da EC, e o que saiu some. É
   * também por aqui que uma OS gravada antes da contratação por item ganha os
   * seus (ver `sincronizarContratacao`).
   */
  const itensContratacao = sincronizarContratacao(os.itens ?? [], linhas, { emitida: osEmitida(os) });
  const totaisContratacao = resumoContratacao(itensContratacao, linhas).totais;

  // OSs antigas nasciam com uma única linha "Evento" gerada automaticamente.
  // Ela conta como não-preenchida, para dar lugar ao cronograma real do projeto.
  const so1 = os.cronograma.length === 1 ? os.cronograma[0] : undefined;
  const cronogramaPadraoAntigo =
    !!so1 && so1.etapa === "Evento" && !so1.atividades?.trim() && so1.data === os.projeto.evento;

  const preenchida: Os = {
    ...os,
    descritivo,
    // A contratação acompanha os itens que a OS consolida: o que já foi
    // negociado fica, o que entrou agora chega com os valores da EC, e o que
    // saiu some. É também por aqui que uma OS gravada antes da contratação por
    // item ganha os seus (ver `sincronizarContratacao`).
    itens: itensContratacao,
    // Backfill de id nas etapas/parcelas antigas: dá chave estável para a lista
    // editável (sem isso, remover uma linha do meio rouba o foco da seguinte).
    cronograma: (os.cronograma.length && !cronogramaPadraoAntigo
      ? os.cronograma
      : cronogramaDoProjeto(os.projeto)
    ).map((c) => (c.id ? c : { ...c, id: novoId() })),
    orcamento: {
      ...os.orcamento,
      // Os três totais são a soma do que a contratação definiu item a item.
      valorComBvNf: totaisContratacao.comBvNf,
      valorSemBvComNf: totaisContratacao.semBvComNf,
      valorSemBvSemNf: totaisContratacao.semBvSemNf,
      // A forma de pagamento escolhida decide o documento (21/10/2026); sem
      // forma ainda, vale o que já estava ou o "Documento PG" da EC.
      documentoFiscal: documentoFiscalDaContratacao(itensContratacao) || os.orcamento.documentoFiscal || docFiscalEc,
      parcelas: os.orcamento.parcelas.map((p) => (p.id ? p : { ...p, id: novoId() })),
    },
    financeiro: {
      ...os.financeiro,
      // A da EC vence; OS antiga, digitada quando o campo era daqui, mantém a sua se a EC estiver em branco.
      ordemCompra: ordemCompra || os.financeiro.ordemCompra,
      descritivoNf,
      // Tomador: quem contrata o fornecedor é a Pólobh — é ela que emite a OS e
      // recebe a nota. Deixar em branco só obrigava a escolher a única resposta
      // óbvia antes de os dados fiscais aparecerem; segue trocável para Cliente
      // quando o faturamento vai direto para ele.
      tomador: os.financeiro.tomador || "Polobh",
      codigoServico: os.financeiro.codigoServico || codigoServico,
      cnae: os.financeiro.cnae || cnaeUnico,
      // Projeto incentivado só em OS de projeto cultural (27/10/2026): no
      // corporativo esses campos não são preenchidos nem aparecem. Na OS não
      // emitida os três ESPELHAM os Dados Gerais (18/11/2026) — não se editam
      // mais na OS; a emitida guarda o que saiu nela.
      ...(incentivoAoVivo ? incentivoDosDadosGerais(os.projeto) : {}),
      // Como o fornecedor recebe: o mesmo padrão do modelo que o contrato usa.
      // O bloco de emissão fecha neste par (valor a pagar + forma), e nascer
      // vazio obrigava a redigitar em toda OS a resposta de sempre.
      formaPagamento: os.financeiro.formaPagamento || FORMA_PAGAMENTO_PADRAO,
      bvPercentual,
      bvValor,
      // `bvJustificativa` não é mais preenchida: a justificativa é uma por
      // FORMA, dentro de cada item (ver `domain/contratacaoOs`). O que já foi
      // escrito nas OS antigas continua gravado, intacto.
    },
    // Contrato: só se preenche o que existe. Sem contrato pedido na EC, os
    // padrões do modelo não entram — senão a OS nasce descrevendo com valores,
    // forma de pagamento e data um contrato que ninguém vai fazer.
    contrato: temContrato(os, linhas)
      ? {
          ...os.contrato,
          // O CONTRATANTE fica em branco de propósito: em branco ele SEGUE o
          // tomador do faturamento, que é o que os dois modelos de contrato
          // mandam fazer ("CONTRATANTE – Razão Social do Tomador"). Antes ele
          // nascia "Polobh", e a OS faturada pela MF ou pelo cliente saía com
          // um contratante que ninguém tinha escolhido — e que estava errado.
          descritivoServicos: os.contrato.descritivoServicos || descritivoNf,
          formaPagamento: os.contrato.formaPagamento || FORMA_PAGAMENTO_PADRAO,
          observacoesGerais: os.contrato.observacoesGerais || OBS_CONTRATO_PADRAO,
          // A data do contrato é a da emissão da OS, não a de hoje: abrir a OS
          // três meses depois não pode reescrever quando ela foi feita.
          dataContrato: os.contrato.dataContrato || (os.criadoEm || new Date().toISOString()).slice(0, 10),
          // OS cultural não emitida: os três dados do projeto incentivado são
          // os dos Dados Gerais, sem correção à mão (18/11/2026 — antes valia
          // a correção do bloco, `incentivoManual`, que deixa de existir).
          ...(incentivoAoVivo ? { ...incentivoDosDadosGerais(os.projeto), incentivoManual: undefined } : {}),
        }
      : os.contrato,
  };
  // OS nascida com o valor do item na EC (preço ao cliente) no Faturamento, no
  // Contrato e no prazo de pagamento passa a valer o que se paga ao fornecedor.
  // Emitida não muda sozinha: aquela já foi para o fornecedor.
  return osEmitida(os) ? preenchida : alinharAoValorContratado(preenchida, valorDaContratacao(itensContratacao));
}

const ID_FORMAS_PAGAMENTO = "os-formas-pagamento";

export function OsForm() {
  const { id, ecId } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const pode = useAuth((s) => s.pode);
  const podeAcao = useAuth((s) => s.podeAcao);
  const nomeUsuario = useAuth((s) => s.usuario?.nome);
  /** O texto padrão das cláusulas, como a casa o editou em Configurações › Contratos. */
  const [clausulasCasa, setClausulasCasa] = useState<ClausulasDaCasa>({});
  useEffect(() => {
    void clausulasDaCasa().then(setClausulasCasa);
  }, []);
  /**
   * OS BLOCOS FINANCEIROS (12/11/2026): ver e editar são marcações separadas na
   * área (`oss.financeiro` / `oss.financeiro.editar`) e independem dos valores e
   * do BV da EC (`financeiro`) — a Produção pode preencher a OS inteira sem
   * enxergar o BV da estimativa.
   */
  const verFinanceiro = pode("oss.financeiro");
  const editaFinOs = pode("oss.financeiro.editar");
  /** Os valores da EC item a item (a tabela do Resumo dos Custos). */
  const verValoresEc = pode("financeiro");
  const podeEditar = pode("oss.editar");
  const podeEmitir = pode("oss.emitir");
  /** Direção de Produção: valida o contrato da OS cultural (11/11/2026). */
  const podeValidarContrato = pode("oss.validarContrato");
  /**
   * MODO LEITURA (15/09/2026). A OS abria sempre em edição, e qualquer pessoa
   * que a abrisse para conferir estava, tecnicamente, editando um documento que
   * já foi para o fornecedor. Agora ela abre travada e o botão "Editar OS"
   * libera — como nos Dados Gerais do projeto e na EC.
   *
   * OS nova nasce em edição: não há o que conferir num documento em branco.
   */
  const [editando, setEditando] = useState(!id);
  /**
   * EDITAR CRONOGRAMA da OS já EMITIDA (18/11/2026, Marisa: "o cronograma do
   * fornecedor precisa ser editável na OS"). Só o cronograma abre; o resto da OS
   * emitida segue em leitura, e salvar grava só ele (`salvarCronograma`).
   */
  const [editandoCronograma, setEditandoCronograma] = useState(false);
  /** O comparativo do "Revisar" (aberto no modal). */
  const [revisao, setRevisao] = useState<RevisaoEc | null>(null);

  /**
   * TRAVA DE PRESENÇA (25/09/2026). Quem entra em edição toma o documento; quem
   * chegar depois fica em leitura até o primeiro sair, ou até a posse caducar
   * por falta de sinal.
   *
   * É a leitura literal do pedido da Pólobh — "não pode PERMITIR que seja
   * editado, substituído, arquivado, cancelado ou emitido se outro usuário
   * estiver com ele aberto em modo de edição". A trava otimista do salvamento
   * continua embaixo desta e faz outro trabalho: ela pega o que escapa (a posse
   * que caducou por engano, a edição por outro caminho), mas só avisa DEPOIS do
   * trabalho feito. Esta avisa antes da primeira letra.
   */
  const trava = useTravaEdicao(id ? chaveDocumento("os", id) : "", editando || editandoCronograma);

  /*
   * Perdeu a disputa: a tela volta para leitura sozinha. Sem isto, a pessoa
   * seguiria digitando num formulário cujo salvamento seria recusado — que é
   * exatamente o trabalho perdido que a trava existe para evitar.
   */
  useEffect(() => {
    if (trava.travado && (editando || editandoCronograma)) {
      setEditando(false);
      setEditandoCronograma(false);
      toast(trava.aviso, "warning");
    }
  }, [trava.travado, trava.aviso, editando, editandoCronograma]);
  // Empresas do grupo (carregadas no boot) — dados fiscais quando o tomador/contratante é a Pólobh.
  const empresas = useEmpresas((s) => s.empresas);
  const empresaPolobh = empresas.find((e) => e.padrao) ?? empresas[0];

  const { data: osExistente } = useAsync(() => (id ? repo.oss.obter(id) : Promise.resolve(undefined)), [id]);
  // Usuários do sistema — para atribuir/mencionar em Observações.
  const { data: usuariosData } = useAsync(() => repo.auth.usuarios(), []);
  const usuarios = (usuariosData ?? []).map((u) => u.nome).filter(Boolean);
  const { data: ec } = useAsync<Ec | undefined>(
    () => {
      if (ecId) return repo.ecs.obter(ecId);
      return Promise.resolve(undefined);
    },
    [ecId]
  );

  const [os, setOs] = useState<Os | null>(null);
  const [ecCtx, setEcCtx] = useState<Ec | null>(null);
  /** O contrato em PDF: a prévia aberta (o que o "Emitir" enviaria) e o trabalho em andamento. */
  const [previaContrato, setPreviaContrato] = useState<{ url: string; preparo: PreparoContrato } | null>(null);
  const [gerandoContrato, setGerandoContrato] = useState(false);
  const [baseline, setBaseline] = useState("");
  const [cnpjMsg, setCnpjMsg] = useState("");
  const [busy, setBusy] = useState(false);
  /*
   * CNAE PELO CNPJ DO FORNECEDOR (27/11/2026). A OS de fornecedor cadastrado
   * antes de o cadastro guardar as atividades abria sem lista nenhuma — e o
   * campo caía no texto livre. Agora, sem atividades na OS, elas são buscadas
   * pelo CNPJ: primeiro no cadastro da casa, depois na Receita. Ficam só na
   * tela (não sujam a OS); o cadastro, se estava sem elas, é completado.
   */
  const [cnaesBuscados, setCnaesBuscados] = useState<{ doc: string; lista: string[] }>({ doc: "", lista: [] });
  const [buscandoCnaes, setBuscandoCnaes] = useState(false);
  const docDoFornecedor = onlyDigits(os?.fornecedor.cnpj ?? "");
  const osTemCnaes = !!os?.fornecedor.cnaes?.length;
  useEffect(() => {
    if (!os || osTemCnaes || docDoFornecedor.length !== 14 || cnaesBuscados.doc === docDoFornecedor) return;
    let vivo = true;
    setBuscandoCnaes(true);
    void (async () => {
      let lista: string[] = [];
      try {
        const cadastrado = await repo.fornecedores.porCnpj(docDoFornecedor).catch(() => undefined);
        lista = cadastrado?.cnaes ?? [];
        if (!lista.length && flags.consultaCnpj) {
          lista = (await consultarCnpj(docDoFornecedor)).cnaes ?? [];
          if (lista.length && cadastrado) await repo.fornecedores.salvar({ ...cadastrado, cnaes: lista }).catch(() => undefined);
        }
      } catch {
        // CNPJ inválido ou Receita fora do ar: o campo fica em texto livre.
      }
      if (!vivo) return;
      setCnaesBuscados({ doc: docDoFornecedor, lista });
      setBuscandoCnaes(false);
    })();
    return () => { vivo = false; };
    // `os` entra só pela existência: o que dispara é o documento do fornecedor.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [docDoFornecedor, osTemCnaes, !!os]);
  /** O "Baixar PDF" da visualização chega aqui como `?baixarPdf=1` — atendido uma vez. */
  const pedidoDePdfAtendido = useRef(false);
  const baixarPdfRef = useRef<(() => Promise<void>) | null>(null);
  /** Busca do fornecedor pelo CPF/CNPJ em andamento — em segundo plano, sem a tela cheia do "Salvando…". */
  const [consultandoCnpj, setConsultandoCnpj] = useState(false);
  /** "Revisar" em andamento (a IA leva alguns segundos). */
  const [revisando, setRevisando] = useState(false);
  /** Textos já revisados nesta edição (id → texto final): o "Salvar" não pergunta de novo. */
  const [jaRevisados, setJaRevisados] = useState<Map<string, string>>(() => new Map());

  /**
   * O fornecedor COMO ELE ESTAVA quando a tela abriu (ou logo depois de salvar).
   *
   * É a única forma de saber que ele foi trocado: o formulário edita
   * `os.fornecedor` no lugar, e sem esta foto não haveria com o que comparar na
   * hora de salvar. Ver `exigeNovaVersaoPorFornecedor`.
   */
  const fornecedorGravado = useRef<Fornecedor | undefined>(undefined);

  /** O CPF/CNPJ do fornecedor que já foi buscado — a busca automática roda uma vez por documento. */
  const cnpjBuscado = useRef("");

  const iniciar = (o: Os) => {
    setOs(o);
    setBaseline(JSON.stringify(o));
    fornecedorGravado.current = structuredClone(o.fornecedor);
    cnpjBuscado.current = (o.fornecedor.cnpj ?? "").replace(/\D/g, "");
  };

  // edição de OS existente — a EC vem primeiro para o auto-preenchimento já entrar
  // no baseline (a OS abre preenchida sem ficar marcada como alterada).
  /**
   * A OS como a tela a mostra: com os dados de HOJE do projeto, do cadastro do fornecedor e o
   * auto-preenchimento. Usada ao abrir e ao juntar versões (ver `salvarJuntando`) — as duas
   * pontas da junção precisam passar pelo mesmo preparo, senão o que é só preparo pareceria
   * mudança de alguém.
   */
  async function prepararParaTela(crua: Os): Promise<{ os: Os; ec: Ec } | null> {
    const bruta = await repo.ecs.obter(crua.ecId);
    if (!bruta) return null;
    // Os dados do projeto de AGORA: a OS não emitida acompanha o cadastro do
    // cliente e os Dados Gerais (18/11/2026); a emitida fica com a foto.
    const e = await comDadosAtuaisDoProjeto(bruta);
    const aoVivo = osComDadosAtuais(structuredClone(crua), e);
    // O FORNECEDOR também vem do cadastro (18/11/2026, Marisa): a OS não
    // emitida abre com o que o cadastro diz hoje pelo CNPJ — endereço,
    // inscrições, banco —, e não com a cópia do dia em que nasceu. Campo
    // vazio no cadastro não apaga o que a OS tem. Emitida, segue a foto.
    const cadastro = osEmitida(aoVivo) || !aoVivo.fornecedor.cnpj
      ? undefined
      : await repo.fornecedores.porCnpj(aoVivo.fornecedor.cnpj).catch(() => undefined);
    const comCadastro = cadastro ? { ...aoVivo, fornecedor: { ...aoVivo.fornecedor, ...doCadastro(cadastro) } } : aoVivo;
    return { os: aplicarAutoPreenchimento(comCadastro, e), ec: e };
  }

  /**
   * RASCUNHO DE SEGURANÇA (02/12/2026): ficou digitação sem salvar desta OS neste navegador
   * (internet caiu, aba fechada, erro ao salvar)? Oferece restaurar — juntando com o que mudou na
   * OS desde então, pela mesma regra do salvamento (`juntarEdicoes`).
   */
  async function oferecerRascunho(aberta: Os) {
    const chave = `os:${aberta.id}`;
    const r = lerRascunho<Os>(chave);
    // Nada a restaurar: rascunho igual ao que já está gravado, ou igual a quando começou.
    if (!r || mesmoConteudo(r.valor, r.base) || mesmoConteudo({ ...r.valor, atualizadoEm: "" }, { ...aberta, atualizadoEm: "" })) {
      if (r) apagarRascunho(chave);
      return;
    }
    const quando = new Date(r.em).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
    const restaurar = await confirmar({
      titulo: "Restaurar o que você estava digitando?",
      mensagem: `Há alterações desta OS que não foram salvas (de ${quando}, neste navegador). Restaurar para conferir e salvar?`,
      confirmarTexto: "Restaurar",
      cancelarTexto: "Descartar",
    });
    if (!restaurar) {
      apagarRascunho(chave);
      return;
    }
    const j = juntarEdicoes(r.base, r.valor, aberta, ["atualizadoEm", "criadoEm"]);
    setOs(j.comAsMinhas);
    setEditando(true);
    toast(
      j.conflitos.length
        ? "Alterações restauradas. Alguns pontos também mudaram na OS desde então e ficaram com o que você tinha digitado: confira antes de salvar."
        : "Alterações restauradas. Confira e salve.",
      "info",
    );
  }

  useEffect(() => {
    if (id && osExistente) {
      void prepararParaTela(osExistente).then(async (pronta) => {
        if (!pronta) return;
        setEcCtx(pronta.ec);
        iniciar(pronta.os);
        await oferecerRascunho(pronta.os);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, osExistente]);

  // criação a partir da EC + linhas selecionadas
  useEffect(() => {
    if (id || !ec) return;
    const linhaIds = (params.get("linhas") ?? "").split(",").filter(Boolean);
    const linhas = ec.linhas.filter((l) => linhaIds.includes(l.id));
    const grupos = agruparPorFornecedor(linhas);
    const g = grupos[0];
    // `valorEc` fica gravado (é o preço ao cliente, para a rentabilidade), mas a
    // OS nasce valendo o que se paga ao FORNECEDOR (ver `valorDaContratacao`).
    const valorEc = linhas.reduce((s, l) => s + l.valorPolobh + l.valorCliente, 0);
    const itens = linhas.map(itemDaLinhaEc);
    const valorOs = valorDaContratacao(itens);

    // Puxa o fornecedor já cadastrado (pelo CNPJ) para pré-preencher tudo,
    // inclusive os CNAEs — sem precisar reconsultar o CNPJ na API.
    Promise.all([
      repo.oss.proximaSeq(ec.id),
      g?.fornecedorCnpj ? repo.fornecedores.porCnpj(g.fornecedorCnpj) : Promise.resolve(undefined),
      repo.oss.porEc(ec.id),
      // A OS nova nasce com os dados gerais de HOJE do projeto (ver `projetoAoVivo`).
      comDadosAtuaisDoProjeto(ec),
    ]).then(([seq, fornCadastro, ossDaEc, ecOriginal]) => {
      const ec = ecOriginal;
      const agora = new Date().toISOString();
      const fornecedor = fornCadastro ?? fornecedorVazio(g?.fornecedorRazao, g?.fornecedorCnpj);
      setEcCtx(ec);
      iniciar(aplicarAutoPreenchimento({
        id: "",
        numero: numeroOs(ec, fornecedor, versaoOs(ossDaEc ?? [], ec.id, fornecedor.cnpj, fornecedor.razaoSocial), agora, linhaIds),
        slugCredenciamento: "",
        seq,
        ecId: ec.id,
        ecNumero: ec.numero,
        ecLinhaIds: linhaIds,
        // A contratação nasce com o que a EC levantou para cada item.
        itens,
        status: "Ativa",
        fornecedor,
        // Foto dos dados gerais do evento: a partir daqui esta OS não muda mais
        // sozinha, nem se o projeto ou a EC forem editados (ver `Os.projeto`).
        projeto: ec.projeto,
        cliente: ec.cliente,
        modalidade: "",
        descritivo: descritivoConsolidado(linhas),
        entrega: "",
        // Todas as faixas de todas as etapas, e não uma linha "Evento" com a
        // primeira data: um evento de três dias chegava ao fornecedor como se
        // fosse de um. A OS já sabia montar isso (`cronogramaDoProjeto`) — mas
        // só depois, ao reabrir, por um remendo que reconhecia a linha padrão
        // antiga e a substituía. Agora ela nasce certa.
        cronograma: cronogramaDoProjeto(ec.projeto),
        logistica: { transporteMaterial: "", transporteEquipe: "", hospedagem: "", alimentacao: "", estacionamentoCarga: "", estacionamentoEquipe: "", uniformizacao: "" },
        infraestrutura: { energia: "", internet: "", pontosEletricos: "", estruturas: "", servicosApoio: "", artLaudos: "" },
        observacoesGerais: "",
        observacoes: [],
        // O link só existe depois de salvar: quem o monta é `urlCredenciamento`, a
        // partir do token que o banco gera (ver lib/links).
        credenciamento: { prazoLimite: "", linkFormulario: "" },
        orcamento: { valorEc, valorComBvNf: valorOs, valorSemBvComNf: valorOs, valorSemBvSemNf: valorOs, parcelas: [{ descricao: "Pagamento único", valor: valorOs }], documentoFiscal: documentoFiscalDaContratacao(itens) },
        financeiro: { tomador: "", descritivoNf: "", cnae: "", codigoServico: "", valorUnitario: valorOs, valorTotal: valorOs, descontoNegociado: 0, valorAPagar: valorOs, bvPercentual: 0, bvValor: 0, bvJustificativa: "", acertoFinanceiro: "" },
        contrato: { contratante: "", descritivoServicos: "", informacoesComplementares: "", valorUnitario: valorOs, valorTotal: valorOs, descontoNegociado: 0, valorAPagar: valorOs, dataContrato: "", rubrica: "" },
        criadoEm: agora,
        atualizadoEm: agora,
      }, ec));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ec, id]);

  const sujo = !!os && baseline !== "" && JSON.stringify(os) !== baseline;
  const guard = useUnsavedGuard(sujo);

  // Rascunho de segurança: guarda o que ainda não foi salvo (só OS já criada), com uma pequena
  // espera para não gravar a cada tecla. Ver `oferecerRascunho`.
  useEffect(() => {
    if (!id || !os || !sujo || !baseline) return;
    const t = window.setTimeout(() => guardarRascunho(`os:${id}`, os, JSON.parse(baseline) as Os), 700);
    return () => window.clearTimeout(t);
  }, [id, os, sujo, baseline]);

  /**
   * O que está ABERTO agora — o cruzamento da permissão da pessoa com a fase do
   * documento (ver `domain/faseOs`).
   *
   * A permissão diz o que a pessoa pode fazer; a fase diz o que a OS aceita
   * neste momento. É assim que "a partir desta etapa a Produção não edita mais"
   * se cumpre sem depender de os sete perfis da Pólobh já estarem cadastrados:
   * os blocos da produção fecham quando a OS passa para o financeiro, e os do
   * financeiro só abrem quando ela chega lá.
   */
  const fase = os ? faseDaOs(os) : "producao";
  /**
   * BACK-OFFICE CORRIGE TUDO (28/10/2026, pedido da Viviane): quem emite a OS
   * (`oss.emitir`) precisa acertar qualquer campo para aprovar e emitir — os
   * blocos da Produção e do Financeiro ficam abertos a ele até a emissão.
   */
  const backofficeCorrige = editando && podeEmitir && os != null && !osEmitida(os);
  /**
   * DIREÇÃO DE PRODUÇÃO CORRIGE O QUE PRECISAR (11/11/2026): na etapa dela, quem
   * valida o contrato edita a OS inteira — como o Back-office na dele —, sem
   * depender de a área também ter "Emitir OS".
   */
  const direcaoCorrige = editando && podeValidarContrato && os != null && faseDaOs(os) === "direcao";
  const mexeProducao = (editando && podeEditar && os != null && editaProducao(os)) || backofficeCorrige || direcaoCorrige;
  const mexeFinanceiro =
    (editando && editaFinOs && os != null && editaFinanceiro(os)) || (backofficeCorrige && editaFinOs) || (direcaoCorrige && editaFinOs);
  const emitida = os != null && osEmitida(os);
  /**
   * O CRONOGRAMA DO FORNECEDOR abre em QUALQUER etapa (18/11/2026): muda até o
   * evento e não mexe em valor nem na nota — por isso não trava quando a OS
   * passa ao Financeiro, nem quando é emitida (aí pelo "Editar cronograma").
   * Arquivada, não.
   */
  const mexeCronograma =
    mexeProducao ||
    ((editando || editandoCronograma) && (podeEditar || podeEmitir) && os != null && os.status !== "Arquivada");
  // Pendências desta OS — mesma lista que alimenta o badge vermelho dela.
  const { itens: pendenciasDoUsuario } = useMinhasPendencias();
  /** O que se resolve DENTRO desta OS — a mesma lista da pílula do canto. */
  const pendenciasDaOs = useMemo(
    () => (os ? pendenciasDaTela(pendenciasDoUsuario, { osId: os.id }) : []),
    [pendenciasDoUsuario, os]
  );
  // Valores já usados nestes campos em outras OSs (ver `domain/sugestoes`).
  const sugestoes = useSugestoes();

  // Lista de bancos (BrasilAPI) para o autocompletar do campo Banco.
  const [bancos, setBancos] = useState<string[]>([]);
  useEffect(() => {
    let vivo = true;
    void listarBancos().then((l) => vivo && setBancos(l));
    return () => { vivo = false; };
  }, []);

  /**
   * Fornecedor com histórico: os dados bancários da última OS dele entram
   * sozinhos, enquanto os da OS atual estiverem em branco — quem já informou
   * não é sobrescrito, e a tela diz de que OS o dado veio.
   */
  const ossDoHistorico = usePendencias((s) => s.oss);
  const [bancoDaOs, setBancoDaOs] = useState("");
  const cnpjDaOs = os?.fornecedor.cnpj ?? "";
  useEffect(() => {
    if (!editando || !os || !bancariosVazios(os.fornecedor.dadosBancarios)) return;
    const h = bancariosDoHistorico(ossDoHistorico, cnpjDaOs, os.id);
    if (!h) return;
    setOs((o) =>
      o && bancariosVazios(o.fornecedor.dadosBancarios)
        ? { ...o, fornecedor: { ...o.fornecedor, dadosBancarios: { ...o.fornecedor.dadosBancarios, ...h.dados } } }
        : o
    );
    setBancoDaOs(h.deOs);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editando, cnpjDaOs, ossDoHistorico]);

  /**
   * AS CONTAS DO CADASTRO (03/12/2026, Tiago): o fornecedor pode ter várias. Com a forma de
   * pagamento "Dados bancários", a OS escolhe uma delas — e uma conta digitada aqui que ainda não
   * esteja no cadastro entra na lista dele ao salvar (`domain/contasBancarias`).
   */
  const [contasCadastro, setContasCadastro] = useState<DadosBancarios[]>([]);
  useEffect(() => {
    const doc = cnpjDaOs.replace(/\D/g, "");
    if (doc.length !== 11 && doc.length !== 14) {
      setContasCadastro([]);
      return;
    }
    let vivo = true;
    void repo.fornecedores
      .porCnpj(cnpjDaOs)
      .then((f) => vivo && setContasCadastro(f?.contasBancarias ?? []))
      .catch(() => vivo && setContasCadastro([]));
    return () => { vivo = false; };
  }, [cnpjDaOs]);
  const indiceContaEscolhida = os ? contasCadastro.findIndex((c) => mesmaConta(c, os.fornecedor.dadosBancarios)) : -1;

  /**
   * CPF/CNPJ DIGITADO no bloco do fornecedor (18/11/2026, Marisa): completo, a
   * busca roda sozinha — o cadastro da casa primeiro, a Receita para o que
   * faltar —, sem precisar clicar em "Consultar CNPJ". Uma vez por documento:
   * depois disso os campos ficam livres para corrigir.
   */
  const digitosFornecedor = cnpjDaOs.replace(/\D/g, "");
  useEffect(() => {
    if (!editando || !os || digitosFornecedor === cnpjBuscado.current) return;
    if (documentoCompleto(digitosFornecedor)) void consultar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editando, digitosFornecedor]);

  if (!os || !ecCtx) return <PageShell title="Carregando…">{null}</PageShell>;
  baixarPdfRef.current = baixarPdf;
  // Veio do "Baixar PDF" da visualização: faz o mesmo que o botão daqui, uma vez só.
  if (params.get("baixarPdf") === "1" && !pedidoDePdfAtendido.current) {
    pedidoDePdfAtendido.current = true;
    setTimeout(() => {
      navigate(`/ordens/${os.id}`, { replace: true });
      void baixarPdfRef.current?.();
    }, 0);
  }

  // Linhas da EC que esta OS consolida (mesmo fornecedor).
  const linhasConsolidadas = ecCtx.linhas.filter((l) => os.ecLinhaIds.includes(l.id));
  /** Ordem atual do cronograma, pelas chaves que o arraste manipula. */
  const idsCronograma = os.cronograma.map(idDaEtapa);

  /** O que trava a emissão na contratação: forma sem escolher, sem valor, ou misturada. */
  // O cronograma vazio é cobrado na subguia Cronograma do projeto, mas a
  // emissão continua travada por ele: a âncora é a do bloco desta tela.
  const pendenciasAbertasDaOs = [
    ...pendenciasDaOs.filter((p) => p.tipo !== "os.fase"),
    ...pendenciasDoUsuario.filter((p) => p.tipo === "os.cronograma" && p.osId === os.id),
  ];
  /** Rola até o campo da pendência e o faz latejar. */
  const irParaPendencia = (p: (typeof pendenciasDaOs)[number]) => {
    if (p.ancora) destacarElemento(idAncoraPendencia(p.ancora), "pendencia");
  };
  const problemasContratacao = problemasDaContratacao(os.itens, (id) => {
    const l = linhasConsolidadas.find((x) => x.id === id);
    return l?.item?.trim() || l?.descricao?.trim() || "(item sem nome)";
  });

  /** O BV desta contratação — a soma do que foi fechado item a item. */
  const bvContratado = bvDaContratacao(os.itens);

  /**
   * Muda uma forma de cobrança de um item — e leva o total junto.
   *
   * Os três totais do Resumo dos Custos são a soma do que se definiu item
   * a item, e é do "com BV e NF" que vivem o Faturamento e o Contrato. Eles
   * acompanham enquanto estiverem espelhados, isto é, enquanto ninguém os tiver
   * ajustado à mão — quem ajustou tinha um motivo, e não se desfaz isso por
   * baixo.
   */
  const updItem = (ecLinhaId: string, patch: Partial<ItemContratacaoOs>) =>
    setOs((o) => {
      if (!o) return o;
      const itens = o.itens.map((i) => (i.ecLinhaId === ecLinhaId ? { ...i, ...patch } : i));
      const { totais } = resumoContratacao(itens, linhasConsolidadas);
      const v = resumoContratacao(itens, linhasConsolidadas).contratado;
      const atualizada: Os = {
        ...o,
        itens,
        orcamento: {
          ...o.orcamento,
          valorComBvNf: v,
          valorSemBvComNf: totais.semBvComNf,
          valorSemBvSemNf: totais.semBvSemNf,
          documentoFiscal: documentoFiscalDaContratacao(itens) || o.orcamento.documentoFiscal,
        },
      };
      // Parcela única acompanha sempre; Faturamento e Contrato, enquanto
      // espelharem o valor de antes — quem ajustou à mão tinha um motivo.
      return alinharAoValorContratado(
        { ...atualizada, orcamento: { ...atualizada.orcamento, valorContratado: atualizada.orcamento.valorContratado ?? valorDaContratacao(o.itens) } },
        valorDaContratacao(itens)
      );
    });
  /** O documento que a forma de pagamento escolhida exige ("" = ainda sem forma). */
  const docDaForma = documentoFiscalDaContratacao(os.itens ?? []);
  /** As atividades do CNPJ do fornecedor: as que a OS guarda ou, na falta, as buscadas agora. */
  const cnaesDoFornecedor = os.fornecedor.cnaes?.length ? os.fornecedor.cnaes : cnaesBuscados.doc === onlyDigits(os.fornecedor.cnpj) ? cnaesBuscados.lista : [];
  /** Por onde o fornecedor recebe — OS antiga com conta preenchida já é "Dados bancários". */
  const meioPagamento = meioDePagamento(os);
  /** Esta OS tem contrato? Quem decide é a coluna Contrato dos itens, na EC. */
  const haContrato = temContrato(os, linhasConsolidadas);
  /** "Não se aplica" ligado no bloco e ainda não salvo: ao salvar, vai para a EC. */
  const dispensaPendente = dispensaDeContratoPendente(os, linhasConsolidadas);
  /**
   * Liga/desliga o "Não se aplica" do contrato. Nada é gravado aqui — a mudança
   * vai junto do "Salvar", como os outros blocos da OS.
   *
   * Contrato já emitido em PDF não se dispensa por aqui: o arquivo está na
   * pasta do projeto (e pode estar com o fornecedor). Aí a decisão é tomada na
   * EC, por quem sabe o que fazer com o documento que já saiu.
   */
  const alternarDispensaContrato = (ligar: boolean) => {
    if (ligar && os.contrato.emitidoEm) {
      toast(
        `O contrato desta OS já foi emitido (${numeroDaVersao(os.contrato.versaoEmitida ?? 1)}) e está na pasta do projeto. ` +
          "Para dispensá-lo, mude a coluna Contrato dos itens para “Não se Aplica” na EC.",
        "warning"
      );
      return;
    }
    updCt({ naoSeAplica: ligar || undefined });
  };
  /** OS cultural: o contrato é preenchido pela Produção e validado pela Direção de Produção. */
  const contratoCultural = osIncentivada(os);
  /** Esta OS passa pela Direção de Produção (ou já está com ela). */
  const validaContrato = comValidacaoDeContrato(contratoCultural) || fase === "direcao";
  /**
   * Quem mexe nos Dados para Contrato agora. Na cultural: a Produção enquanto
   * monta, a Direção de Produção enquanto valida (e o Back-office, que corrige
   * tudo até emitir). Na corporativa, o Financeiro, como sempre.
   */
  const mexeContrato = contratoCultural
    ? (editando && ((fase === "producao" && podeEditar) || (fase === "direcao" && podeValidarContrato))) || backofficeCorrige
    : mexeFinanceiro;

  /** Trocar o fornecedor de uma OS já emitida arquiva esta e abre a seguinte. */
  const trocouFornecedor = exigeNovaVersaoPorFornecedor(os, fornecedorGravado.current, os.fornecedor);

  /** Empresa emissora não cadastrada: os dados da nota sairiam em branco calados. */
  const faltaCadastroTomador = os.financeiro.tomador === "Polobh" && !empresaPolobh;

  // Parcelas: a soma tem que fechar com o valor negociado, senão a OS sai errada.
  const somaParcelas = os.orcamento.parcelas.reduce((s, p) => s + (p.valor || 0), 0);
  // A referência é o VALOR DA CONTRATAÇÃO: a forma escolhida em cada item,
  // somada (03/11/2026). Antes era o valor a pagar do Faturamento, que podia
  // ficar desatualizado e travava a parcela num valor antigo.
  const valorContratadoAgora = valorDaContratacao(os.itens ?? []);
  const refParcelas =
    valorContratadoAgora > 0
      ? { valor: valorContratadoAgora, rotulo: "valor da forma de pagamento escolhida" }
      : { valor: os.orcamento.valorComBvNf, rotulo: "valor com BV e NF" };
  /** O que ainda não foi distribuído em parcelas (nunca negativo). */
  const saldoParcelas = Math.max(0, refParcelas.valor - somaParcelas);
  /** Teto de uma parcela: o valor de referência menos o que as OUTRAS já usam. */
  const tetoDaParcela = (i: number) =>
    refParcelas.valor > 0
      ? Math.max(0, refParcelas.valor - (somaParcelas - (os.orcamento.parcelas[i]?.valor || 0)))
      : Infinity;
  const parcelasDivergem =
    os.orcamento.parcelas.length > 0 &&
    refParcelas.valor > 0 &&
    Math.abs(somaParcelas - refParcelas.valor) > 0.01;

  // Modalidade é obrigatória (vai na OS do fornecedor) e não tem origem confiável
  // na EC — então sugerimos pelo conteúdo dos itens, sem preencher sozinho.
  const modalidadeSugerida = sugerirModalidade(linhasConsolidadas, os.fornecedor);

  /**
   * O descritivo que a EC produziria AGORA. O campo é editável e nasce
   * preenchido, então não dá para sobrescrevê-lo sozinho — mas a EC continua
   * sendo mexida depois que a OS nasce (a Descrição Completa costuma ser escrita
   * justamente aí), e sem isso a OS ficava com o texto do dia em que foi criada.
   * Quando os dois divergem, aparece o atalho para trazer o atual.
   */
  const descritivoDaEc = descritivoConsolidado(linhasConsolidadas);

  // Cronograma do projeto (vindo da EC) — só etapas visíveis e com alguma faixa preenchida.
  const etapasProjeto = ETAPAS_CRONOGRAMA.filter(
    ({ key }) => !(os.projeto.etapasOcultas ?? []).includes(key)
  )
    .map(({ key, label }) => ({
      key,
      label,
      faixas: (os.projeto.cronograma?.[key] ?? []).filter((f) => f.data || f.inicio || f.fim),
    }))
    .filter((e) => e.faixas.length > 0);

  // A regra de "quem é o tomador" mora no domínio desde 15/09/2026, quando ele
  // ganhou MF e "Outro" (ver `domain/tomadorOs`): eram três cópias da mesma
  // resposta — aqui, na OS impressa e no contrato.
  const dadosTomador = dadosDoTomador(os.financeiro.tomador, {
    cliente: ecCtx.cliente,
    empresas,
    avulso: os.financeiro.tomadorAvulso,
  });
  /*
   * O CONTRATANTE do contrato é o TOMADOR do serviço — é o que o bloco de
   * assinaturas dos dois modelos diz ("CONTRATANTE – Razão Social do Tomador").
   * Por isso, em branco, ele segue o tomador do faturamento em vez de exigir
   * que a mesma pergunta seja respondida duas vezes na mesma OS. Escolher aqui
   * continua possível, para o caso raro em que quem paga o fornecedor não é
   * quem recebe a nota.
   */
  const quemContrata = os.contrato.contratante || os.financeiro.tomador;
  const dadosContratante = dadosDoTomador(quemContrata, {
    cliente: ecCtx.cliente,
    empresas,
    avulso: os.financeiro.tomadorAvulso,
  });

  /**
   * PROJETO INCENTIVADO (18/11/2026, Marisa): os três dados vêm SEMPRE dos Dados
   * Gerais e não se editam na OS. A nota e o contrato leem cada um a sua regra
   * (a emitida guarda o que saiu nela); o aviso diz o que falta lá.
   */
  const incentivoNota = incentivoDaNota(os);
  const incentivoCt = incentivoDoContrato(os);
  const faltaIncentivo = osIncentivada(os) && !osEmitida(os) ? incentivoFaltando(incentivoDosDadosGerais(os.projeto)) : [];
  const linkDadosGerais = ecCtx.projetoId ? `/projetos/${ecCtx.projetoId}?aba=dados` : "";

  /** Qual dos dois modelos vale aqui: o escolhido, ou o da modalidade do projeto. */
  const modeloContrato: ModeloContrato = modeloDaOs(os);
  const clausulas = clausulasPadrao(modeloContrato, clausulasCasa);
  /** A quantidade do contrato (sem valor gravado, 1). */
  const quantidadeCt = quantidadeDoContrato(os.contrato);
  const updClausula = (chave: ChaveClausula, texto: string) =>
    updCt({ clausulas: { ...(os.contrato.clausulas ?? {}), [chave]: texto } });

  const clienteDoProjeto = ecCtx.cliente;
  const numeroDaVersao = (n: number) => String(n).padStart(2, "0");

  const prepararContrato = () =>
    prepararContratoPdf({ ...os!, contrato: { ...os!.contrato, contratante: quemContrata } }, ecCtx!, {
      cliente: clienteDoProjeto,
      empresas,
    });

  /** VISUALIZAR: o mesmo PDF que o "Emitir" enviaria, para conferir antes — nada é salvo. */
  async function visualizarContrato() {
    setGerandoContrato(true);
    try {
      const preparo = await prepararContrato();
      setPreviaContrato({ url: URL.createObjectURL(blobDoPdf(preparo.bytes)), preparo });
    } catch (e) {
      toast(`Não foi possível gerar o contrato: ${(e as Error).message}`, "danger");
    } finally {
      setGerandoContrato(false);
    }
  }

  function fecharPrevia() {
    if (previaContrato) URL.revokeObjectURL(previaContrato.url);
    setPreviaContrato(null);
  }

  /**
   * EMITIR CONTRATO PDF (11/11/2026): gera o PDF e o envia para a pasta do
   * projeto — não para os downloads da máquina. Cada versão é um arquivo (o
   * nome leva a versão): mudou o conteúdo desde a última emissão, nasce a
   * seguinte e a anterior fica na pasta como estava. A versão emitida fica
   * gravada na OS.
   */
  async function emitirContrato() {
    if (!os!.id || editando || sujo) {
      toast("Salve a OS antes de emitir o contrato: o PDF sai do que está gravado.", "info");
      return;
    }
    setGerandoContrato(true);
    try {
      const preparo = await prepararContrato();
      const r = await emitirContratoPdf(ecCtx!.projetoId, preparo);
      const v = numeroDaVersao(preparo.versao);
      if (r.status === "erro") {
        toast(`O contrato não chegou ao Dropbox: ${r.erro}. Tente de novo.`, "danger");
        return;
      }
      if (r.status === "sem-pasta") {
        toast("Este projeto não tem o link da pasta Dropbox em Dados Gerais. Informe o link e tente de novo.", "warning");
        return;
      }
      if (!preparo.jaEmitido) {
        const agora = new Date().toISOString();
        const salvo = await repo.oss.salvar({
          ...os!,
          contrato: {
            ...os!.contrato,
            versaoEmitida: preparo.versao,
            impressaoEmitida: preparo.impressao,
            emitidoEm: agora,
            emitidoPor: nomeUsuario || "",
            // O histórico: é por ele que a tela diz qual contrato vale e quais foram substituídos.
            emissoes: [
              ...(os!.contrato.emissoes ?? []).filter((x) => x.versao !== preparo.versao),
              { versao: preparo.versao, emitidoEm: agora, emitidoPor: nomeUsuario || "", arquivo: preparo.nome },
            ],
          },
        });
        iniciar(ecCtx ? aplicarAutoPreenchimento(salvo, ecCtx) : salvo);
      }
      // CONTRATO EMITIDO FECHA A COLUNA "CONTRATO" DA EC (27/11/2026), como a
      // emissão da OS fecha a coluna OS: os itens que pediam contrato vão a "OK".
      // "Emitir Nova Versão" na EC reabre o pedido. Falhar aqui não desfaz a
      // emissão, que já aconteceu.
      try {
        const atual = ecCtx ? await repo.ecs.obter(ecCtx.id) : undefined;
        const pedindo = atual ? idsLinhasPedindoContrato(os!, atual.linhas) : [];
        if (atual && pedindo.length) {
          setEcCtx(await repo.ecs.salvar({ ...atual, linhas: aplicarMudancaDeStatus(atual.linhas, pedindo, { contrato: "OK" }) }));
        }
      } catch (e) {
        toast(`O contrato foi emitido, mas a coluna Contrato da EC não foi atualizada: ${(e as Error).message}`, "warning");
      }
      toast(
        preparo.jaEmitido
          ? `O contrato (${v}) já está na pasta do projeto, sem alterações desde então.`
          : preparo.versao > 1
            ? `Contrato (${v}) emitido e salvo na pasta do projeto. A (${numeroDaVersao(preparo.versao - 1)}) continua lá como estava.`
            : `Contrato (${v}) emitido e salvo na pasta do projeto.`,
        "success"
      );
    } catch (e) {
      toast(`Não foi possível emitir o contrato: ${(e as Error).message}`, "danger");
    } finally {
      setGerandoContrato(false);
    }
  }

  /** Valor total do Faturamento — replica no Contrato enquanto estiver espelhado. */
  function setValorTotalFinanceiro(v: number) {
    setOs((o) => {
      if (!o) return o;
      const espelhaCt = o.contrato.valorTotal === o.financeiro.valorTotal;
      return {
        ...o,
        financeiro: { ...o.financeiro, valorUnitario: v, valorTotal: v, valorAPagar: v - o.financeiro.descontoNegociado },
        contrato: espelhaCt
          ? { ...o.contrato, valorUnitario: v / quantidadeDoContrato(o.contrato), valorTotal: v, valorAPagar: v - o.contrato.descontoNegociado }
          : o.contrato,
      };
    });
  }


  // BV Pólobh — quem negocia com o fornecedor é a Produção, então o bloco precisa
  // continuar acessível a todos os perfis (o salvamento exige a justificativa).
  // Vai dentro de "Dados de Faturamento" para o financeiro e em card próprio para os demais.
  //
  /* O BLOCO DE BV saiu dos Acertos Financeiros (15/09/2026): ele é combinado
     item a item, no Detalhamento da Contratação, e aqui era a mesma soma
     repetida num lugar onde ninguém a ajustava. O acerto que ficou é outro —
     quanto o fornecedor devolve à Pólobh (ver `domain/acertoFinanceiro`). */

  /** A conta do acerto — tudo calculado, menos o percentual de encargos. */
  const acerto = calcularAcerto(os.financeiro, os.orcamento, bvContratado.valor, valorDaContratacao(os.itens ?? []));

  /*
   * OS AVISOS DE "VALOR DIFERENTE", revistos em 27/11/2026.
   *
   * Eles comparavam com o "Orçamento" do antigo Resumo dos Custos (a coluna
   * "com BV e NF", mesmo quando o item foi fechado de outra forma) e com o total
   * do faturamento — e acusavam diferença justamente no caso que os Acertos
   * Financeiros já explicam: a nota maior que o serviço (o acréscimo).
   *
   * Agora a referência é o VALOR CONTRATADO (a forma adotada em cada item), e
   * diferença explicada pelo acerto não é aviso:
   *   · faturamento ACIMA do contratado é acréscimo — aparece nos Acertos;
   *   · só o faturamento ABAIXO do contratado é avisado (nota menor que o serviço);
   *   · o contrato confere quando bate com o faturamento OU com o valor da NF
   *     dos Acertos (que pode ter sido ajustado lá).
   */
  const centavos = (n: number) => Math.round((n || 0) * 100);
  const valorContratadoRef = valorDaContratacao(os.itens ?? []) || os.orcamento.valorComBvNf || 0;
  const acrescimoNoFaturamento = verFinanceiro && valorContratadoRef > 0 && centavos(os.financeiro.valorTotal) > centavos(valorContratadoRef);
  const finDessincronizado = verFinanceiro && valorContratadoRef > 0 && centavos(os.financeiro.valorTotal) < centavos(valorContratadoRef);
  const ctDessincronizado =
    verFinanceiro &&
    centavos(os.contrato.valorTotal) !== centavos(os.financeiro.valorTotal) &&
    centavos(os.contrato.valorTotal) !== centavos(acerto.valorNf);

  const updF = (patch: Partial<Fornecedor>) =>
    setOs((o) => (o ? { ...o, fornecedor: comPerfilPeloDocumento({ ...o.fornecedor, ...patch }) } : o));
  const updB = (patch: Partial<Fornecedor["dadosBancarios"]>) =>
    setOs((o) => (o ? { ...o, fornecedor: { ...o.fornecedor, dadosBancarios: { ...o.fornecedor.dadosBancarios, ...patch } } } : o));
  const updFin = (patch: Partial<Os["financeiro"]>) => setOs((o) => (o ? { ...o, financeiro: { ...o.financeiro, ...patch } } : o));
  const updOrc = (patch: Partial<Os["orcamento"]>) => setOs((o) => (o ? { ...o, orcamento: { ...o.orcamento, ...patch } } : o));
  const updLog = (patch: Partial<Os["logistica"]>) => setOs((o) => (o ? { ...o, logistica: { ...o.logistica, ...patch } } : o));
  const updInfra = (patch: Partial<Os["infraestrutura"]>) => setOs((o) => (o ? { ...o, infraestrutura: { ...o.infraestrutura, ...patch } } : o));
  const updCt = (patch: Partial<Os["contrato"]>) => setOs((o) => (o ? { ...o, contrato: { ...o.contrato, ...patch } } : o));

  /**
   * Consulta do CNPJ: o CADASTRO da casa primeiro, a Receita depois.
   *
   * Antes ia direto à BrasilAPI, e isso desfazia memória: Inscrição Estadual e
   * Municipal, dados bancários e representante não existem em fonte pública —
   * alguém da casa digitou aquilo uma vez, e a consulta seguinte sobrescrevia o
   * registro com o que a API tinha (menos). Agora o fornecedor já cadastrado
   * devolve tudo o que a casa sabe dele, e a API só completa o que faltar.
   *
   * Nenhum dos dois apaga campo: valor vazio na fonte deixa o que está na tela.
   */
  async function consultar() {
    const cnpj = os!.fornecedor.cnpj;
    const digitos = onlyDigits(cnpj);
    /*
     * OUTRO DOCUMENTO = outro fornecedor (18/11/2026). O que está na tela é do
     * anterior — banco, inscrições, representante — e não pode ficar nesta OS
     * nem ir para o cadastro do novo ao salvar. Zera antes de buscar.
     */
    const outroDocumento = !!cnpjBuscado.current && cnpjBuscado.current !== digitos;
    cnpjBuscado.current = digitos;
    /** A resposta que chega depois de o documento mudar de novo é descartada. */
    const aindaEste = () => cnpjBuscado.current === digitos;
    if (outroDocumento) setOs((o) => (o ? { ...o, fornecedor: fornecedorVazio("", o.fornecedor.cnpj) } : o));
    const ieAntes = outroDocumento ? "" : os!.fornecedor.inscricaoEstadual;
    setCnpjMsg("");
    setConsultandoCnpj(true);
    try {
      const cadastrado = await repo.fornecedores.porCnpj(cnpj).catch(() => undefined);
      if (!aindaEste()) return;
      if (cadastrado) updF(doCadastro(cadastrado));
      // CPF não tem fonte pública: sem cadastro, os dados são digitados aqui (e
      // vão para o cadastro ao salvar a OS).
      if (digitos.length === 11) {
        setCnpjMsg(cadastrado ? `Dados vindos do cadastro do fornecedor (${cadastrado.razaoSocial || cadastrado.nomeFantasia}).` : "CPF sem cadastro: preencha os dados abaixo — eles vão para o cadastro ao salvar a OS.");
        return;
      }

      // Já cadastrado E com o essencial preenchido: não há o que buscar fora.
      //
      // Os CNAEs contam como essencial. O cadastro da casa é ANTERIOR a eles,
      // então o fornecedor já cadastrado caía aqui e voltava sem atividade
      // nenhuma — e a lista de CNAE da nota ficava vazia para sempre, por mais
      // vezes que se consultasse o CNPJ. É o que dava a impressão de que a
      // busca por cartão CNPJ não trazia as opções certas: ela não era feita.
      const completo =
        !!cadastrado?.razaoSocial &&
        !!cadastrado?.endereco &&
        !!cadastrado?.perfilTributario &&
        !!cadastrado?.cnaes?.length;
      if (completo) {
        setCnpjMsg(`Dados vindos do cadastro do fornecedor (${cadastrado.razaoSocial}). Perfil: ${cadastrado.perfilTributario}.`);
        return;
      }
      if (!flags.consultaCnpj) {
        setCnpjMsg(cadastrado ? "Dados vindos do cadastro do fornecedor." : "Fornecedor sem cadastro: preencha os dados abaixo.");
        return;
      }

      const d = await consultarCnpj(cnpj);
      if (!aindaEste()) return;
      updF(semVazios({
        razaoSocial: d.razaoSocial, nomeFantasia: d.nomeFantasia, endereco: d.endereco,
        perfilTributario: d.perfilTributario, email: d.email, telefone: d.telefone,
        // A pesquisa não achou IE: "Isenta" (29/09/2026); o que já estava escrito vence.
        inscricaoEstadual: d.inscricaoEstadual || ieAntes || "Isenta",
      }));
      if (d.cnaes?.length) {
        updF({ cnaes: d.cnaes });
        // Devolve ao cadastro o que a Receita disse: a próxima OS deste
        // fornecedor já abre com as atividades certas, sem nova consulta.
        if (cadastrado && !cadastrado.cnaes?.length) {
          await repo.fornecedores.salvar({ ...cadastrado, cnaes: d.cnaes }).catch(() => undefined);
        }
      }
      setCnpjMsg(
        cadastrado
          ? `Cadastro do fornecedor completado com os dados públicos. Perfil: ${d.perfilTributario}.`
          : `Perfil: ${d.perfilTributario}. Dados preenchidos pela BrasilAPI.`
      );
    } catch (e) {
      if (aindaEste()) setCnpjMsg((e as Error).message);
    } finally {
      setConsultandoCnpj(false);
    }
  }

  async function descricaoIA() {
    setBusy(true);
    try {
      const txt = await gerarDescritivo({ item: "", descricao: os!.descritivo, fornecedor: os!.fornecedor.razaoSocial, modalidade: os!.modalidade });
      setOs((o) => (o ? { ...o, descritivo: txt } : o));
    } finally {
      setBusy(false);
    }
  }

  /**
   * Arquiva esta OS e abre a versão seguinte com o fornecedor novo.
   *
   * O trabalho pesado é do servidor (`gerar_nova_versao_os`): ele copia tudo —
   * inclusive a contratação item a item e o financeiro, que a Produção não
   * enxerga —, cancela a anterior e devolve a nova. Aqui só se decide o número
   * da versão e se pede a autorização.
   *
   * O que a pessoa digitou ANTES de trocar o fornecedor é salvo primeiro, com o
   * fornecedor antigo: a OS arquivada tem de ficar no histórico exatamente como
   * ela era, e o resto do trabalho segue para a versão nova pela cópia.
   */
  async function trocarFornecedorComNovaVersao() {
    const anterior = fornecedorGravado.current;
    const nome = os!.fornecedor.nomeFantasia || os!.fornecedor.razaoSocial || "o novo fornecedor";
    const nomeAntigo = anterior?.nomeFantasia || anterior?.razaoSocial || "o fornecedor anterior";
    if (!(await confirmar({
      titulo: "Trocar o fornecedor gera uma nova versão desta OS. Confirma?",
      mensagem:
        `A ${os!.numero} está ${os!.status.toLowerCase()} em nome de ${nomeAntigo}. ` +
        `Ela será ARQUIVADA como está, e uma nova versão será criada em nome de ${nome}, ` +
        "com todo o conteúdo desta — itens, valores, cronograma e contratação — em rascunho.",
      confirmarTexto: "Arquivar e gerar nova versão",
    }))) return;

    setBusy(true);
    try {
      // A versão da série deste fornecedor nesta EC, para o número sair certo.
      const todas = await repo.oss.porEc(ecCtx!.id);
      const versao = versaoOs(todas, ecCtx!.id, os!.fornecedor.cnpj, os!.fornecedor.razaoSocial);
      const numero = numeroOs(ecCtx!, os!.fornecedor, versao, undefined, os!.ecLinhaIds);
      const nova = await repo.oss.gerarNovaVersao(
        // A anterior vai para o arquivo como ela era: com o fornecedor de antes.
        { ...os!, fornecedor: anterior ?? os!.fornecedor },
        { numero, fornecedor: os!.fornecedor }
      );
      toast(`OS ${os!.numero} arquivada. Nova versão ${nova.numero} criada em rascunho.`, "success");
      usePendencias.getState().carregar(true);
      guard.liberar();
      navigate(`/ordens/${nova.id}`);
    } catch (e) {
      toast(`Não foi possível gerar a nova versão: ${(e as Error).message}`, "danger");
    } finally {
      setBusy(false);
    }
  }

  /**
   * NADA impede o salvamento de uma OS (10/09/2026).
   *
   * Houve aqui uma trava: sem a justificativa do BV de uma forma fora do padrão,
   * a OS não salvava. Ela foi desfeita a pedido da Pólobh, e o motivo é bom —
   * quem está montando o documento raramente tem todas as respostas na mesma
   * sessão, e uma trava dessas transforma "ainda não sei" em "não posso
   * guardar o que já sei". A justificativa continua no Detalhamento, como nota
   * opcional de quem quiser registrar o combinado.
   *
   * O que sobrou de trava neste formulário é de outra natureza e continua: a
   * troca de fornecedor de uma OS já emitida, que não bloqueia — desvia para
   * uma nova versão.
   */
  /**
   * Grava só o cronograma da OS emitida (18/11/2026). Parte da OS COMO ESTÁ
   * GRAVADA — nada do que a tela recalcula entra junto — e troca só o
   * cronograma e o "não se aplica" dele.
   */
  async function salvarCronograma() {
    const gravada = baseline ? (JSON.parse(baseline) as Os) : os!;
    setBusy(true);
    try {
      const salvo = await repo.oss.salvarCronograma({
        ...gravada,
        cronograma: os!.cronograma,
        cronogramaNaoSeAplica: os!.cronogramaNaoSeAplica,
      });
      iniciar(ecCtx ? aplicarAutoPreenchimento(salvo, ecCtx) : salvo);
      apagarRascunho(`os:${salvo.id}`);
      setEditandoCronograma(false);
      guard.liberar();
      usePendencias.getState().carregar(true); // o cronograma resolve/abre pendências
      toast(
        osEmitida(salvo)
          ? "Cronograma salvo. A OS já foi emitida: reenvie o cronograma ao fornecedor pela aba Cronograma do projeto."
          : "Cronograma salvo.",
        "success",
      );
    } catch (e) {
      toast(`Erro ao salvar o cronograma: ${(e as Error).message}`, "danger");
    } finally {
      setBusy(false);
    }
  }

  /**
   * O que a OS completou ou corrigiu no fornecedor VOLTA para o cadastro
   * (18/11/2026): é assim que a próxima OS dele já nasce certa. Falhar aqui não
   * desfaz a OS salva — só avisa.
   */
  async function devolverAoCadastro(fornecedor: Fornecedor, antes: Fornecedor | undefined) {
    try {
      const cadastro = fornecedor.cnpj ? await repo.fornecedores.porCnpj(fornecedor.cnpj) : undefined;
      // Só o que mudou nesta edição (ver `cadastroAtualizadoPelaOs`).
      const atualizado = cadastroAtualizadoPelaOs(cadastro, fornecedor, antes, documentoCompleto);
      if (atualizado) await repo.fornecedores.salvar(atualizado);
    } catch (e) {
      toast(`OS salva, mas o cadastro do fornecedor não foi atualizado: ${(e as Error).message}`, "warning");
    }
  }

  /**
   * JUNTAR EM VEZ DE BLOQUEAR (02/12/2026). A OS mudou depois que a tela abriu — quase sempre
   * porque a EC foi salva e pôs a OS em dia (`osAcompanhaEc`). Antes o salvamento era recusado e a
   * pessoa tinha de recarregar, perdendo o que digitou. Agora: relê a OS, junta campo a campo com o
   * que a pessoa mudou (`juntarEdicoes`) e salva, avisando o que veio de fora. Só quando os dois
   * lados mudaram o MESMO campo a pessoa escolhe; desistindo, a tela fica com a versão juntada
   * (as de fora nos conflitos) para ela conferir e salvar de novo.
   *
   * Devolve a OS salva, ou `null` quando não salvou (a tela já foi posta em dia e avisada).
   */
  async function salvarJuntando(minha: Os): Promise<Os | null> {
    const crua = await repo.oss.obter(minha.id);
    if (!crua) throw new Error("esta OS não existe mais — ela pode ter sido removida por outra pessoa.");
    const pronta = await prepararParaTela(crua);
    if (!pronta) throw new Error("a EC desta OS não foi encontrada.");
    const base = baseline ? (JSON.parse(baseline) as Os) : minha;
    const r = juntarEdicoes(base, minha, pronta.os, ["atualizadoEm", "criadoEm"]);
    const nomes = [...new Set(r.conflitos.map(rotuloDoCampoOs))];
    let escolhida = r.comAsMinhas;
    if (r.conflitos.length) {
      const manter = await confirmar({
        titulo: "Esta OS mudou enquanto você editava",
        mensagem:
          `Você e a atualização que chegou (da EC ou de outra pessoa) mudaram o mesmo ponto: ${nomes.join(", ")}. ` +
          "Manter o que você digitou nesses pontos e salvar? Se não, a tela fica com a versão que chegou nesses pontos " +
          "— e com todo o resto que você mudou — para você conferir e salvar de novo.",
        confirmarTexto: "Manter o meu e salvar",
        cancelarTexto: "Ver a versão que chegou",
      });
      if (!manter) {
        setEcCtx(pronta.ec);
        setOs(r.comAsDeFora);
        setBaseline(JSON.stringify(pronta.os));
        toast("A tela foi atualizada com a versão que chegou nos pontos em comum. O resto do que você mudou continua aí: confira e salve.", "info");
        return null;
      }
      escolhida = r.comAsMinhas;
    }
    const salvo = await repo.oss.salvar({ ...escolhida, atualizadoEm: crua.atualizadoEm });
    setEcCtx(pronta.ec);
    const vieram = [...new Set(r.deFora.map(rotuloDoCampoOs))];
    toast(
      "A OS tinha sido atualizada enquanto você editava" +
        (vieram.length ? ` (${vieram.join(", ")})` : "") +
        ". As duas versões foram juntadas e o que você fez foi mantido.",
      "info",
    );
    return salvo;
  }

  async function salvar(status?: Os["status"], patch?: Partial<Os>): Promise<Os | undefined> {
    /**
     * TROCA DE FORNECEDOR numa OS que já saiu da casa: não é edição, é outro
     * contrato. A OS anterior existe do lado do primeiro fornecedor — deixar
     * duas empresas com o mesmo número na mão é o que a versão nova evita.
     *
     * Em rascunho isto não acontece (ver `exigeNovaVersaoPorFornecedor`): ali a
     * troca é correção de quem ainda está montando o documento.
     */
    if (exigeNovaVersaoPorFornecedor(os!, fornecedorGravado.current, os!.fornecedor)) {
      await trocarFornecedorComNovaVersao();
      return;
    }
    // Textos alterados ainda não revisados. A revisão por IA é oferecida só
    // quando a OS SAI DA CASA — ao emitir (06/11/2026).
    // O "Salvar" do dia a dia só grava: perguntar a cada salvamento cansava, e
    // o texto ainda ia mudar antes de sair.
    const momentoDeRevisar = status === "Emitida";
    const gravadaParaRevisao = baseline ? (JSON.parse(baseline) as Os) : null;
    const comPatchParaRevisao = { ...os!, ...patch };
    const pendentes = pendentesDeRevisao(
      camposDaOs(comPatchParaRevisao),
      camposDaOs(gravadaParaRevisao ?? comPatchParaRevisao),
      jaRevisados,
    );
    /*
     * CONTRATO DISPENSADO NESTA OS (27/11/2026). A coluna Contrato da EC é quem
     * manda, então salvar com o "Não se aplica" ligado muda os itens desta OS
     * lá — todos eles: a OS tem um contrato só. Pergunta antes, porque mexe em
     * outro documento.
     */
    const linhasDaOsNaEc = (ecCtx?.linhas ?? []).filter((l) => os!.ecLinhaIds.includes(l.id));
    const dispensarContrato = dispensaDeContratoPendente(comPatchParaRevisao, linhasDaOsNaEc);
    if (dispensarContrato) {
      const n = os!.ecLinhaIds.length;
      const ok = await confirmar({
        titulo: "Dispensar o contrato desta OS?",
        mensagem:
          `${n === 1 ? "O item desta OS passa" : `Os ${n} itens desta OS passam`} a “Não se Aplica” na coluna Contrato da EC, ` +
          "o bloco Dados para Contrato sai da OS e a pendência de emitir contrato é encerrada. " +
          "A EC continua na mesma versão. Para voltar atrás, mude a coluna Contrato na EC.",
        confirmarTexto: "Dispensar e salvar",
      });
      if (!ok) return undefined;
    }
    const querRevisao = momentoDeRevisar && pendentes.length > 0 && (await perguntarRevisao(pendentes.length));
    setBusy(true);
    try {
      // A EC primeiro: se ela não gravar, a OS não pode ficar dizendo "sem
      // contrato" com a EC ainda pedindo um. Relê antes de gravar, como toda
      // mudança de status, para não pisar no que outra pessoa mexeu.
      let ecDepois = ecCtx;
      if (dispensarContrato && ecCtx) {
        const atual = await repo.ecs.obter(ecCtx.id);
        if (!atual) throw new Error("a EC desta OS não foi encontrada");
        ecDepois = await repo.ecs.salvar({
          ...atual,
          linhas: aplicarMudancaDeStatus(atual.linhas, os!.ecLinhaIds, { contrato: "Não se Aplica" }),
        });
        setEcCtx(ecDepois);
        auditar({
          categoria: "OS",
          acao: "os.contrato.dispensar",
          mensagem: `Contrato dispensado pela OS: ${os!.ecLinhaIds.length} item(ns) da EC passaram a “Não se Aplica”`,
          alvoId: os!.id,
        });
      }
      // O BV é gravado na própria OS (a Produção negocia), mas depende do
      // `valorTotal`, que mora no bloco restrito. Para quem não vê o financeiro
      // a RLS devolve zero — recalcular aqui gravaria BV = R$ 0,00 por cima do
      // valor real. Nesse caso preservamos o que já está salvo.
      const bvValor = verFinanceiro
        ? (os!.financeiro.valorTotal * os!.financeiro.bvPercentual) / 100
        : os!.financeiro.bvValor;
      // mantém o link de credenciamento coerente com o token da OS (p/ impressão)
      const linkCred = urlCredenciamento(os!);

      /*
       * REVISÃO DE TEXTO. A OS é o documento que SAI DA CASA — impressa, em
       * PDF. Desde 28/10/2026 a revisão
       * por IA é perguntada (acima) e vai só o que mudou desde a última gravação
       * e ainda não foi revisado. O que está marcado como "não se aplica" fica
       * de fora — não sai no documento. Sem revisão, vale só a regra de
       * maiúsculas.
       */
      let revisada = comPatchParaRevisao;
      if (querRevisao) {
        const { textos, falhou } = await revisarPendentes(pendentes);
        revisada = aplicarNaOs(comPatchParaRevisao, textos);
        if (falhou) await avisarFalhaRevisao();
      } else if (pendentes.length) {
        revisada = aplicarNaOs(comPatchParaRevisao, somenteMaiusculas(pendentes));
      }

      // Para devolver ao cadastro só o que esta edição mudou no fornecedor — e
      // nada quando a OS já estava emitida (a foto dela é de outro dia).
      const fornecedorAntes = fornecedorGravado.current;
      const jaEmitida = osEmitida(os!);
      const aSalvar: Os = {
        ...revisada,
        // A fase muda junto com o carimbo de quando ela mudou — é o que a tela
        // mostra em "com o financeiro desde…".
        faseEm: patch?.fase && patch.fase !== os!.fase ? new Date().toISOString() : os!.faseEm,
        status: status ?? os!.status,
        credenciamento: { ...os!.credenciamento, linkFormulario: linkCred },
        financeiro: { ...os!.financeiro, bvValor },
      };
      let salvo: Os;
      try {
        salvo = await repo.oss.salvar(aSalvar);
      } catch (e) {
        // A OS mudou por trás (a EC salva a atualiza; outra pessoa salvou): junta, não bloqueia.
        if ((e as Error).name !== "ConflitoEdicaoError") throw e;
        const juntada = await salvarJuntando(aSalvar);
        if (!juntada) return undefined;
        salvo = juntada;
      }
      iniciar(ecDepois ? aplicarAutoPreenchimento(salvo, ecDepois) : salvo);
      if (!jaEmitida) await devolverAoCadastro(salvo.fornecedor, fornecedorAntes);
      apagarRascunho(`os:${salvo.id}`);
      toast("OS salva.", "success");
      usePendencias.getState().carregar(true); // atualiza os badges de pendência
      guard.liberar();
      // Salvou: volta para a tela de visualização. Antes só a URL era
      // "navegada" — como é a mesma rota da edição, a pessoa continuava no
      // formulário aberto.
      setEditando(false);
      window.scrollTo({ top: 0 });
      navigate(`/ordens/${salvo.id}`);
      return salvo;
    } catch (e) {
      toast(`Erro ao salvar a OS: ${(e as Error).message}`, "danger");
      return undefined;
    } finally {
      setBusy(false);
    }
  }

  /* ------------------- Revisar, nova versão, cancelar, arquivar -------------------- */

  /** OS que já saiu de cena (cancelada ou arquivada): não se mexe mais nela. */
  const encerradaDoc = os != null && os.status === "Arquivada";

  /** O nome do item da EC, para a conferência falar de "Buffet" e não de um id. */
  const nomeDoItemEc = (ecLinhaId: string) => {
    const l = linhasConsolidadas.find((x) => x.id === ecLinhaId);
    return l?.item?.trim() || l?.descricao?.trim() || "(item sem nome)";
  };

  /**
   * Revisar: manda à IA SÓ os textos alterados ainda não revisados (28/10/2026)
   * e abre o comparativo do que mudou desde o último salvamento.
   */
  async function revisar() {
    const gravada = baseline ? (JSON.parse(baseline) as Os) : null;
    const pendentes = pendentesDeRevisao(camposDaOs(os!), camposDaOs(gravada ?? os!), jaRevisados);
    setRevisando(true);
    const { textos, falhou } = await revisarPendentes(pendentes);
    setRevisando(false);
    const corrigida = aplicarNaOs(os!, textos);
    setOs(corrigida);
    if (falhou) await avisarFalhaRevisao();
    else setJaRevisados(lembrarRevisados(jaRevisados, pendentes, textos));
    setRevisao(revisarOs(gravada, corrigida, nomeDoItemEc));
  }

  /**
   * GERAR NOVA VERSÃO da OS. A versão atual é ARQUIVADA automaticamente (é o
   * servidor que faz — `gerar_nova_versao_os`) e a nova nasce rascunho, já com
   * os dados gerais de HOJE do projeto. O que ainda não foi salvo aqui não entra.
   */
  async function gerarNovaVersaoOs() {
    if (!(await confirmar({
      titulo: "Gerar nova versão desta OS?",
      mensagem:
        "Ao gerar uma nova versão da OS, a versão atual será arquivada automaticamente." +
        (sujo ? " As alterações que você ainda não salvou não entram na nova versão." : ""),
      confirmarTexto: "Gerar nova versão",
    }))) return;
    setBusy(true);
    try {
      const viva = await comDadosAtuaisDoProjeto(ecCtx!);
      const todas = await repo.oss.porEc(ecCtx!.id);
      const versao = versaoOs(todas, ecCtx!.id, os!.fornecedor.cnpj, os!.fornecedor.razaoSocial);
      const numero = numeroOs(viva, os!.fornecedor, versao, undefined, os!.ecLinhaIds);
      const nova = await repo.oss.gerarNovaVersao(os!, { numero, projeto: viva.projeto, cliente: viva.cliente });
      toast(`Nova versão ${nova.numero} criada em rascunho. A anterior foi arquivada.`, "success");
      usePendencias.getState().carregar(true);
      guard.liberar();
      navigate(`/ordens/${nova.id}`);
    } catch (e) {
      toast(`Não foi possível gerar a nova versão: ${(e as Error).message}`, "danger");
    } finally {
      setBusy(false);
    }
  }

  /**
   * ARQUIVAR a OS — gesto de gente, com confirmação. A OS tem três status
   * (Ativa, Emitida, Arquivada — 18/11/2026); o "Cancelar OS" saiu: o que sai de
   * cena é arquivado, e para trocar fornecedor ou condição gera-se nova versão.
   * Grava a OS COMO ESTÁ NO BANCO, só com o status trocado: edição pendente não
   * vai junto por acidente.
   */
  async function arquivarOs() {
    if (!(await confirmar({
      titulo: "Arquivar esta OS?",
      mensagem: `A ${os!.numero} vai para o arquivo do projeto. Ela continua consultável, mas não pode mais ser editada nem gerar nova versão.`,
      confirmarTexto: "Arquivar OS",
      cancelarTexto: "Voltar",
      tom: "danger",
    }))) return;
    setBusy(true);
    try {
      const gravada = baseline ? (JSON.parse(baseline) as Os) : os!;
      await repo.oss.salvar({ ...gravada, status: "Arquivada" });
      toast("OS arquivada.", "success");
      usePendencias.getState().carregar(true);
      guard.liberar();
      navigate(`/ordens/${os!.id}`, { replace: true });
      navigate(0);
    } catch (e) {
      toast(`Não foi possível arquivar a OS: ${(e as Error).message}`, "danger");
    } finally {
      setBusy(false);
    }
  }

  /* ---------------- Grupos criados nesta OS (além de Logística e Infra) ------ */

  const adicionarGrupoExtra = () => {
    const novo = { id: novoId(), nome: "Novo grupo", itens: [] as ItemExtraOs[] };
    setOs((o) => (o ? { ...o, gruposExtras: [...(o.gruposExtras ?? []), novo] } : o));
    // O grupo nasce fora do campo de visão numa OS longa — a mesma régua dos
    // itens da EC e dos blocos do cronograma.
    destacarElemento(idBlocoGrupoExtra(novo.id), "novo");
  };

  const atualizarGrupoExtra = (id: string, patch: Partial<GrupoExtraOs>) =>
    setOs((o) =>
      o ? { ...o, gruposExtras: (o.gruposExtras ?? []).map((g) => (g.id === id ? { ...g, ...patch } : g)) } : o
    );

  const removerGrupoExtra = async (id: string) => {
    const grupo = (os?.gruposExtras ?? []).find((g) => g.id === id);
    if (grupo?.itens.length && !(await confirmar({
      titulo: `Excluir o grupo "${grupo.nome}"?`,
      mensagem: `Os ${grupo.itens.length} item(ns) dele saem da OS.`,
      confirmarTexto: "Excluir grupo",
    }))) return;
    setOs((o) => (o ? { ...o, gruposExtras: (o.gruposExtras ?? []).filter((g) => g.id !== id) } : o));
  };

  /**
   * Passa o bastão: grava a OS e a manda para a fase seguinte.
   *
   * A pendência de quem recebe nasce da própria fase (ver `os.fase`, em
   * `domain/pendencias`) — não há um "avisar fulano" à parte que possa ficar
   * para trás quando alguém devolve a OS.
   */
  async function avancarFase(destino: FaseOs, pergunta: { titulo: string; mensagem: string; confirmar: string }) {
    if (!(await confirmar({ titulo: pergunta.titulo, mensagem: pergunta.mensagem, confirmarTexto: pergunta.confirmar }))) return;
    await salvar(undefined, { fase: destino });
    setEditando(false);
  }

  /**
   * O botão da Produção. Na OS cultural — com ou sem contrato —, a OS vai
   * primeiro para a Direção de Produção revisar (11/11/2026, estendido em
   * 27/11/2026); na corporativa, direto para o Financeiro, como sempre.
   */
  async function enviarDaProducao() {
    if (validaContrato) {
      await avancarFase("direcao", {
        titulo: "Enviar esta OS para a Direção de Produção?",
        mensagem:
          "A Direção de Produção recebe uma pendência para revisar esta OS cultural. Os blocos da produção passam a leitura; depois da revisão a OS segue para o Financeiro. Você pode receber a OS de volta, se precisar.",
        confirmar: "Enviar à Direção de Produção",
      });
      return;
    }
    await avancarFase("financeiro", {
      titulo: "Enviar esta OS para a conclusão do Financeiro?",
      mensagem: "Os blocos da produção passam a leitura e a OS vira pendência da Coordenação Administrativo-Financeira. Você pode receber a OS de volta, se precisar.",
      confirmar: "Enviar ao Financeiro",
    });
  }

  /** A Direção de Produção valida o contrato e passa a OS ao Financeiro. */
  async function validarContrato() {
    if (!(await confirmar({
      titulo: "Enviar a OS para a Revisão da Coordenação Administrativo-Financeira?",
      mensagem:
        "A OS fica marcada como revisada pela Direção de Produção e vira pendência da Coordenação Administrativo-Financeira. Se algo precisar de ajuste da Produção, use \"Devolver à etapa anterior\".",
      confirmarTexto: "Enviar à Coordenação",
    }))) return;
    // Fica registrado QUEM validou e QUANDO — é o que a emissão confere.
    await salvar(undefined, {
      fase: "financeiro",
      contrato: { ...os!.contrato, validadoEm: new Date().toISOString(), validadoPor: nomeUsuario || "" },
    });
    setEditando(false);
  }

  /** Devolve a OS para a etapa anterior — acontece, e precisa ser explícito. */
  async function devolverFase() {
    const anterior = faseAnterior(fase, validaContrato);
    if (!anterior) return;
    if (!(await confirmar({
      titulo: "Devolver esta OS para a etapa anterior?",
      mensagem: `A OS volta para "${ROTULO_FASE[anterior]}" e a pendência passa para quem responde por aquela etapa.`,
      confirmarTexto: "Devolver",
    }))) return;
    // Voltou para quem monta ou para quem valida: a validação anterior não vale
    // mais — o contrato pode mudar e precisa ser validado de novo.
    const desfazValidacao = (anterior === "producao" || anterior === "direcao") && !!os!.contrato.validadoEm;
    await salvar(
      undefined,
      desfazValidacao
        ? { fase: anterior, contrato: { ...os!.contrato, validadoEm: undefined, validadoPor: undefined } }
        : { fase: anterior },
    );
  }

  /**
   * A CONVERSA DA OS GRAVA NA HORA (27/11/2026), como a da EC e a das abas do
   * projeto. Ela ficava só na tela até a OS inteira ser salva: quem respondia
   * com a OS em leitura — ou numa OS emitida, que nem se edita — perdia a
   * resposta, e a pendência continuava com quem já tinha respondido.
   *
   * A OS é relida antes de gravar, para a mensagem de outra pessoa que chegou
   * nesse meio-tempo não ser apagada. OS ainda não salva (sem id) guarda a
   * conversa na tela e a leva no primeiro salvamento.
   */
  async function gravarObservacoes(novas: Observacao[]) {
    const anteriores = os!.observacoes ?? [];
    setOs((o) => (o ? { ...o, observacoes: novas } : o)); // otimista: a conversa não espera o servidor
    if (!os!.id) return;
    try {
      const removidas = new Set(anteriores.filter((a) => !novas.some((n) => n.id === a.id)).map((a) => a.id));
      const noBanco = (await repo.oss.obter(os!.id))?.observacoes ?? [];
      const mescladas = noBanco.filter((o) => !removidas.has(o.id));
      for (const n of novas) {
        const i = mescladas.findIndex((m) => m.id === n.id);
        if (i >= 0) mescladas[i] = n;
        else mescladas.push(n);
      }
      const salvas = await repo.oss.salvarObservacoes(os!.id, mescladas);
      setOs((o) => (o ? { ...o, observacoes: salvas } : o));
      // A conversa já está gravada: não conta como alteração pendente da OS.
      setBaseline((b) => (b ? JSON.stringify({ ...(JSON.parse(b) as Os), observacoes: salvas }) : b));
      // A bolinha de quem ficou com a vez acende (ou apaga) na hora.
      usePendencias.getState().carregar(true);
    } catch (e) {
      const mensagem = (e as Error).message ?? "";
      // Banco ainda sem a função `salvar_observacoes_os` (migration não aplicada):
      // vale o comportamento antigo — a conversa fica na tela e é gravada com a OS.
      if (/salvar_observacoes_os|could not find the function|PGRST202/i.test(mensagem)) {
        toast("Observação anotada: ela será gravada quando a OS for salva.", "info");
        return;
      }
      setOs((o) => (o ? { ...o, observacoes: anteriores } : o));
      toast(`Não foi possível salvar a observação: ${mensagem}`, "danger");
    }
  }

  /**
   * EMITIR a OS — o fim do ciclo EC → OS → EC.
   *
   * Duas coisas acontecem juntas, e é isso que fecha o circuito: a OS vira
   * "Emitida" e os itens da EC que ela consolida passam de "Emitir" para "OK"
   * (RPC `marcar_itens_da_os_como_emitidos`; pela tela não daria, porque quem
   * emite não tem escrita em `ec_linhas`).
   *
   * Antes disso, a trava do check-list: *"o sistema não pode permitir que uma OS
   * seja emitida se existir alguma pendência a ela relacionada"*. Note que ela é
   * de EMISSÃO, e não de salvamento — salvar segue livre, como ficou combinado
   * em 10/09: quem monta o documento raramente tem todas as respostas na mesma
   * sessão.
   */
  async function emitirOs() {
    const abertas = pendenciasAbertasDaOs;
    if (abertas.length) {
      irParaPendencia(abertas[0]);
      toast(
        `Esta OS tem ${abertas.length} pendência(s) em aberto (${abertas.slice(0, 2).map((p) => p.titulo).join("; ")}${abertas.length > 2 ? "…" : ""}). Resolva-as antes de emitir.`,
        "danger"
      );
      return;
    }
    // A contratação precisa estar fechada: forma escolhida em todo item, com
    // valor, e a mesma forma na OS inteira.
    if (problemasContratacao.length) {
      destacarElemento(ID_FORMAS_PAGAMENTO, "pendencia");
      toast(`Falta fechar a contratação: ${problemasContratacao[0]}${problemasContratacao.length > 1 ? ` (+${problemasContratacao.length - 1})` : ""}`, "danger");
      return;
    }
    // A FORMA DE PAGAMENTO é obrigatória (27/11/2026): sem ela o Financeiro não sabe
    // por onde pagar. Só é cobrada de quem enxerga o bloco de faturamento.
    if (verFinanceiro && !meioPagamento) {
      destacarElemento(ID_FORMA_PAGAMENTO, "pendencia");
      toast("Antes de emitir, escolha a Forma de Pagamento nos Dados Emissão Faturamento.", "danger");
      return;
    }
    // CONTRATO PENDENTE (27/11/2026): OS com contrato não sai sem ele. Vale o
    // conteúdo de AGORA — contrato emitido e depois alterado (ou herdado de
    // uma versão anterior da OS) precisa ser emitido de novo antes da OS.
    if (haContrato) {
      let emitido = !!os!.contrato.versaoEmitida;
      if (emitido && !editando) {
        try {
          emitido = (await prepararContrato()).jaEmitido;
        } catch {
          // Sem conseguir montar o contrato para comparar, vale o que está gravado.
        }
      }
      if (!emitido) {
        toast(
          os!.contrato.versaoEmitida
            ? "O contrato mudou desde a última emissão. Use \"Emitir Contrato PDF\" antes de emitir a OS."
            : "Esta OS tem contrato e ele ainda não foi emitido. Use \"Emitir Contrato PDF\" antes de emitir a OS.",
          "danger"
        );
        return;
      }
    }
    // PROJETO INCENTIVADO incompleto nos Dados Gerais (18/11/2026): a OS só lê
    // esses dados de lá, e emitir sem eles mandaria a nota (e o contrato) sem o
    // projeto, a lei ou o código. Antes havia um nome provisório e a lei
    // padrão no lugar — agora o que falta é dito, e se completa lá.
    if (faltaIncentivo.length) {
      toast(`Antes de emitir, preencha nos Dados Gerais do projeto: ${faltaIncentivo.join(", ")}.`, "danger");
      return;
    }
    // OS cultural que não passou pela Direção de Produção (as que já estavam no
    // Financeiro antes de a etapa valer para elas, por exemplo): emitir pede
    // confirmação, e o caminho certo é devolver para a revisão. Com ou sem
    // contrato (27/11/2026).
    if (contratoCultural && !os!.contrato.validadoEm) {
      if (!(await confirmar({
        titulo: "Esta OS não passou pela revisão da Direção de Produção",
        mensagem:
          "Esta OS é cultural e não passou pela revisão da Direção de Produção. O caminho certo é \"Devolver à etapa anterior\" até ela. Emitir assim mesmo?",
        confirmarTexto: "Emitir sem revisão",
      }))) return;
    }
    if (!(await confirmar({
      titulo: `Emitir a OS ${os!.numero}?`,
      mensagem:
        "Baixar o PDF é emitir a OS: ela passa a Emitida, os itens da EC que ela consolida ficam com a OS em OK, " +
        "o PDF é salvo na pasta do projeto e abre para você enviar ao fornecedor. Depois disso, o que mudar exige uma nova versão.",
      confirmarTexto: "Emitir e baixar PDF",
    }))) return;
    const emitida = await salvar("Emitida", { fase: "emitida" });
    if (!emitida) return;
    try {
      await repo.oss.fecharItensNaEc(emitida.id);
    } catch (e) {
      toast(`A OS foi emitida, mas os itens da EC não foram fechados: ${(e as Error).message}`, "warning");
    }
    setEditando(false);
    await entregarPdf(emitida);
  }

  /**
   * O PDF da OS (27/11/2026): salvo na pasta do projeto, baixado e aberto numa aba.
   * Só existe para a OS EMITIDA — baixar o PDF de uma OS em andamento é emiti-la.
   */
  async function entregarPdf(alvo: Os) {
    setBusy(true);
    try {
      const pasta = await entregarOsPdf(alvo, ecCtx!, { restrito: verValoresEc, naPasta: true });
      if (pasta?.status === "ok") toast("PDF da OS salvo na pasta do projeto.", "success");
      else if (pasta?.status === "ja-existia") toast("Esta versão do PDF já estava na pasta do projeto.", "info");
      else if (pasta?.status === "sem-pasta") toast("O projeto não tem o link da pasta nos Dados Gerais: o PDF foi só baixado.", "warning");
      else if (pasta?.status === "erro") toast(`O PDF foi baixado, mas não foi salvo na pasta do projeto: ${pasta.erro}`, "warning");
    } catch (e) {
      toast(`Não foi possível gerar o PDF da OS: ${(e as Error).message}`, "danger");
    } finally {
      setBusy(false);
    }
  }

  /** BAIXAR PDF: emitida, entrega o arquivo; em andamento, é a emissão — de quem emite, na vez do Back-office. */
  async function baixarPdf() {
    if (!os) return;
    if (osEmitida(os)) return void (await entregarPdf(os));
    if (os.status === "Arquivada") return toast("OS arquivada não é emitida: abra a versão vigente.", "info");
    if (!podeEmitir || fase !== "backoffice") {
      return toast("Baixar o PDF emite a OS, e a emissão é do Back-office, na etapa de emissão. Para conferir antes, use \"OS PDF\".", "info");
    }
    if (editando && sujo) return toast("Salve a OS antes de emiti-la: o PDF sai do que está gravado.", "info");
    await emitirOs();
  }

  return (
    <FaseDaOsCtx.Provider value={encerradaDoc ? null : fase}>
    <PageShell
      breadcrumb={
        <button onClick={() => navigate(`/estimativas/${ecCtx.id}`)} className="hover:text-ink">{rotuloNumeroEc(ecCtx.numero)}</button>
      }
      // O NÚMERO é o título, como na EC. Ele aparecia três vezes no mesmo bloco
      // — na trilha, no subtítulo e implícito no título genérico "Ordem de
      // Serviço" —, gastando uma linha do cabeçalho grudado para repetir. Que
      // documento é este, a barra do projeto já diz: a aba OS está acesa.
      title={os.numero}
      titleAdornment={
        <>
          <Badge tom={tomStatusOs[os.status]}>{os.status}</Badge>
          {/* O ID da OS, discreto ao lado do status (27/11/2026): o nome é longo e
              parecido entre versões; o número é o que separa uma da outra. */}
          {typeof os.codigo === "number" && os.codigo > 0 && (
            <span className="text-[12px] font-bold tracking-[0.06em] text-ink-3 tabular-nums" title="ID da OS">
              ID {String(os.codigo).padStart(4, "0")}
            </span>
          )}
        </>
      }
      legenda={<LegendaProjeto info={os.projeto ?? ecCtx.projeto} projetoId={ecCtx.projetoId} />}
      // O segundo cabeçalho do projeto: a OS é uma página interna dele, e sem
      // esta barra quem entrava aqui perdia toda a referência de onde estava.
      subabas={ecCtx.projetoId ? <BarraProjeto projetoId={ecCtx.projetoId} atual="os" /> : undefined}
      acoes={
        /*
         * O MENU DA OS, como o da EC (15/09/2026).
         *
         * Eram quatro comandos soltos — Recolher, Baixar PDF, Salvar, Disparar —
         * numa tela que estava sempre em edição. Agora ele acompanha o estado do
         * documento: em leitura, oferece abrir a edição e o PDF; em edição,
         * Revisar e Salvar; e, quando a fase muda de mãos, o botão que passa o
         * bastão, que é o comando principal daquele momento.
         *
         * A OS não é enviada pelo sistema (23/11/2026): não há "Disparar OS"
         * nem e-mail ao fornecedor. O documento é o PDF, visualizado e impresso.
         */
        <>
        {/* Mesma barra da EC (28/10/2026): "Voltar ao projeto" à esquerda e os
            comandos alinhados à direita — antes eles ficavam ao lado do título
            e, com o número longo da OS, caíam no meio da tela. */}
        <button onClick={() => navigate(ecCtx.projetoId ? `/projetos/${ecCtx.projetoId}?aba=os` : "/projetos")} className="inline-flex items-center gap-1.5 text-sm text-ink-2 hover:text-ink font-semibold shrink-0">
          <IcBack width={16} height={16} /> Voltar ao projeto
        </button>
        <div className="flex gap-2 flex-wrap justify-end ml-auto">
          {/* A ORDEM é a do menu da EC (29/09/2026): Editar OS (ou, em edição,
              Revisar + Salvar) · Gerar Nova Versão · Cancelar · Arquivar · PDF.
              Cada bloco abre e fecha pela seta do próprio cabeçalho. */}
          {!editando && (podeEditar || editaFinOs || podeValidarContrato) && !emitida && !encerradaDoc && (
            <Button
              size="sm"
              icon={<IcPencil width={15} height={15} />}
              // Travado por outra pessoa: o botão fica desligado com o motivo à
              // mão, em vez de abrir a edição e recusar o salvamento no fim.
              disabled={trava.travado}
              title={trava.travado ? trava.aviso : undefined}
              onClick={() => setEditando(true)}
            >
              Editar OS
            </Button>
          )}

          {/* OS EMITIDA: só o cronograma se edita (18/11/2026). */}
          {!editando && !editandoCronograma && emitida && !encerradaDoc && (podeEditar || podeEmitir) && (
            <Button
              size="sm"
              icon={<IcPencil width={15} height={15} />}
              disabled={trava.travado}
              title={trava.travado ? trava.aviso : "Ajusta datas, horários e etapas do fornecedor sem gerar nova versão da OS"}
              onClick={() => setEditandoCronograma(true)}
            >
              Editar cronograma
            </Button>
          )}
          {editandoCronograma && (
            <>
              <Button
                variant="text"
                size="sm"
                disabled={busy}
                onClick={async () => {
                  if (!(await podeDescartar(sujo))) return;
                  if (os.id) apagarRascunho(`os:${os.id}`);
                  if (baseline) setOs(JSON.parse(baseline));
                  setEditandoCronograma(false);
                }}
              >
                Cancelar edição
              </Button>
              <Button size="sm" onClick={() => void salvarCronograma()} disabled={busy}>
                {busy ? "Salvando…" : "Salvar cronograma"}
              </Button>
            </>
          )}

          {/* Aguarde no meio da tela enquanto salva, revisa ou muda de etapa. */}
          {busy && <CarregandoTela texto="Salvando…" />}
          {revisando && <CarregandoTela texto="Revisando os textos…" />}

          {/* EDIÇÃO: um botão para cada função. Revisar mostra o que mudou antes
              de gravar; Salvar grava. */}
          {editando && (
            <>
              {/* CANCELAR EDIÇÃO (28/10/2026): joga fora o que foi digitado e
                  volta a OS salva, em leitura. Pergunta antes se há alteração. */}
              <Button
                variant="text"
                size="sm"
                disabled={busy}
                onClick={async () => {
                  if (!(await podeDescartar(sujo))) return;
                  if (!os.id) {
                    guard.liberar();
                    navigate(`/estimativas/${ecCtx.id}`);
                    return;
                  }
                  apagarRascunho(`os:${os.id}`);
                  if (baseline) {
                    const gravada = JSON.parse(baseline) as Os;
                    setOs(gravada);
                    // A busca automática volta a partir do fornecedor gravado.
                    cnpjBuscado.current = onlyDigits(gravada.fornecedor.cnpj);
                    setCnpjMsg("");
                  }
                  setEditando(false);
                }}
              >
                Cancelar edição
              </Button>
              <Button variant="secondary" size="sm" onClick={() => void revisar()} disabled={busy || revisando} title="Corrige a ortografia dos textos alterados (IA) e mostra o que mudou desde o último salvamento">
                {revisando ? "Revisando…" : "Revisar"}
              </Button>
              <Button size="sm" onClick={() => void salvar()} disabled={busy}>
                {busy ? "Salvando…" : "Salvar"}
              </Button>
            </>
          )}

          {os.id && podeEditar && !encerradaDoc && (
            <Button variant="secondary" size="sm" icon={<IcCopy width={15} height={15} />} disabled={busy} onClick={() => void gerarNovaVersaoOs()}>
              Gerar Nova Versão OS
            </Button>
          )}
          {os.id && (podeEditar || editaFinOs) && os.status !== "Arquivada" && (
            <Button variant="secondary" size="sm" disabled={busy} onClick={() => void arquivarOs()}>
              Arquivar OS
            </Button>
          )}

          <Button
            data-tour="baixar-pdf"
            variant="secondary"
            size="sm"
            icon={<IcEye width={16} height={16} />}
            onClick={() => {
              if (!os.id) return toast("Salve a OS antes de ver o PDF.", "info");
              // Abre a VISUALIZAÇÃO do PDF; imprimir é um botão de lá (23/11/2026).
              navigate(`/ordens/${os.id}/imprimir`);
            }}
          >
            OS PDF
          </Button>

          {/* OS SIMPLIFICADA DO FINANCEIRO (04/12/2026): fornecedor, item, faturamento e
              acertos, para o diretor financeiro. Permissão própria: oss · resumo_financeiro. */}
          {podeAcao("oss", "resumo_financeiro") && os.id && ecCtx && (
            <Button
              variant="secondary"
              size="sm"
              icon={<IcDownload width={16} height={16} />}
              title="Baixa o PDF resumido para o diretor financeiro: fornecedor, item, faturamento e acertos financeiros"
              onClick={() => {
                if (sujo) return toast("Salve a OS antes de baixar o resumo: o PDF sai do que está gravado.", "info");
                void baixarOsSimplificada(os, ecCtx).catch((e) => toast(`Não foi possível gerar o resumo: ${(e as Error).message}`, "danger"));
              }}
            >
              OS Simplificada
            </Button>
          )}

          {/* CONTRATO EM PDF (11/11/2026) — o documento que o fornecedor assina,
              nos modelos Corporativo e Cultural da casa. Só aparece quando a EC
              pediu contrato. "Visualizar" confere antes; "Emitir" envia o PDF
              para a pasta do projeto, na versão seguinte se algo mudou. */}
          {haContrato && (
            <>
              <Button
                variant="secondary"
                size="sm"
                icon={<IcDoc width={15} height={15} />}
                disabled={gerandoContrato}
                onClick={() => void visualizarContrato()}
              >
                {gerandoContrato ? "Gerando…" : "Visualizar Contrato"}
              </Button>
              {os.id && (
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<IcDoc width={15} height={15} />}
                  disabled={gerandoContrato}
                  onClick={() => void emitirContrato()}
                >
                  Emitir Contrato PDF
                </Button>
              )}
            </>
          )}

          {/* A PASSAGEM DE BASTÃO — o comando principal de cada fase. */}
          {podeEditar && fase === "producao" && os.id && !encerradaDoc && (
            <Button size="sm" icon={<IcSend width={15} height={15} />} disabled={busy} onClick={() => void enviarDaProducao()}>
              {validaContrato ? "Enviar OS para Revisão da Direção" : "Enviar OS para Revisão da Coordenação Administrativo-Financeira"}
            </Button>
          )}
          {/* DIREÇÃO DE PRODUÇÃO (11/11/2026): confere os Dados para Contrato da
              OS cultural e passa a OS ao Financeiro. */}
          {podeValidarContrato && fase === "direcao" && !encerradaDoc && (
            <Button size="sm" icon={<IcCheck width={15} height={15} />} disabled={busy} onClick={() => void validarContrato()}>
              Enviar OS para Revisão da Coordenação Administrativo-Financeira
            </Button>
          )}
          {editaFinOs && fase === "financeiro" && !encerradaDoc && (
            <Button
              size="sm"
              icon={<IcSend width={15} height={15} />}
              disabled={busy}
              onClick={() => void avancarFase("backoffice", {
                titulo: "Enviar esta OS para emissão pelo Back-office?",
                mensagem: "A OS vira pendência do Back-office, que a emite. Emissão e faturamento continuam editáveis até a emissão.",
                confirmar: "Enviar ao Back-office",
              })}
            >
              Enviar OS para Emissão Back-Office
            </Button>
          )}
          {/* A emissão é do BACK-OFFICE, e pede a chave dela (`oss.emitir`).
              Com `oss.editar`, quem monta a OS — a Produção — emitiria o
              documento que a fase acabou de tirar das mãos dela. */}
          {/* BAIXAR PDF = EMITIR (27/11/2026): na vez do Back-office, o mesmo
              clique emite, salva na pasta do projeto e abre o PDF. Emitida, só
              entrega o arquivo de novo. */}
          {podeEmitir && fase === "backoffice" && !encerradaDoc && (
            <Button size="sm" icon={<IcDownload width={15} height={15} />} disabled={busy} onClick={() => void baixarPdf()}>
              Baixar PDF e emitir OS
            </Button>
          )}
          {emitida && !encerradaDoc && (
            <Button variant="secondary" size="sm" icon={<IcDownload width={15} height={15} />} disabled={busy} onClick={() => void baixarPdf()}>
              Baixar PDF
            </Button>
          )}
          {fase !== "producao" && !emitida && !encerradaDoc && (podeEditar || editaFinOs || podeValidarContrato) && (
            <Button variant="text" size="sm" disabled={busy} onClick={() => void devolverFase()}>
              Devolver à etapa anterior
            </Button>
          )}

        </div>
      </>}
    >
      <AvisoTravaEdicao trava={trava} />

      {/* ONDE A OS ESTÁ (28/10/2026): a linha do tempo das quatro etapas, no
          alto — antes era uma faixa de texto aqui e o bloco "Status OS" no fim
          da tela. A etapa atual tem uma aura girando; as concluídas, um check.
          Embaixo, o que a etapa espera (sem isso os campos em cinza pareceriam
          defeito) e as pendências que travam a emissão, que levam ao campo. */}
      <section
        aria-label="Etapa da OS"
        className={cx(
          "mb-4 rounded-card border px-4 pt-4 pb-3 shadow-card",
          emitida ? "border-success/40 bg-success-soft/40" : "border-border-soft bg-surface"
        )}
      >
        <Stepper value={encerradaDoc ? -1 : fasesDoCaminho(validaContrato).indexOf(fase)}>
          {fasesDoCaminho(validaContrato).map((f, i, etapas) => (
            <StepperItem key={f} step={i} completed={emitida && !encerradaDoc} className="relative flex-1 !flex-col">
              <StepperTrigger asChild className="flex-col gap-2 text-center">
                <StepperIndicator />
                <div className="space-y-0.5 px-1">
                  <StepperTitle>{TITULO_ETAPA_OS[f]}</StepperTitle>
                  <StepperDescription className="max-sm:hidden">{DESCRICAO_ETAPA_OS[f]}</StepperDescription>
                </div>
              </StepperTrigger>
              {i < etapas.length - 1 && (
                <StepperSeparator className="absolute top-4 left-[calc(50%+1.5rem)] right-[calc(-50%+1.5rem)] -order-1 m-0 -translate-y-1/2 !w-auto !flex-none" />
              )}
            </StepperItem>
          ))}
        </Stepper>
        <div className="mt-3 pt-2.5 border-t border-border-soft flex items-center gap-x-3 gap-y-1 flex-wrap text-[12.5px] text-ink-2">
          <span>{ESPERANDO_FASE[fase]}</span>
          {os.faseEm && <span className="text-ink-3">desde {dataBR(os.faseEm)}</span>}
          {!editando && !emitida && !encerradaDoc && (podeEditar || editaFinOs || podeValidarContrato) && (
            <span className="ml-auto text-ink-3">Modo leitura</span>
          )}
        </div>
        {!emitida && !encerradaDoc && (problemasContratacao.length > 0 || pendenciasAbertasDaOs.length > 0) && (
          <ul className="mt-2 space-y-0.5 text-[12.5px]">
            {problemasContratacao.map((m) => (
              <li key={m}>
                <button type="button" className="text-left text-danger font-bold hover:underline" onClick={() => destacarElemento(ID_FORMAS_PAGAMENTO, "pendencia")}>{m}</button>
              </li>
            ))}
            {pendenciasAbertasDaOs.map((p) => (
              <li key={p.id}>
                <button type="button" className="text-left text-danger font-bold hover:underline" onClick={() => irParaPendencia(p)}>{p.titulo}</button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* A PÍLULA DAS MINHAS PENDÊNCIAS (03/12/2026, Marisa): a mesma da EC, no canto de baixo,
          saltando entre as pendências desta OS — observações com a vez da pessoa, campos a
          preencher, cronograma. Vale também para a OS emitida, onde a lista acima não aparece. */}
      <NavegadorPendencias pendencias={pendenciasAbertasDaOs} />

      <div className="space-y-4">
        {/* A CONVERSA vem primeiro (pedido de 09/09/2026), e com o mesmo rótulo
            da EC: quem abre uma OS costuma abrir por causa do que foi dito nela
            — "o fornecedor mudou o valor", "falta o Pix" —, e no fim da tela
            isso ficava atrás de quinze blocos. Não sai em documento, e-mail nem
            planilha: é o corredor da equipe. */}
        <CardConversa
          ancora={os.id}
          ancoraDom={idAncoraPendencia(os.id)}
          observacoes={os.observacoes}
          usuarios={usuarios}
          minhas={pendenciasDoUsuario.filter((x) => x.tipo === "os.observacao" && x.osId === os.id).length}
          onChange={(observacoes) => void gravarObservacoes(observacoes)}
        />

        {/* OS BLOCOS DA PRODUÇÃO ficam em leitura assim que a OS passa adiante.
            `fieldset disabled` trava input, select, textarea e botão de uma vez,
            sem cada campo precisar saber da fase — o mesmo recurso da aba Dados
            Gerais do projeto. Não é aviso: é o valor não mudando embaixo de quem
            já o usou para emitir a nota. */}
        <fieldset disabled={!mexeProducao} className="space-y-4 min-w-0 disabled:opacity-100">

        {/* Cabeçalho do modelo em Excel */}
        <CardOs secao="Ordem de Serviço" area="Produção">
          <LinhaOs label="Número da OS"><Auto v={os.numero} /></LinhaOs>
          <LinhaOs label="Projeto"><Auto v={os.projeto.titulo} /></LinhaOs>
          <LinhaOs label="Data de emissão"><Auto v={dataBR(os.criadoEm)} /></LinhaOs>
          {/* A linha "Status da OS" saiu daqui (15/09/2026): o selo já está no
              cabeçalho da página, ao lado do número, e na listagem. Dentro do
              documento ele gastava uma linha para repetir o que a tela inteira
              diz — e status não é conteúdo de ordem de serviço. */}
          <LinhaOs label="Itens consolidados"><Auto v={`${os.ecLinhaIds.length} linha(s) da EC`} /></LinhaOs>
        </CardOs>

        {/* DADOS DO CLIENTE — automático da EC */}
        <CardOs secao="Dados do Cliente" area="Produção">
          <LinhaOs label="Cliente"><Auto v={os.cliente.nome} /></LinhaOs>
          <LinhaOs label="Razão Social"><Auto v={os.cliente.razaoSocial} /></LinhaOs>
          <LinhaOs label="Endereço"><Auto v={os.cliente.endereco} /></LinhaOs>
          <LinhaOs label="CNPJ/CPF"><Auto v={os.cliente.cnpjCpf} /></LinhaOs>
          <LinhaOs label="Inscrição Estadual"><Auto v={os.cliente.inscricaoEstadual} /></LinhaOs>
          <LinhaOs label="Inscrição Municipal"><Auto v={os.cliente.inscricaoMunicipal} /></LinhaOs>
        </CardOs>

        {/* DADOS DO PROJETO — automático da EC, com o cronograma do projeto */}
        <CardOs secao="Dados do Projeto" area="Produção">
          <LinhaOs label="Título"><Auto v={os.projeto.titulo} /></LinhaOs>
          <LinhaOs label="Modalidade"><Auto v={os.projeto.modalidade} /></LinhaOs>
          {/* Os campos que aparecem na NF, no lugar do antigo "Incentivos Fiscais"
              (29/09/2026) — automáticos dos Dados Gerais do projeto. Projeto
              anterior a eles cai no texto único de antes. */}
          {/* PROJETO INCENTIVADO (11/11/2026): os três campos dos Dados Gerais,
              como lá — só em OS de EC cultural. No corporativo não existem. */}
          {osIncentivada(os) && (
            <>
              <LinhaOs label="Nome do Projeto Incentivado" hint="(dos Dados Gerais)"><Auto v={incentivoNota.projetoIncentivado} /></LinhaOs>
              <LinhaOs label="Código do Projeto Incentivado" hint="(dos Dados Gerais)"><Auto v={incentivoNota.codigoProjetoIncentivado} /></LinhaOs>
              <LinhaOs label="Lei de Incentivo à Cultura" hint="(dos Dados Gerais)"><Auto v={incentivoNota.leiIncentivo} /></LinhaOs>
              <AvisoIncentivo faltando={faltaIncentivo} link={linkDadosGerais} />
            </>
          )}
          {/* Plural no rótulo porque o evento de vários dias é o caso comum, e
              porque aqui saem TODAS as faixas do cronograma — não só a primeira,
              que é o que os campos legados `evento`/`horario` guardam. */}
          <LinhaOs label="Data(s)"><Auto v={datasDoEvento(os.projeto)} /></LinhaOs>
          <LinhaOs label="Horário(s)"><Auto v={horariosDoEvento(os.projeto)} /></LinhaOs>
          {/* Endereço logo abaixo do Local: os dois são a mesma informação, e com
              o Nº de Participantes no meio a leitura quebrava. */}
          <LinhaOs label="Local"><Auto v={os.projeto.local} /></LinhaOs>
          <LinhaOs label="Endereço do Local"><Auto v={os.projeto.enderecoLocal} /></LinhaOs>
          <LinhaOs label="Nº Participantes"><Auto v={os.projeto.participantes ?? ""} /></LinhaOs>
          <LinhaOs label="Produtora Responsável"><Auto v={os.projeto.produtoraResponsavel} /></LinhaOs>
          <LinhaOs label="Telefone"><Auto v={os.projeto.telefoneProdutora} /></LinhaOs>
          <LinhaOs label="E-mail"><Auto v={os.projeto.emailProdutora} /></LinhaOs>
          <LinhaOs label="Cronograma do Projeto">
            <div className="py-2 space-y-1">
              {etapasProjeto.length > 0 ? (
                etapasProjeto.map(({ key, label, faixas }) => (
                  <div key={key} className="text-sm text-ink">
                    <span className="font-bold">{label}</span>
                    {" — "}
                    {faixas
                      .map((f) =>
                        [dataBR(f.data), [f.inicio, f.fim].filter(Boolean).join(" às ")]
                          .filter(Boolean)
                          .join(" · ")
                      )
                      .join("  |  ")}
                  </div>
                ))
              ) : (
                <p className="text-[12.5px] text-ink-3">Sem cronograma preenchido no projeto.</p>
              )}
            </div>
          </LinhaOs>
        </CardOs>

        {/* DADOS DO FORNECEDOR */}
        <CardOs
          secao="Dados do Fornecedor"
          area="Produção"
          acaoSoAberto
          acaoSecao={
            <Button variant="soft" size="sm" icon={<IcSearch width={15} height={15} />} onClick={() => void consultar()} disabled={busy || consultandoCnpj || !flags.consultaCnpj}>
              {consultandoCnpj ? "Consultando…" : "Consultar CNPJ"}
            </Button>
          }
        >
          {cnpjMsg && <div className="m-3 text-[12.5px] text-info bg-info-soft rounded-btn px-3 py-2">{cnpjMsg}</div>}
          {/* O aviso vem ANTES do "Salvar", e não como surpresa depois dele: a
              troca não é uma edição, e quem está mexendo precisa saber disso
              enquanto ainda pode desfazer. */}
          {trocouFornecedor && (
            <div className="m-3 text-[12.5px] font-semibold text-warning bg-warning-soft rounded-btn px-3 py-2">
              Esta OS está {os.status.toLowerCase()} em nome de{" "}
              {fornecedorGravado.current?.nomeFantasia || fornecedorGravado.current?.razaoSocial || "outro fornecedor"}.
              Ao salvar, ela será arquivada e uma nova versão será criada com o fornecedor novo.
            </div>
          )}
          <LinhaOs label="Fornecedor" hint="(nome fantasia)"><Input formato="titulo" value={os.fornecedor.nomeFantasia ?? ""} onChange={(e) => updF({ nomeFantasia: e.target.value })} /></LinhaOs>
          <LinhaOs label="CNPJ/CPF"><Input value={os.fornecedor.cnpj} onChange={(e) => updF({ cnpj: maskCpfCnpjInput(e.target.value) })} inputMode="numeric" placeholder="00.000.000/0000-00" /></LinhaOs>
          <LinhaOs label="Perfil" hint="(regime tributário)">
            <Select value={os.fornecedor.perfilTributario} onChange={(e) => updF({ perfilTributario: e.target.value })}>
              <option value="">Selecione…</option>
              {opcoesPerfilTributario(os.fornecedor.perfilTributario).map((perfil) => (
                <option key={perfil}>{perfil}</option>
              ))}
            </Select>
          </LinhaOs>
          <LinhaOs label="Razão Social"><Input formato="titulo-empresa" value={os.fornecedor.razaoSocial} onChange={(e) => updF({ razaoSocial: e.target.value })} /></LinhaOs>
          <LinhaOs label="Endereço"><EnderecoCampos value={os.fornecedor.endereco} onChange={(endereco) => updF({ endereco })} /></LinhaOs>
          <LinhaOs label="Inscrição Estadual"><Input value={os.fornecedor.inscricaoEstadual} onChange={(e) => updF({ inscricaoEstadual: e.target.value })} /></LinhaOs>
          <LinhaOs label="Inscrição Municipal">
            <InscricaoMunicipalInput
              value={os.fornecedor.inscricaoMunicipal}
              onChange={(inscricaoMunicipal) => updF({ inscricaoMunicipal })}
            />
          </LinhaOs>
          {/* Os dados bancários foram para os Dados para Faturamento (27/11/2026):
              só aparecem quando a forma de pagamento é "Dados bancários". */}
          <LinhaOs label="Representante"><Input formato="titulo" value={os.fornecedor.representante} onChange={(e) => updF({ representante: e.target.value })} /></LinhaOs>
          <LinhaOs label="Telefone" obrigatorio><TelefoneInput value={os.fornecedor.telefone} onChange={(v) => updF({ telefone: v })} /></LinhaOs>
          <LinhaOs label="E-mail" obrigatorio><Input value={os.fornecedor.email} onChange={(e) => updF({ email: e.target.value })} /></LinhaOs>
        </CardOs>

        {/* O bloco de cima é da PRODUÇÃO; o Detalhamento tem partes dela e uma do
            FINANCEIRO (a escolha da forma de pagamento), e um `fieldset`
            desabilitado não se reabre por dentro — então a trava da produção é
            fechada aqui e reaberta em volta de cada parte que é dela. */}
        </fieldset>

        {/* DETALHAMENTO DA CONTRATAÇÃO */}
        <CardOs secao={SECAO_DETALHAMENTO} area="Produção">
          <fieldset disabled={!mexeProducao} className="min-w-0 border-0 p-0 m-0 disabled:opacity-100">
          <LinhaOs label="Modalidade" obrigatorio>
            <Select
              value={os.modalidade}
              erro={!os.modalidade}
              onChange={(e) => setOs((o) => (o ? { ...o, modalidade: e.target.value as Modalidade } : o))}
            >
              <option value="">Selecione…</option>
              {MODALIDADES.map((m) => <option key={m}>{m}</option>)}
            </Select>
            {!os.modalidade && modalidadeSugerida && (
              <button
                type="button"
                onClick={() => setOs((o) => (o ? { ...o, modalidade: modalidadeSugerida } : o))}
                className="mt-1.5 inline-flex items-center gap-1.5 text-[12px] font-bold text-primary-dark hover:underline"
              >
                <IcSpark width={13} height={13} /> Sugestão pelos itens: {modalidadeSugerida} — aplicar
              </button>
            )}
            {!os.modalidade && (
              <p className="mt-1 text-[12px] font-semibold text-danger">
                Informe a modalidade — ela vai no documento que o fornecedor recebe.
              </p>
            )}
          </LinhaOs>
          <LinhaOs label="Itens da EC" hint={`(${linhasConsolidadas.length} consolidado(s) — origem do descritivo)`}>
            <div className="py-2 space-y-1.5">
              {linhasConsolidadas.map((l) => (
                <div key={l.id} className="text-sm">
                  <span className="font-bold text-ink">{l.item || "—"}</span>
                  <span className="text-[12px] text-ink-3"> · {l.grupo}</span>
                  {l.descricao && <div className="text-[12px] text-ink-2">{l.descricao}</div>}
                </div>
              ))}
            </div>
          </LinhaOs>

          </fieldset>

          {/* A DEFINIÇÃO da contratação, item a item. A EC levanta o preço de
              cada forma; aqui se fecha qual vale, por quanto e com que BV — é
              esta OS que vira contrato com o fornecedor. Os valores já chegam
              preenchidos da EC e seguem editáveis. Só quem enxerga o financeiro
              vê e mexe (mesma regra do resto dos valores). */}
          {verFinanceiro && (
            <fieldset disabled={!mexeFinanceiro} className="min-w-0 border-0 p-0 m-0 disabled:opacity-100">
            <LinhaOs
              label="Formas de pagamento"
              obrigatorio
              hint="(valores e BV vêm da EC — o Financeiro escolhe UMA forma por item)"
            >
              <div id={ID_FORMAS_PAGAMENTO} className="py-1.5 space-y-2">
                {/* Dentro do Detalhamento (da Produção), esta linha é do Financeiro. */}
                <EtiquetaArea area="Financeiro" tambem="Produção" />
                {problemasContratacao.length > 0 && (
                  <div className="rounded-btn bg-warning-soft px-3 py-2 text-[12.5px] text-ink">
                    <p className="font-bold text-warning">Falta resolver antes de emitir:</p>
                    <ul className="list-disc pl-5 mt-0.5">
                      {problemasContratacao.map((m) => <li key={m}>{m}</li>)}
                    </ul>
                  </div>
                )}
                {os.itens.map((i) => {
                  const l = linhasConsolidadas.find((x) => x.id === i.ecLinhaId);
                  return (
                    <ItemContratacao
                      key={i.ecLinhaId}
                      item={i}
                      nome={l?.item?.trim() || l?.descricao?.trim() || "(item sem nome)"}
                      grupo={l?.grupo ?? ""}
                      descricao={l?.descricao ?? ""}
                      podeEscolher={mexeFinanceiro}
                      onUpd={(patch) => updItem(i.ecLinhaId, patch)}
                    />
                  );
                })}
                {!os.itens.length && (
                  <p className="text-[12.5px] text-ink-3">Esta OS não está ligada a itens da EC.</p>
                )}
              </div>
            </LinhaOs>
            </fieldset>
          )}

          <fieldset disabled={!mexeProducao} className="min-w-0 border-0 p-0 m-0 disabled:opacity-100">
          <LinhaOs label="Descritivo" hint="(auto da EC)">
            <Textarea className="min-h-[140px]" value={os.descritivo} onChange={(e) => setOs((o) => (o ? { ...o, descritivo: e.target.value } : o))} />
            {descritivoDaEc && descritivoDaEc !== os.descritivo && (
              <button
                type="button"
                onClick={() => setOs((o) => (o ? { ...o, descritivo: descritivoDaEc } : o))}
                className="mt-1.5 inline-flex items-center gap-1.5 text-[12px] font-bold text-primary-dark hover:underline"
                title="Substitui o texto acima pelo descritivo atual dos itens da EC (financeiro + detalhado)"
              >
                <IcSpark width={13} height={13} /> A EC mudou desde que esta OS nasceu — trazer o descritivo atual
              </button>
            )}
            {flags.descritivoIA && (
              <button onClick={descricaoIA} className="mt-2 inline-flex items-center gap-1.5 text-[12.5px] font-bold text-primary-dark hover:underline">
                <IcSpark width={14} height={14} /> Gerar com IA
              </button>
            )}
          </LinhaOs>
          {/* Sem memória de preenchimento, por decisão: a entrega é específica de
              cada contratação, e oferecer a de outra OS convidava a repetir o
              que não vale para esta. */}

          </fieldset>
          {/* PRAZO DE PAGAMENTO (28/10/2026): virou uma linha do Detalhamento
              da Contratação — os dois são da Produção, que negocia com o
              fornecedor quando ele recebe. Cada parcela tem a sua data. A FORMA
              de pagamento segue com o Financeiro, em Dados Emissão Faturamento. */}
          <fieldset disabled={!mexeProducao} className="min-w-0 border-0 p-0 m-0 disabled:opacity-100">
            <LinhaOs
              label="Prazo de pagamento"
              hint="(parcelas: descrição, data de pagamento e valor)"
              acao={
                <Button variant="secondary" size="sm" onClick={() => updOrc({ parcelas: [...os.orcamento.parcelas, { id: novoId(), descricao: "", valor: saldoParcelas }] })}>+ Parcela</Button>
              }
            >
              <div className="py-1.5 space-y-2">
                {os.orcamento.parcelas.map((pc, i) => (
                  <div key={pc.id ?? i} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:grid-cols-[minmax(0,1fr)_150px_150px_auto] gap-2 items-center">
                    <Input className="!h-9 min-w-0 col-span-3 sm:col-span-1" placeholder={`Descrição da ${i + 1}ª parcela`} sugestoes={sugestoes.valores.descricaoParcela} value={pc.descricao} onChange={(e) => updOrc({ parcelas: os.orcamento.parcelas.map((x, j) => (j === i ? { ...x, descricao: e.target.value } : x)) })} />
                    <Input
                      className="!h-9 min-w-0"
                      type="date"
                      title="Data de pagamento"
                      aria-label={`Data de pagamento da ${i + 1}ª parcela`}
                      value={pc.data ?? ""}
                      onChange={(e) => updOrc({ parcelas: os.orcamento.parcelas.map((x, j) => (j === i ? { ...x, data: e.target.value } : x)) })}
                    />
                    <CurrencyInput className="!h-9 min-w-0" value={pc.valor} title={refParcelas.valor > 0 ? `Até ${brl(tetoDaParcela(i))} (saldo disponível)` : undefined} onValue={(v) => updOrc({ parcelas: os.orcamento.parcelas.map((x, j) => (j === i ? { ...x, valor: Math.min(v, tetoDaParcela(i)) } : x)) })} />
                    <button className="text-ink-3 hover:text-danger px-2" title="Remover parcela" onClick={() => updOrc({ parcelas: os.orcamento.parcelas.filter((_, j) => j !== i) })}>✕</button>
                  </div>
                ))}
                {os.orcamento.parcelas.length === 0 && <p className="text-[12.5px] text-ink-3">Sem parcelas. Use “+ Parcela”.</p>}

                {os.orcamento.parcelas.length > 0 && (
                  <div
                    className={cx(
                      "flex items-center justify-between gap-3 rounded-btn px-3 py-2 text-[12.5px]",
                      parcelasDivergem ? "bg-danger-soft text-danger font-semibold" : "bg-[#FAFAFB] text-ink-2"
                    )}
                  >
                    <span>
                      Soma das parcelas: <b className="font-display">{brl(somaParcelas)}</b>
                      {refParcelas.valor > 0 && <> · saldo a distribuir: <b className="font-display">{brl(saldoParcelas)}</b></>}
                    </span>
                    {parcelasDivergem ? (
                      <span>
                        Não fecha com o {refParcelas.rotulo} ({brl(refParcelas.valor)}) — diferença de{" "}
                        {brl(Math.abs(somaParcelas - refParcelas.valor))}.
                      </span>
                    ) : (
                      refParcelas.valor > 0 && <span>Confere com o {refParcelas.rotulo}.</span>
                    )}
                  </div>
                )}
              </div>
            </LinhaOs>
          </fieldset>
        </CardOs>

        {/* RESUMO DA CONTRATAÇÃO — o que o fornecedor precisa fazer e receber:
            entrega, cronograma, logística, infraestrutura, recados e, no fim, a
            tabela do que foi definido no bloco de cima. Estava tudo num card só
            com o Detalhamento, e o formulário virava uma coluna sem fim em que
            "o que se contrata" e "como se executa" se misturavam. */}
        {/* O NOME diz o que o bloco tem dentro (15/09/2026). "Resumo da
            Contratação" prometia um resumo dos valores — que fica no
            Detalhamento — e entregava cronograma, logística e infraestrutura.
            A "Entrega" saiu junto: era um campo de texto livre que repetia o
            que o cronograma já diz, linha a linha e com data. */}
        <CardOs secao="Cronograma | Logística | Infraestrutura" area="Produção">
          {/* O cronograma tem a SUA trava (18/11/2026): abre em qualquer etapa,
              mesmo com a OS emitida. Logística e infraestrutura seguem a fase. */}
          <fieldset disabled={!mexeCronograma} className="min-w-0 border-0 p-0 m-0 disabled:opacity-100">
          {/* Cronograma específico do fornecedor — já vem do cronograma do projeto.
              O `id` é o endereço da pendência "cronograma não preenchido": ela é
              cobrada na etapa da OS e se resolve aqui, então a pílula pisca este
              bloco (antes ela contava no badge e não tinha o que achar). */}
          <LinhaOs
            id={idAncoraPendencia(ancoraCronogramaOs(os.id))}
            label="Cronograma do Fornecedor"
            hint={mexeCronograma && !mexeProducao ? "(aberto em qualquer etapa)" : undefined}
            acao={
              <div className="flex items-center gap-2">
                {/* O cronograma inteiro pode não se aplicar (15/09/2026): numa OS
                    de locação sem montagem no local, a tabela vazia fazia o
                    fornecedor procurar o que preencher. É resposta, não ausência. */}
                <ChaveNaoSeAplica
                  ativo={!!os.cronogramaNaoSeAplica}
                  onChange={(v) => setOs((o) => (o ? { ...o, cronogramaNaoSeAplica: v } : o))}
                  title="Esta OS não tem cronograma — o bloco some do documento"
                />
                {!os.cronogramaNaoSeAplica && (
                  <Button variant="secondary" size="sm" onClick={() => setOs((o) => (o ? { ...o, cronograma: [...o.cronograma, { id: novoId(), etapa: "", data: "", horario: "", atividades: "" }] } : o))}>+ Etapa</Button>
                )}
              </div>
            }
          >
            {/* No celular a tabela rola na horizontal em vez de espremer sete
                colunas; `overflow-x-auto` só abaixo de md, para não criar
                container de rolagem onde não precisa (ver ui/Table). */}
            {os.cronogramaNaoSeAplica ? (
              <AvisoNaoSeAplica>Não se aplica — o cronograma não sai nesta OS.</AvisoNaoSeAplica>
            ) : (
            <div className="py-1.5 overflow-x-auto md:overflow-visible">
              {/* Duas colunas vazias na frente: a alça de arraste e as setas. */}
              <div className={cx(GRADE_CRONOGRAMA, "mb-2 bg-surface py-1.5 text-[10.5px] font-extrabold uppercase tracking-[0.06em] text-ink-3 px-1", GRUDE_CABECALHO)}>
                <span /><span />
                <span>Data</span><span>Horário</span><span>Etapa</span><span>Descritivo da contratação</span><span />
              </div>
              {/* Arraste para saltos grandes, setas para uma posição por vez — o
                  mesmo par do cronograma do projeto e dos itens da EC. */}
              <ListaArrastavel ids={idsCronograma} onReordenar={reordenarCronograma} className="space-y-2">
                {os.cronograma.map((c, i) => {
                  const rotulo = `a etapa ${c.etapa?.trim() || i + 1}`;
                  return (
                    <ItemArrastavel key={idDaEtapa(c, i)} id={idDaEtapa(c, i)} className={cx(GRADE_CRONOGRAMA, "items-center")}>
                      {(alca) => (
                        <>
                          <span className="flex items-center justify-center">{alca}</span>
                          <MoverSetas
                            rotulo={rotulo}
                            podeSubir={i > 0}
                            podeDescer={i < os.cronograma.length - 1}
                            onSubir={() => moverCronograma(i, -1)}
                            onDescer={() => moverCronograma(i, 1)}
                          />
                          <Input className="!h-9" type="date" value={c.data} onChange={(e) => setCron(i, { data: e.target.value })} />
                          <Input className="!h-9" placeholder="08h às 18h" sugestoes={sugestoes.valores.horario} value={c.horario} onChange={(e) => setCron(i, { horario: e.target.value })} />
                          <Input className="!h-9" placeholder="Montagem, Ensaio…" sugestoes={sugestoes.valores.etapaCronograma} value={c.etapa} onChange={(e) => setCron(i, { etapa: e.target.value })} />
                          <Input className="!h-9" placeholder="Descritivo da contratação" sugestoes={sugestoes.valores.atividadesCronograma} value={c.atividades} onChange={(e) => setCron(i, { atividades: e.target.value })} />
                          <button
                            type="button"
                            className="text-ink-3 hover:text-danger px-2"
                            aria-label={`Excluir ${rotulo}`}
                            title="Excluir etapa"
                            onClick={() => removerEtapaCronograma(i)}
                          >
                            ✕
                          </button>
                        </>
                      )}
                    </ItemArrastavel>
                  );
                })}
              </ListaArrastavel>
              {os.cronograma.length === 0 && <p className="text-[12.5px] text-ink-3 px-1">Nenhuma etapa. Use “+ Etapa” para adicionar.</p>}
            </div>
            )}
          </LinhaOs>
          </fieldset>

          <fieldset disabled={!mexeProducao} className="min-w-0 border-0 p-0 m-0 disabled:opacity-100">
          {/* LOGÍSTICA e INFRAESTRUTURA, um item por linha (15/09/2026).
              Lado a lado, o rótulo e o campo disputavam a mesma largura e os
              itens de nome longo quebravam em duas linhas, desalinhando a
              coluna vizinha. Cada um na sua linha também é o que dá lugar às
              setas e ao "não se aplica" sem espremer nada.
              Os dois blocos aceitam ITEM NOVO, criado nesta OS: a lista fixa
              cobre o que se repete em toda OS, e o que é daquele evento
              ("gerador de 180 kVA") não tinha onde ser escrito. */}
          <BlocoDeItens
            titulo="Logística do Fornecedor"
            campos={CAMPOS_LOGISTICA}
            bloco={os.logistica}
            naoSeAplica={!!os.logistica.naoSeAplica}
            onNaoSeAplica={(v) => setOs((o) => (o ? { ...o, logistica: { ...o.logistica, naoSeAplica: v || undefined } } : o))}
            valorDe={(campo) => os.logistica[campo] ?? ""}
            sugestoes={sugestoes.valores}
            onBloco={(patch) => setOs((o) => (o ? { ...o, logistica: { ...o.logistica, ...patch } } : o))}
            onCampo={(campo, valor) => updLog({ [campo]: valor } as Partial<Os["logistica"]>)}
          />

          <BlocoDeItens
            titulo="Infraestrutura"
            campos={CAMPOS_INFRAESTRUTURA}
            bloco={os.infraestrutura}
            naoSeAplica={!!os.infraestrutura.naoSeAplica}
            onNaoSeAplica={(v) => setOs((o) => (o ? { ...o, infraestrutura: { ...o.infraestrutura, naoSeAplica: v || undefined } } : o))}
            valorDe={(campo) => os.infraestrutura[campo] ?? ""}
            sugestoes={sugestoes.valores}
            onBloco={(patch) => setOs((o) => (o ? { ...o, infraestrutura: { ...o.infraestrutura, ...patch } } : o))}
            onCampo={(campo, valor) => updInfra({ [campo]: valor } as Partial<Os["infraestrutura"]>)}
          />

          {/* GRUPOS CRIADOS NESTA OS — "Segurança", "Limpeza". Entram depois dos
              dois fixos, na ordem em que foram criados. */}
          {(os.gruposExtras ?? []).map((grupo) => (
            <BlocoDeItens
              key={grupo.id}
              titulo={grupo.nome}
              tituloEditavel
              campos={[] as readonly { campo: string; rotulo: string }[]}
              ancoraDom={idBlocoGrupoExtra(grupo.id)}
              bloco={{ extras: grupo.itens, ordem: grupo.ordem }}
              valorDe={() => ""}
              sugestoes={sugestoes.valores}
              onTitulo={(nome) => atualizarGrupoExtra(grupo.id, { nome })}
              onExcluir={() => void removerGrupoExtra(grupo.id)}
              onBloco={(patch) => atualizarGrupoExtra(grupo.id, {
                ...(patch.extras ? { itens: patch.extras } : {}),
                ...(patch.ordem ? { ordem: patch.ordem } : {}),
              })}
              onCampo={() => {}}
            />
          ))}

          <LinhaOs label="">
            <button
              type="button"
              onClick={adicionarGrupoExtra}
              className="py-1.5 text-[12.5px] font-bold text-primary-dark hover:underline input-focus rounded"
            >
              + Novo grupo (além de Logística e Infraestrutura)
            </button>
          </LinhaOs>
          </fieldset>

        </CardOs>

        <fieldset disabled={!mexeProducao} className="space-y-4 min-w-0 disabled:opacity-100">
        {/* OBSERVAÇÕES GERAIS em módulo PRÓPRIO (15/09/2026).
            Elas moravam dentro do bloco de cronograma e logística, e ali pareciam
            observação daquelas listas — quando são o recado da OS inteira, o
            último parágrafo que o fornecedor lê. Texto livre, escrito PARA ELE:
            sai no documento, no e-mail e na planilha. A conversa interna da
            equipe continua no card do topo. */}
        <CardOs
          secao="Observações Gerais"
          area="Produção"
          acaoSecao={
            <ChaveNaoSeAplica
              ativo={!!os.observacoesGeraisNaoSeAplica}
              onChange={(v) => setOs((o) => (o ? { ...o, observacoesGeraisNaoSeAplica: v } : o))}
              title="Esta OS não tem observações — o bloco some do documento"
            />
          }
        >
          <LinhaOs label="Observações Gerais" hint="(sai no documento e na planilha)">
            {os.observacoesGeraisNaoSeAplica ? (
              <AvisoNaoSeAplica>Não se aplica — as observações não saem nesta OS.</AvisoNaoSeAplica>
            ) : (
              <Textarea
                className="min-h-[90px]"
                value={os.observacoesGerais}
                onChange={(e) => setOs((o) => (o ? { ...o, observacoesGerais: e.target.value } : o))}
                placeholder="O que o fornecedor precisa saber e não coube nos outros campos."
              />
            )}
          </LinhaOs>
        </CardOs>


        {/* O CREDENCIAMENTO saiu daqui (29/08/2026): virou subaba do Projeto, onde
            se vê a fila inteira e se dispara para todos os fornecedores de uma
            vez. O link continua sendo o desta OS — o que mudou foi o comando.
            O "Pagamento ao Fornecedor" saiu daqui em 16/09/2026: virou o
            "Resumo dos Custos" — hoje um módulo próprio, logo abaixo. */}
        </fieldset>

        <fieldset disabled={!mexeFinanceiro} className="space-y-4 min-w-0 disabled:opacity-100">

        {/* ACERTOS FINANCEIROS — o que a Pólobh acerta por dentro.
            Fica FORA do bloco restrito de propósito: quem negocia o BV com o
            fornecedor é a Produção, então este grupo aparece para todo perfil.
            O salvamento continua exigindo a justificativa quando o BV foge do
            padrão, para qualquer um. */}
        {/* LOGO DEPOIS DAS OBSERVAÇÕES GERAIS (19/11/2026, pedido da Carol): o
            acerto é item da OS, não do contrato — e a Produção o preenche.
            ACERTOS FINANCEIROS, redesenhado em 15/09/2026.
            Saíram os dois campos de BV — ele é combinado item a item, no
            Detalhamento, e aqui era só a soma repetida — e entrou a conta que
            se fazia na calculadora, por OS, sem ficar registrada em lugar
            nenhum: quanto o fornecedor devolve à Pólobh. Ver
            `domain/acertoFinanceiro`. Sem "Não se aplica" desde 24/11/2026: o cálculo aparece
            sempre, inclusive na OS emitida. */}
        <CardOs
          secao={SECAO_ACERTOS}
          area="Financeiro"
          tambem="Produção"
        >
            <>
              {/* TODAS as linhas se digitam (18/11/2026, pedido da Carol): a Produção
                  preenche e o Financeiro valida. Cada uma nasce com o cálculo, e o
                  digitado vale até "Voltar ao automático". */}
              <LinhaOs label="Valor original dos serviços" hint="(do Detalhamento da Contratação)">
                <ValorDoAcerto campo="valorOriginal" acerto={acerto} financeiro={os.financeiro} onFin={updFin} />
              </LinhaOs>
              <LinhaOs label="BV sobre o valor original" hint="(combinado item a item)">
                <ValorDoAcerto campo="bvSobreOriginal" acerto={acerto} financeiro={os.financeiro} onFin={updFin} />
              </LinhaOs>
              {/* O VALOR LÍQUIDO veio do antigo "Resumo dos Custos" (27/11/2026): os
                  cálculos da OS ficam todos aqui. Só leitura — segue as duas linhas acima. */}
              <LinhaOs label="Valor líquido" hint="(valor original menos o BV)">
                <Auto v={brl(acerto.valorLiquido)} />
              </LinhaOs>
              <LinhaOs label="Valor da NF" hint="(do bloco de emissão)">
                <ValorDoAcerto campo="valorNf" acerto={acerto} financeiro={os.financeiro} onFin={updFin} />
              </LinhaOs>
              <LinhaOs label="Valor do acréscimo" hint="(valor da NF menos o valor original)">
                <ValorDoAcerto campo="acrescimo" acerto={acerto} financeiro={os.financeiro} onFin={updFin} />
              </LinhaOs>
              <LinhaOs label="Encargos sobre o acréscimo" hint="(percentual × acréscimo)">
                <div className="flex items-center gap-2 flex-wrap">
                  <NumberInput
                    className="!w-24"
                    value={acerto.encargosPercentual}
                    onValue={(v) => updFin({ encargosAcrescimoPercentual: v })}
                    aria-label="Percentual de encargos sobre o acréscimo"
                  />
                  <span className="text-[12.5px] text-ink-3">%</span>
                  <ValorDoAcerto campo="encargosSobreAcrescimo" acerto={acerto} financeiro={os.financeiro} onFin={updFin} />
                </div>
              </LinhaOs>
              <LinhaOs label="Valor devolução Pólobh" hint="(BV + acréscimo − encargos sobre o acréscimo)">
                <ValorDoAcerto campo="devolucaoPolobh" acerto={acerto} financeiro={os.financeiro} onFin={updFin} destaque />
              </LinhaOs>
            </>
          <LinhaOs label="Observações">
            <Textarea
              value={os.financeiro.acertoFinanceiro}
              onChange={(e) => updFin({ acertoFinanceiro: e.target.value })}
              placeholder="O que ficou combinado no acerto (compensações, adiantamentos, retenções…)."
            />
            <TextosJaUsados valor={os.financeiro.acertoFinanceiro} opcoes={sugestoes.valores.acertoFinanceiro} onEscolher={(acertoFinanceiro) => updFin({ acertoFinanceiro })} />
          </LinhaOs>
        </CardOs>
        </fieldset>

        {/* DADOS PARA CONTRATO em bloco PRÓPRIO, abaixo das Observações Gerais
            (11/11/2026). Só existe quando a EC pediu contrato ("Emitir" ou
            "Emitir Nova Versão" na coluna Contrato de algum item) — sem contrato,
            o bloco nem aparece.
              · OS CULTURAL: quem preenche é a PRODUÇÃO. "Enviar para Direção
                de Produção" gera a pendência de REVISÃO para ela, que confere
                a OS (pode corrigir, se precisar) e manda ao Financeiro;
              · OS CORPORATIVA: segue com o Financeiro, como antes (e só quem vê
                o financeiro o enxerga). */}
        {(haContrato || dispensaPendente) && (contratoCultural || verFinanceiro) && (
          <fieldset disabled={!mexeContrato} className="space-y-4 min-w-0 disabled:opacity-100">
          <CardOs
            secao="Dados para Contrato"
            area={contratoCultural ? "Produção" : "Financeiro"}
            // "NÃO SE APLICA" (27/11/2026): o contrato caiu depois de a OS
            // nascer. Só com a OS ainda na casa; salvando, a coluna Contrato
            // dos itens desta OS vai a "Não se Aplica" na EC.
            acaoSecao={
              !osEmitida(os) ? (
                <ChaveNaoSeAplica
                  ativo={dispensaPendente}
                  onChange={alternarDispensaContrato}
                  title="Esta OS não terá contrato — ao salvar, os itens dela ficam “Não se Aplica” na coluna Contrato da EC"
                />
              ) : undefined
            }
          >
            {dispensaPendente ? (
              <AvisoNaoSeAplica>
                Não se aplica — ao salvar, {os.ecLinhaIds.length === 1 ? "o item desta OS fica" : `os ${os.ecLinhaIds.length} itens desta OS ficam`}{" "}
                “Não se Aplica” na coluna Contrato da EC e este bloco sai da OS.
              </AvisoNaoSeAplica>
            ) : (
            <>

            {/* MODELO — Corporativo ou Cultural. Vem da modalidade do projeto
                (Dados Gerais) e não se edita aqui (27/11/2026): para mudar o
                modelo, muda-se a modalidade do projeto. */}
            <LinhaOs label="Modelo do Contrato" hint="(da modalidade do projeto, nos Dados Gerais)">
              <Auto v={modeloContrato} />
            </LinhaOs>
            {/* AS EMISSÕES DO CONTRATO (27/11/2026): qual vale e quais foram
                substituídas. Os arquivos antigos seguem na pasta do projeto. */}
            {(os.contrato.emissoes?.length ?? 0) > 0 && (
              <LinhaOs label="Contratos Emitidos" hint="(arquivos na pasta do projeto)">
                <ul className="py-1.5 space-y-1 text-[12.5px]">
                  {[...os.contrato.emissoes!].sort((a, b) => b.versao - a.versao).map((x) => {
                    const vigente = x.versao === os.contrato.versaoEmitida;
                    return (
                      <li key={x.versao} className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <Badge tom={vigente ? "success" : "arquivado"}>{vigente ? "Vigente" : "Substituído"}</Badge>
                        <span className={cx("font-bold", vigente ? "text-ink" : "text-ink-3 line-through")}>Contrato ({numeroDaVersao(x.versao)})</span>
                        <span className="text-ink-2">{dataBR(x.emitidoEm)}{x.emitidoPor ? ` · ${x.emitidoPor}` : ""}</span>
                        <span className="basis-full text-[11.5px] text-ink-3 break-all">{x.arquivo}</span>
                      </li>
                    );
                  })}
                </ul>
              </LinhaOs>
            )}

            {/* PROJETO INCENTIVADO no próprio contrato (11/11/2026): os mesmos
                três campos dos Dados Gerais, já preenchidos de lá. É daqui que
                sai a Cláusula Primeira do contrato Cultural. */}
            {/* Só leitura desde 18/11/2026: corrige-se nos Dados Gerais. */}
            {modeloContrato === "Cultural" && (
              <>
                <LinhaOs label="Nome do Projeto Incentivado" hint="(dos Dados Gerais)"><Auto v={incentivoCt.projetoIncentivado} /></LinhaOs>
                <LinhaOs label="Código do Projeto Incentivado" hint="(dos Dados Gerais)"><Auto v={incentivoCt.codigoProjetoIncentivado} /></LinhaOs>
                <LinhaOs label="Lei de Incentivo à Cultura" hint="(dos Dados Gerais)"><Auto v={incentivoCt.leiIncentivo} /></LinhaOs>
                <AvisoIncentivo faltando={faltaIncentivo} link={linkDadosGerais} />
              </>
            )}

            {/* CONTRATANTE = TOMADOR. O modelo é explícito no bloco de
                assinaturas ("CONTRATANTE – Razão Social do Tomador"), então o
                padrão é seguir o que já foi respondido no faturamento, e não
                perguntar de novo. */}
            <LinhaOs label="Contratante">
              <Select value={os.contrato.contratante} onChange={(e) => updCt({ contratante: e.target.value })}>
                <option value="">
                  Mesmo do faturamento{dadosTomador ? ` — ${dadosTomador.rotulo}` : ""}
                </option>
                {opcoesDeTomador(empresas).map((o) => (
                  <option key={o.valor} value={o.valor}>{o.rotulo}</option>
                ))}
              </Select>
            </LinhaOs>
            {dadosContratante ? (
              <>
                <LinhaOs label="Razão Social"><Auto v={dadosContratante.razaoSocial} /></LinhaOs>
                <LinhaOs label="Endereço"><Auto v={dadosContratante.endereco} /></LinhaOs>
                <LinhaOs label="CNPJ/CPF"><Auto v={dadosContratante.cnpjCpf} /></LinhaOs>
                <LinhaOs label="Inscrição Estadual"><Auto v={dadosContratante.inscricaoEstadual} /></LinhaOs>
                <LinhaOs label="Inscrição Municipal"><Auto v={dadosContratante.inscricaoMunicipal} /></LinhaOs>
              </>
            ) : (
              <LinhaOs label="Dados do Contratante">
                <p className="py-2 text-[12.5px] text-ink-3">Selecione o contratante para carregar os dados fiscais.</p>
              </LinhaOs>
            )}
            <LinhaOs label="Descritivo dos Serviços e/ou Produtos">
              {/* Objeto do contrato — montado com os dados de faturamento acima. */}
              <p className="mb-2 text-[13px] text-ink bg-[#FAFAFB] border border-border-soft rounded-btn px-3 py-2.5">
                {textoObjetoContrato({ ...os.financeiro, ...incentivoDoContrato(os) }, osIncentivada(os))}
              </p>
              <Textarea value={os.contrato.descritivoServicos} onChange={(e) => updCt({ descritivoServicos: e.target.value })} placeholder="Padrão: vem do Descritivo NF — editável" />
            </LinhaOs>
            <LinhaOs label="Informações Complementares">
              <Textarea value={os.contrato.informacoesComplementares} onChange={(e) => updCt({ informacoesComplementares: e.target.value })} placeholder="O que este contrato tem de particular e não está no descritivo." />
              <TextosJaUsados valor={os.contrato.informacoesComplementares} opcoes={sugestoes.valores.informacoesComplementares} onEscolher={(informacoesComplementares) => updCt({ informacoesComplementares })} />
            </LinhaOs>
            {/* OS CAMPOS DE VALOR, na ordem do contrato (11/11/2026): valor unitário,
                quantidade, valor total, desconto, total a pagar. O total é unitário
                × quantidade; digitar o total direto recalcula o unitário. */}
            <LinhaOs label="Valor unitário">
              <CurrencyInput
                value={os.contrato.valorUnitario}
                onValue={(v) => {
                  const total = v * quantidadeCt;
                  updCt({ valorUnitario: v, valorTotal: total, valorAPagar: total - os.contrato.descontoNegociado });
                }}
              />
            </LinhaOs>
            <LinhaOs label="Quantidade">
              <NumberInput
                value={quantidadeCt}
                onValue={(q) => {
                  const qtd = q > 0 ? q : 1;
                  const total = os.contrato.valorUnitario * qtd;
                  updCt({ quantidade: qtd, valorTotal: total, valorAPagar: total - os.contrato.descontoNegociado });
                }}
              />
            </LinhaOs>
            <LinhaOs label="Valor total">
              <CurrencyInput
                value={os.contrato.valorTotal}
                onValue={(v) => updCt({ valorUnitario: v / quantidadeCt, valorTotal: v, valorAPagar: v - os.contrato.descontoNegociado })}
              />
              {ctDessincronizado && (
                <div className="mt-1.5 flex items-center gap-2 flex-wrap text-[12px] text-warning">
                  <span className="font-semibold">
                    Diferente do Faturamento ({brl(os.financeiro.valorTotal)}).
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const v = os.financeiro.valorTotal;
                      updCt({ valorUnitario: v / quantidadeCt, valorTotal: v, valorAPagar: v - os.contrato.descontoNegociado });
                    }}
                    className="font-bold text-primary-dark hover:underline"
                  >
                    Usar o valor do Faturamento
                  </button>
                </div>
              )}
            </LinhaOs>
            <LinhaOs label="Desconto Especial Negociado"><CurrencyInput value={os.contrato.descontoNegociado} onValue={(v) => updCt({ descontoNegociado: v, valorAPagar: os.contrato.valorTotal - v })} /></LinhaOs>
            <LinhaOs label="Valor Total a Pagar"><Auto v={brl(os.contrato.valorAPagar)} /></LinhaOs>
            {/* A forma de pagamento do contrato é a do faturamento (27/11/2026); com
                ela escolhida, este texto vira o PRAZO da cláusula. */}
            {os.financeiro.meioPagamento && (
              <LinhaOs label="Forma de Pagamento" hint="(a escolhida nos Dados Emissão Faturamento)"><Auto v={os.financeiro.meioPagamento} /></LinhaOs>
            )}
            <LinhaOs label={os.financeiro.meioPagamento ? "Prazo de Pagamento" : "Forma de Pagamento"} hint={os.financeiro.meioPagamento ? "(cláusula do contrato)" : undefined}>
              <Input value={os.contrato.formaPagamento ?? ""} sugestoes={sugestoes.valores.formaPagamento} onChange={(e) => updCt({ formaPagamento: e.target.value })} placeholder={FORMA_PAGAMENTO_PADRAO} />
            </LinhaOs>
            <LinhaOs label="Observações Gerais">
              <Textarea value={os.contrato.observacoesGerais ?? ""} onChange={(e) => updCt({ observacoesGerais: e.target.value })} />
              <TextosJaUsados valor={os.contrato.observacoesGerais ?? ""} opcoes={sugestoes.valores.observacoesContrato} onEscolher={(observacoesGerais) => updCt({ observacoesGerais })} />
            </LinhaOs>
            <LinhaOs label="Data do Contrato"><Input type="date" value={os.contrato.dataContrato} onChange={(e) => updCt({ dataContrato: e.target.value })} /></LinhaOs>
            {/* Sem o texto de ajuda "Iniciais de quem responde pelo contrato" (11/11/2026). */}
            {/* RUBRICA em lista suspensa (27/11/2026), como as outras do formulário:
                as rubricas já usadas pela casa, em ordem numérica/alfabética. O
                campo é de texto — digita-se a rubrica nova direto, sem escolher
                "outra" antes — e a lista filtra pelo que foi escrito. */}
            <LinhaOs label="Rubrica">
              <ListaComDigitacao
                valor={os.contrato.rubrica}
                opcoes={sugestoes.valores.rubrica}
                onValor={(rubrica) => updCt({ rubrica })}
                rotulo="Rubrica do contrato"
                placeholder="Ex.: 52 - Custos de acessibilidade"
              />
            </LinhaOs>

            {/* AS SETE CLÁUSULAS. Nos dois modelos, cada uma traz à margem a
                anotação "Manter este campo editável" — é o texto da casa, e ele
                sai do padrão quando o negócio pede. Cada campo nasce com o texto
                do modelo e só é gravado quando muda: assim, corrigir o padrão
                mais tarde vale para os contratos que ainda não foram assinados.
                A Cláusula Primeira é a exceção — o que se escreve aqui é a
                abertura; o descritivo e os valores logo abaixo dela são montados
                com os dados da OS, e é por isso que o rótulo diz isso. */}
            <SubSecao>Cláusulas do Contrato — modelo {modeloContrato}</SubSecao>
            <p className="px-1 pb-2 text-[11.5px] text-ink-3">
              Para pôr um trecho em negrito no contrato, escreva-o entre dois asteriscos: **assim**. CONTRATANTE e CONTRATADO(A) já saem em negrito sozinhos.
            </p>
            {clausulas.map((c) => {
              const escrito = os.contrato.clausulas?.[c.chave];
              const mudou = !!escrito && escrito.trim() !== c.padrao;
              return (
                <LinhaOs
                  key={c.chave}
                  label={c.titulo}
                  acao={
                    mudou ? (
                      <button
                        type="button"
                        onClick={() => updClausula(c.chave, c.padrao)}
                        className="text-[10.5px] font-bold text-ink-3 hover:text-primary-dark input-focus rounded px-1"
                      >
                        Voltar ao texto do modelo
                      </button>
                    ) : undefined
                  }
                >
                  <Textarea
                    className="min-h-[92px]"
                    value={escrito ?? c.padrao}
                    onChange={(e) => updClausula(c.chave, e.target.value)}
                  />
                </LinhaOs>
              );
            })}

            <SubSecao>Assinatura</SubSecao>
            <LinhaOs label="Cidade">
              <Input
                formato="titulo"
                value={os.contrato.cidade ?? ""}
                onChange={(e) => updCt({ cidade: e.target.value })}
                placeholder="Belo Horizonte"
              />
            </LinhaOs>
            {/* TESTEMUNHAS FIXAS (11/11/2026): o Tiago e a Viviane assinam todos
                os contratos, e os dados deles se editam em Configurações ›
                Contratos — não há mais o que digitar em cada OS. */}
            </>
            )}
          </CardOs>
          </fieldset>
        )}

        {/* O bloco "Resumo dos Custos" saiu da OS (27/11/2026): documento fiscal,
            forma e prazo de pagamento foram para os Dados Emissão Faturamento. */}

        {/* OS BLOCOS DO FINANCEIRO abrem com a Produção (12/11/2026), na fase dele (e seguem abertos no
            back-office, que ainda corrige um código de serviço na hora de
            emitir). Emitida, nada mais se edita: o que muda vira nova versão. */}
        <fieldset disabled={!mexeFinanceiro} className="space-y-4 min-w-0 disabled:opacity-100">

        {/* INFORMAÇÕES A SEREM PREENCHIDAS PELO FINANCEIRO DA PÓLOBH */}
        {verFinanceiro ? (
          <>
          {/* O nome do módulo é o que ele faz (15/09/2026), e o subtítulo saiu:
              ele listava os quatro documentos possíveis — que é a pergunta do
              campo "Documento PG", não um título. */}
          <CardOs className="border-active-border" secao="Dados Emissão Faturamento" area="Financeiro" tambem="Produção">
            <LinhaOs label="Tomador dos Serviços">
              {/* Pólobh, MF, Cliente ou Outro. As empresas do grupo vêm do
                  cadastro (Configurações › Empresas do Grupo): a MF já existia
                  lá e não tinha como ser escolhida aqui — quem faturava por ela
                  corrigia a razão social à mão, dentro do documento, toda vez. */}
              <Select value={os.financeiro.tomador} onChange={(e) => updFin({ tomador: e.target.value })}>
                <option value="">Selecione…</option>
                {opcoesDeTomador(empresas).map((o) => (
                  <option key={o.valor} value={o.valor}>{o.rotulo}</option>
                ))}
              </Select>
            </LinhaOs>
            {os.financeiro.tomador === TOMADOR_OUTRO ? (
              <TomadorAvulsoCampos
                dados={os.financeiro.tomadorAvulso}
                editavel={mexeFinanceiro}
                onDados={(tomadorAvulso) => updFin({ tomadorAvulso })}
              />
            ) : dadosTomador ? (
              <>
                <LinhaOs label="Razão Social"><Auto v={dadosTomador.razaoSocial} /></LinhaOs>
                <LinhaOs label="Endereço"><Auto v={dadosTomador.endereco} /></LinhaOs>
                <LinhaOs label="CNPJ/CPF"><Auto v={dadosTomador.cnpjCpf} /></LinhaOs>
                <LinhaOs label="Inscrição Estadual"><Auto v={dadosTomador.inscricaoEstadual} /></LinhaOs>
                <LinhaOs label="Inscrição Municipal"><Auto v={dadosTomador.inscricaoMunicipal} /></LinhaOs>
                {faltaCadastroTomador && (
                  <LinhaOs label="">
                    <p className="py-2 text-[12.5px] font-semibold text-danger">
                      A empresa emissora da Pólobh ainda não está cadastrada — os dados da nota saem em branco.{" "}
                      <Link to="/configuracoes?aba=empresas" className="underline text-primary-dark">
                        Cadastrar em Configurações › Empresas do Grupo
                      </Link>
                    </p>
                  </LinhaOs>
                )}
              </>
            ) : (
              <LinhaOs label="Dados do Tomador">
                <p className="py-2 text-[12.5px] text-ink-3">Selecione o tomador para carregar os dados fiscais.</p>
              </LinhaOs>
            )}
            <LinhaOs label="Descritivo Nota Fiscal" hint="(auto do descritivo da EC)">
              <Textarea value={os.financeiro.descritivoNf} onChange={(e) => updFin({ descritivoNf: e.target.value })} />
            </LinhaOs>
            {/* PROJETO INCENTIVADO na nota: os três dados dos Dados Gerais, só
                leitura (18/11/2026 — "não deverão ficar abertos para edição, só
                no Dados Gerais"). Antes eram campos daqui, gravados quando a OS
                nascia: corrigir os Dados Gerais depois não chegava à nota. */}
            {osIncentivada(os) && (
              <>
                {/* Mesma ordem e mesmos rótulos dos Dados Gerais (23/11/2026). */}
                <LinhaOs label="Nome do Projeto Incentivado" hint="(dos Dados Gerais)"><Auto v={incentivoNota.projetoIncentivado} /></LinhaOs>
                <LinhaOs label="Código do Projeto Incentivado" hint="(dos Dados Gerais)"><Auto v={incentivoNota.codigoProjetoIncentivado} /></LinhaOs>
                <LinhaOs label="Lei de Incentivo à Cultura" hint="(dos Dados Gerais)"><Auto v={incentivoNota.leiIncentivo} /></LinhaOs>
                <AvisoIncentivo faltando={faltaIncentivo} link={linkDadosGerais} />
              </>
            )}
            <LinhaOs
              label="CNAE"
              hint={
                cnaesDoFornecedor.length
                  ? `(${cnaesDoFornecedor.length} do cartão CNPJ do fornecedor)`
                  : buscandoCnaes
                    ? "(buscando as atividades do CNPJ…)"
                    : "(sem atividades para este CNPJ/CPF — digite o CNAE)"
              }
            >
              <CnaeDoFornecedor
                valor={os.financeiro.cnae}
                doCnpj={cnaesDoFornecedor}
                onValor={(cnae) => updFin({ cnae })}
              />
            </LinhaOs>
            <LinhaOs
              label="Valor total"
              hint={
                finDessincronizado
                  ? undefined
                  : acrescimoNoFaturamento
                    ? `(${brl(os.financeiro.valorTotal - valorContratadoRef)} acima do contratado — é o acréscimo dos Acertos Financeiros)`
                    : "(espelha o valor contratado)"
              }
            >
              <CurrencyInput value={os.financeiro.valorTotal} onValue={setValorTotalFinanceiro} />
              {finDessincronizado && (
                <div className="mt-1.5 flex items-center gap-2 flex-wrap text-[12px] text-warning">
                  <span className="font-semibold">
                    Menor que o valor contratado ({brl(valorContratadoRef)}).
                  </span>
                  <button
                    type="button"
                    onClick={() => setValorTotalFinanceiro(valorContratadoRef)}
                    className="font-bold text-primary-dark hover:underline"
                  >
                    Usar o valor contratado
                  </button>
                </div>
              )}
            </LinhaOs>
            <LinhaOs label="Desconto Especial Negociado"><CurrencyInput value={os.financeiro.descontoNegociado} onValue={(v) => updFin({ descontoNegociado: v, valorAPagar: os.financeiro.valorTotal - v })} /></LinhaOs>
            {/* O bloco de emissão TERMINA aqui, no par valor + forma: o que
                vem depois (BV, acerto) não é dado de nota — foi para "Acertos
                Financeiros", grupo próprio no fim da tela.
                A forma de pagamento DESTE bloco acompanha a nota, e existe
                sempre; a do bloco de contrato é cláusula contratual, e só
                existe quando há contrato. São dois campos de propósito. */}
            <LinhaOs label="Valor total a pagar"><Auto v={brl(os.financeiro.valorAPagar)} /></LinhaOs>
            {/* DOCUMENTO FISCAL, FORMA e PRAZO DE PAGAMENTO (27/11/2026) — vieram
                do antigo "Resumo dos Custos". O documento segue a forma que cada
                item adotou na contratação (decisão que vem da EC); sem forma
                definida, escolhe-se aqui. */}
            {docDaForma ? (
              <LinhaOs label="Documento Fiscal" hint="(segue a forma adotada nos itens: com NF → Nota Fiscal, sem NF → Fatura)">
                <Auto v={docDaForma} />
              </LinhaOs>
            ) : (
              <LinhaOs label="Documento Fiscal" hint="(preenchido pela escolha feita nos itens; sem ela, escolha aqui)">
                <Select value={os.orcamento.documentoFiscal} onChange={(e) => updOrc({ documentoFiscal: e.target.value as DocumentoFiscal })}>
                  <option value="">Selecione…</option>
                  {[...new Set([...DOCUMENTOS_DO_FATURAMENTO, os.orcamento.documentoFiscal].filter(Boolean))].map((d) => <option key={d}>{d}</option>)}
                </Select>
              </LinhaOs>
            )}
            <LinhaOs id={ID_FORMA_PAGAMENTO} label="Forma de Pagamento" obrigatorio hint="(por onde o fornecedor recebe)">
              <Select
                value={meioPagamento}
                onChange={(e) => {
                  const meio = e.target.value as MeioPagamento | "";
                  updFin({ meioPagamento: meio });
                  // "Dados bancários" sem conta na OS: já vem a principal do cadastro.
                  if (meio === "Dados bancários" && bancariosVazios(os.fornecedor.dadosBancarios) && contasCadastro[0]) {
                    updB(contasCadastro[0]);
                  }
                }}
              >
                <option value="">Selecione…</option>
                {MEIOS_PAGAMENTO.map((m) => <option key={m}>{m}</option>)}
              </Select>
            </LinhaOs>
            {/* A conta do fornecedor só existe na tela quando é por ela que se paga. */}
            {meioPagamento === "Dados bancários" && (
              <>
                {contasCadastro.length > 0 && (
                  <LinhaOs label="Conta do Cadastro" hint={`(${contasCadastro.length} ${contasCadastro.length === 1 ? "conta cadastrada" : "contas cadastradas"} deste fornecedor)`}>
                    <Select
                      value={indiceContaEscolhida >= 0 ? String(indiceContaEscolhida) : ""}
                      onChange={(e) => {
                        const c = contasCadastro[Number(e.target.value)];
                        if (c) updB({ ...c });
                      }}
                    >
                      {indiceContaEscolhida < 0 && <option value="">{bancariosVazios(os.fornecedor.dadosBancarios) ? "Escolha a conta…" : "Outra conta (digitada abaixo)"}</option>}
                      {contasCadastro.map((c, i) => <option key={i} value={i}>{rotuloConta(c)}</option>)}
                    </Select>
                  </LinhaOs>
                )}
                <LinhaOs label="Tipo da Conta">
                  <Select value={os.fornecedor.dadosBancarios.tipoConta} onChange={(e) => updB({ tipoConta: e.target.value as Fornecedor["dadosBancarios"]["tipoConta"] })}>
                    <option value="">Selecione…</option>
                    <option value="PF">PF</option>
                    <option value="PJ">PJ</option>
                  </Select>
                </LinhaOs>
                <LinhaOs label="Banco" hint={bancoDaOs ? `(dados da ${bancoDaOs}, usada antes por este fornecedor)` : "(escolha da lista ou digite o nome)"}>
                  <Input value={os.fornecedor.dadosBancarios.banco} sugestoes={[...new Set([...bancos, ...sugestoes.valores.bancoFornecedor])]} onChange={(e) => updB({ banco: e.target.value })} />
                </LinhaOs>
                <LinhaOs label="Agência"><Input value={os.fornecedor.dadosBancarios.agencia} onChange={(e) => updB({ agencia: e.target.value })} /></LinhaOs>
                <LinhaOs label="Conta Corrente"><Input value={os.fornecedor.dadosBancarios.conta} onChange={(e) => updB({ conta: e.target.value })} /></LinhaOs>
                <LinhaOs label="Chave Pix"><Input value={os.fornecedor.dadosBancarios.chavePix} onChange={(e) => updB({ chavePix: e.target.value })} /></LinhaOs>
              </>
            )}
            <LinhaOs label="Prazo de Pagamento" hint="(campo aberto)">
              <Input
                value={os.financeiro.prazoPagamento ?? prazoDePagamento(os)}
                onChange={(e) => updFin({ prazoPagamento: e.target.value })}
                placeholder="Ex.: 30 dias após a emissão da nota"
              />
            </LinhaOs>

            {/* CÓDIGO DE SERVIÇO e ORDEM DE COMPRA fecham o bloco (15/09/2026):
                os valores subiram, porque é por eles que se confere a nota, e
                estes dois desceram porque são o último dado a se saber.
                Eles NASCEM AQUI e voltam preenchidos para os itens da EC válida
                (ver a RPC `devolver_dados_fiscais_para_ec`): na EC os dois são
                leitura. Antes o "Pedido de Compra" era digitado lá, a OS nem o
                conhecia, e a EC ainda esperava por ele para deixar a OS nascer. */}
            <LinhaOs label="Código de Serviço" hint="(vai para os itens da EC)">
              <Input value={os.financeiro.codigoServico} sugestoes={sugestoes.valores.codigoServico} onChange={(e) => updFin({ codigoServico: e.target.value })} />
            </LinhaOs>
            {/* Só leitura (27/11/2026): a ordem de compra é preenchida no item da EC. */}
            <LinhaOs label="Ordem de Compra" hint="(preenchida no item da EC)">
              <Auto v={os.financeiro.ordemCompra || "—"} />
            </LinhaOs>

            {/* RETENÇÕES FISCAIS (15/09/2026) — texto padrão da casa, em box de
                cor própria, porque é o aviso que evita o retrabalho mais caro
                da OS: o fornecedor que emite a nota sem reter o ISSQN devolve
                dinheiro depois, e cobrar essa correção é sempre pior do que o
                aviso. "Não se aplica" é resposta; o campo em branco não. */}
            <LinhaOs
              label="Retenções Fiscais"
              acao={
                <ChaveNaoSeAplica
                  ativo={!!os.financeiro.retencoesNaoSeAplica}
                  onChange={(v) => updFin({ retencoesNaoSeAplica: v })}
                  title="Esta OS não tem retenções fiscais"
                />
              }
            >
              {os.financeiro.retencoesNaoSeAplica ? (
                <AvisoNaoSeAplica />
              ) : (
                <>
                  <Textarea
                    className="min-h-[86px] !bg-warning-soft !border-warning/50"
                    value={os.financeiro.retencoes ?? RETENCOES_PADRAO}
                    onChange={(e) => updFin({ retencoes: e.target.value })}
                  />
                  {(os.financeiro.retencoes ?? RETENCOES_PADRAO) !== RETENCOES_PADRAO && (
                    <button
                      type="button"
                      onClick={() => updFin({ retencoes: RETENCOES_PADRAO })}
                      className="mt-1 text-[12px] font-bold text-primary-dark hover:underline"
                    >
                      Voltar ao texto padrão
                    </button>
                  )}
                </>
              )}
            </LinhaOs>

          </CardOs>
          </>
        ) : (
          <CardOs secao="Faturamento e Contrato" area="Financeiro" tambem="Produção">
            <p className="p-4 text-sm text-ink-2">Os blocos de faturamento e contrato são restritos ao seu perfil.</p>
          </CardOs>
        )}
        </fieldset>


        {/* OS BOTÕES QUE PASSAM O BASTÃO, no FIM do formulário (12/11/2026). A
            Produção preenche a OS inteira — inclusive os blocos do Financeiro,
            para quem os vê —, então o comando fica depois do último bloco. O
            caminho não mudou: na OS cultural vai para a Direção de
            Produção; nas demais, direto para a Coordenação Administrativo-
            Financeira. Fora dos fieldsets, que travam tudo em leitura. */}
        {podeEditar && fase === "producao" && os.id && !encerradaDoc && (
          <div className="flex justify-end">
            <Button icon={<IcSend width={15} height={15} />} disabled={busy} onClick={() => void enviarDaProducao()}>
              {validaContrato ? "Enviar OS para Revisão da Direção" : "Enviar OS para Revisão da Coordenação Administrativo-Financeira"}
            </Button>
          </div>
        )}
        {podeValidarContrato && fase === "direcao" && !encerradaDoc && (
          <div className="flex justify-end">
            <Button icon={<IcCheck width={15} height={15} />} disabled={busy} onClick={() => void validarContrato()}>
              Enviar OS para Revisão da Coordenação Administrativo-Financeira
            </Button>
          </div>
        )}

        {/* O BOTÃO DO BACK-OFFICE, logo depois dos Acertos Financeiros
            (28/10/2026; antes ficava entre o Contrato e os Acertos): é o fim da
            parte do Financeiro. Fora do fieldset, que trava tudo em leitura.
            Gera a pendência do Back-office, como o do cabeçalho. */}
        {editaFinOs && fase === "financeiro" && (
          <div className="flex justify-end">
            <Button
              icon={<IcSend width={15} height={15} />}
              disabled={busy}
              onClick={() => void avancarFase("backoffice", {
                titulo: "Enviar esta OS para emissão pelo Back-office?",
                mensagem: "A OS vira pendência do Back-office, que a emite. Emissão e faturamento continuam editáveis até a emissão.",
                confirmar: "Enviar ao Back-office",
              })}
            >
              Enviar OS para Emissão Back-Office
            </Button>
          </div>
        )}

      </div>

      {previaContrato && (
        <ContratoPreview
          url={previaContrato.url}
          bytes={previaContrato.preparo.bytes}
          nomeArquivo={previaContrato.preparo.nome}
          titulo={previaContrato.preparo.contrato.tituloDocumento}
          versao={previaContrato.preparo.versao}
          jaEmitido={previaContrato.preparo.jaEmitido}
          onFechar={fecharPrevia}
        />
      )}

      {/* Sem a pílula flutuante de pendências nesta tela (29/09/2026): as
          pendências da OS se resolvem nos próprios blocos e na conversa do alto. */}
      {revisao && (
        <RevisaoEcModal
          documento="OS"
          revisao={revisao}
          salvando={busy}
          onVoltar={() => setRevisao(null)}
          onSalvar={() => {
            setRevisao(null);
            void salvar();
          }}
        />
      )}
    </PageShell>
    </FaseDaOsCtx.Provider>
  );

  function setCron(i: number, patch: Partial<Os["cronograma"][number]>) {
    setOs((o) => (o ? { ...o, cronograma: o.cronograma.map((c, j) => (j === i ? { ...c, ...patch } : c)) } : o));
  }

  function removerEtapaCronograma(i: number) {
    setOs((o) => (o ? { ...o, cronograma: o.cronograma.filter((_, j) => j !== i) } : o));
  }

  /** Setas: uma posição por vez. A lista é plana, então não há bloco vizinho para atravessar. */
  function moverCronograma(i: number, direcao: -1 | 1) {
    setOs((o) => (o ? { ...o, cronograma: moverNaLista(o.cronograma, i, direcao) } : o));
  }

  /** Arraste: o `ListaArrastavel` devolve a ordem nova dos ids; o resto segue por eles. */
  function reordenarCronograma(ids: string[]) {
    setOs((o) => {
      if (!o) return o;
      const porId = new Map(o.cronograma.map((c, i) => [idDaEtapa(c, i), c]));
      const ordenado = ids.map((id) => porId.get(id)).filter((c): c is Os["cronograma"][number] => !!c);
      // Só aceita a reordenação que preserva a lista inteira: id que não bateu
      // significaria etapa sumindo do cronograma, e nenhum arraste faz isso.
      return ordenado.length === o.cronograma.length ? { ...o, cronograma: ordenado } : o;
    });
  }
}

/**
 * Âncora da justificativa do BV de UMA forma de UM item — o que hoje trava o
 * salvamento. Há uma por par (item, forma), porque é assim que a justificativa
 * existe desde que o BV passou a ser combinado item a item.
 */
/** Blocos que o aviso precisa abrir antes de rolar até o campo. */
const SECAO_DETALHAMENTO = "Detalhamento da Contratação";
/** Os nomes curtos das etapas na linha do tempo do alto da OS. */
const TITULO_ETAPA_OS: Record<FaseOs, string> = {
  producao: "Produção",
  direcao: "Direção de Produção",
  financeiro: "Financeiro",
  backoffice: "Back-office",
  emitida: "Emitida",
};
const DESCRICAO_ETAPA_OS: Record<FaseOs, string> = {
  producao: "Monta a OS",
  direcao: "Revisa a OS",
  financeiro: "Pagamento e faturamento",
  backoffice: "Revisa e emite",
  emitida: "OS concluída",
};
const SECAO_ACERTOS = "Acertos Financeiros";

/**
 * Uma linha do Acerto Financeiro: o valor calculado, que se pode digitar por
 * cima (18/11/2026). Digitado diferente do cálculo, aparece "Voltar ao
 * automático" com o valor que o sistema calcularia.
 */
function ValorDoAcerto({
  campo,
  acerto,
  financeiro,
  onFin,
  destaque,
}: {
  campo: CampoAcerto;
  acerto: ReturnType<typeof calcularAcerto>;
  financeiro: Os["financeiro"];
  onFin: (patch: Partial<Os["financeiro"]>) => void;
  destaque?: boolean;
}) {
  const gravar = (valor: number | undefined) => {
    const dig = { ...(financeiro.acertoDigitado ?? {}) };
    // SÓ FICA GRAVADO O QUE DIFERE DO CÁLCULO (27/11/2026). O campo avisa o valor
    // também ao SAIR dele, mesmo sem ninguém digitar: passar pelo campo (com o
    // Tab ou um clique) gravava o número daquele momento como "digitado", e a
    // linha deixava de acompanhar a conta — mudava a nota e o acréscimo, os
    // encargos e a devolução ficavam parados no valor antigo.
    if (valor === undefined || Math.round(valor * 100) === Math.round(acerto.automatico[campo] * 100)) delete dig[campo];
    else dig[campo] = valor;
    // O campo antigo do valor original (17/11/2026) passa a morar aqui.
    onFin(campo === "valorOriginal" ? { acertoDigitado: dig, valorOriginalServicos: undefined } : { acertoDigitado: dig });
  };
  return (
    <div className="flex items-center gap-2 flex-wrap">
      <CurrencyInput
        className={cx("!w-44", destaque && "font-display font-bold")}
        value={acerto[campo]}
        onValue={(v) => gravar(v)}
        aria-label={campo}
      />
      {acerto.digitado[campo] && (
        <button
          type="button"
          onClick={() => gravar(undefined)}
          className="text-[11.5px] font-bold text-ink-3 hover:text-primary-dark input-focus rounded px-1"
        >
          Voltar ao automático ({brl(acerto.automatico[campo])})
        </button>
      )}
    </div>
  );
}

/** Colunas do cronograma do fornecedor — cabeçalho e linhas usam a MESMA grade. */
/**
 * Colunas do cronograma do fornecedor — cabeçalho e linhas usam a MESMA grade.
 *
 * As sete colunas somam bem mais que a largura de um celular, e empilhá-las
 * quebraria o alinhamento entre o cabeçalho e as linhas — que é o que faz a
 * tabela ser legível. Então no celular ela ROLA na horizontal, com uma largura
 * mínima que preserva a grade; o container da rolagem é o `div` de fora (ver
 * onde `GRADE_CRONOGRAMA` é usado).
 */
const GRADE_CRONOGRAMA =
  "grid grid-cols-[auto_auto_150px_130px_1fr_1.5fr_auto] gap-2 min-w-[860px] md:min-w-0";

/**
 * Chave estável da etapa. O `id` é preenchido no carregamento da OS (ver
 * `aplicarAutoPreenchimento`); o índice fica só como rede para o caso de uma
 * etapa nova aparecer antes disso — sem chave, o arraste não teria o que mover.
 */
const idDaEtapa = (c: Os["cronograma"][number], i: number) => c.id ?? `etapa-${i}`;

/* ---------------------------------------------------------------------------
 * Layout espelhando o "Modelo Novo" da Pólobh em Excel: faixas de seção e
 * linhas em duas colunas (RÓTULO | VALOR), na mesma ordem da planilha.
 * ------------------------------------------------------------------------- */

/**
 * Bloco/quadro de uma seção — equivale a um trecho da planilha, e RECOLHE.
 *
 * A OS aberta é uma folha de quinze blocos; quem entra para conferir um deles
 * rolava por todos os outros. A faixa cinza (a mesma barra de seção do modelo
 * em Excel) virou o botão que abre e fecha o bloco, e com tudo fechado a tela
 * é o sumário da OS. A ação da seção, quando existe, fica fora do botão: quem
 * clica em "Consultar CNPJ" não quer fechar o bloco.
 */
/**
 * QUEM PREENCHE cada bloco da OS (27/10/2026): a etiqueta no cabeçalho diz de
 * qual área é o bloco — Produção monta, Financeiro conclui, Back-office emite.
 * Cada área tem a sua cor, para o bloco ser reconhecido de relance.
 */
const COR_AREA: Record<AreaOs, string> = {
  "Produção": "bg-[#E3F0FF] text-[#1D4E89] border-[#B9D5F5]",
  "Direção de Produção": "bg-[#FFF1E0] text-[#8A4B0F] border-[#F5D3AE]",
  "Financeiro": "bg-[#E6F6EC] text-[#1E6B3A] border-[#BFE3CC]",
  "Back-office": "bg-[#F3E8FF] text-[#5B2C83] border-[#DCC5F2]",
};

/** Contorno e faixa do bloco quando é a vez da área dele. */
const DESTAQUE_AREA: Record<AreaOs, { borda: string; faixa: string }> = {
  "Produção": { borda: "border-[#4A90D9] ring-2 ring-[#4A90D9]/25", faixa: "bg-[#CFE3FA]" },
  "Direção de Produção": { borda: "border-[#E08A2E] ring-2 ring-[#E08A2E]/25", faixa: "bg-[#FBE0C2]" },
  "Financeiro": { borda: "border-[#3FA36B] ring-2 ring-[#3FA36B]/25", faixa: "bg-[#CDEBD8]" },
  "Back-office": { borda: "border-[#8A5CC2] ring-2 ring-[#8A5CC2]/25", faixa: "bg-[#E6D6F7]" },
};

/** A etapa em que a OS está — os blocos se destacam conforme ela (ver `vezDoBloco`). */
const FaseDaOsCtx = createContext<FaseOs | null>(null);

function EtiquetaArea({ area, tambem, sufixo, alinhada = false }: { area: AreaOs; tambem?: AreaOs; sufixo?: string; alinhada?: boolean }) {
  const fase = useContext(FaseDaOsCtx);
  const situacao = fase ? vezDoBloco(area, fase) : null;
  // "Produção e Financeiro": o bloco é do Financeiro, mas a Produção também o
  // preenche (12/11/2026).
  const rotuloArea = [tambem, area].filter(Boolean).join(" e ");
  // No cabeçalho dos blocos (12/11/2026) a etiqueta e o recado ficam em COLUNAS de
  // largura fixa, iguais em todos os blocos: antes cada linha se ajustava ao que
  // tinha à direita, e as pílulas e os avisos de um bloco para outro ficavam
  // desencontrados. Em tela estreita volta a quebrar linha, como sempre.
  return (
    <span className={cx("inline-flex items-center gap-1.5 flex-wrap", alinhada && "md:flex-nowrap md:gap-0")}>
      <span className={cx(alinhada && "md:w-[17rem] md:shrink-0")}>
        <span
          title={`Bloco preenchido por: ${rotuloArea}`}
          className={cx("inline-flex items-center rounded-full border px-2 py-0.5 text-[10.5px] font-extrabold uppercase tracking-[0.04em] whitespace-nowrap", COR_AREA[area])}
        >
          Preenche: {rotuloArea}{sufixo ? ` ${sufixo}` : ""}
        </span>
      </span>
      {situacao && (
        <span className={cx(alinhada && "md:w-[18.5rem] md:shrink-0")}>
          {situacao.vez ? (
            <span className="inline-flex items-center rounded-full bg-ink text-white px-2 py-0.5 text-[10.5px] font-extrabold uppercase tracking-[0.04em] whitespace-nowrap">
              É a vez deste bloco
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-ink-2 whitespace-nowrap">
              <IcCadeado width={12} height={12} /> {situacao.aviso}
            </span>
          )}
        </span>
      )}
    </span>
  );
}

function CardOs({
  className,
  secao,
  area,
  tambem,
  acaoSecao,
  acaoSoAberto,
  children,
}: {
  className?: string;
  /** Área que preenche o bloco — vira a etiqueta "Preenche: …" no cabeçalho. */
  area?: AreaOs;
  /** Outra área que também o preenche ("Preenche: Produção e Financeiro"). */
  tambem?: AreaOs;
  /** Título da faixa — é ele que identifica o bloco no recolher/expandir. */
  secao: string;
  acaoSecao?: ReactNode;
  /** A ação só aparece com o bloco aberto (ex.: "Consultar CNPJ", que age sobre campos que o bloco fechado esconde). */
  acaoSoAberto?: boolean;
  children: ReactNode;
}) {
  // A OS abre só com os títulos dos blocos (28/10/2026); a seta abre cada um.
  const { recolhida, alternar } = useSecaoRecolhivel(idSecao(secao), { fechadoDeInicio: true });
  // PELO TAB (27/11/2026): chegar ao título do bloco abre o bloco; sair dele o recolhe de novo.
  const { aoFocarCabecalho, aoSairDoBloco } = useAbreNoTab(!recolhida, alternar);
  const fase = useContext(FaseDaOsCtx);
  const destaque = area && fase && vezDoBloco(area, fase).vez ? DESTAQUE_AREA[area] : null;
  return (
    <div onBlur={aoSairDoBloco} className={cx("bg-surface border border-border rounded-card shadow-card overflow-clip [&_input:not([type=checkbox]):not([type=radio])]:!h-8 [&_select]:!h-8 [&_input]:!py-0 [&_select]:!py-0", className, destaque?.borda)}>
      <div className={cx(destaque ? destaque.faixa : "bg-[#C0C0C0]", "px-4 py-1.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1")}>
        {/* NÃO é um <button> (28/10/2026): os blocos de outra área ficam dentro
            de um `fieldset disabled` (leitura), que desliga todo botão lá
            dentro — e a seta parava de abrir o bloco. Abrir e fechar é só ver,
            então vale para qualquer pessoa, em qualquer fase. */}
        <div
          role="button"
          tabIndex={0}
          onClick={alternar}
          onFocus={aoFocarCabecalho}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              alternar();
            }
          }}
          aria-expanded={!recolhida}
          className="flex items-center gap-2 flex-1 min-w-[min(100%,15rem)] text-left text-ink hover:opacity-80 transition-opacity cursor-pointer select-none rounded-md focus-visible:outline-2 focus-visible:outline-primary"
        >
          <span className="inline-flex items-center justify-center h-6 w-6 rounded-full bg-white/70 text-ink shrink-0" title={recolhida ? "Abrir o bloco" : "Fechar o bloco"}>
            <Chevron aberta={!recolhida} />
          </span>
          <h3 className="font-display font-bold text-[12.5px] uppercase tracking-[0.05em] text-ink">{secao}</h3>
        </div>
        {area && <EtiquetaArea area={area} tambem={tambem} alinhada />}
        {/* Coluna fixa mesmo sem ação (ou com o bloco fechado): é ela que mantém
            as etiquetas de todos os blocos na mesma vertical. */}
        <div className="shrink-0 md:w-[10rem] flex justify-end">{acaoSecao && !(acaoSoAberto && recolhida) ? acaoSecao : null}</div>
      </div>
      {/* Fechado, o conteúdo só fica OCULTO (e não fora da tela): assim o
          "ir até a pendência" acha o campo e abre o bloco antes de rolar. */}
      <div data-secao-conteudo={idSecao(secao)} hidden={recolhida}>{children}</div>
    </div>
  );
}

/** Sub-cabeçalho — cinza claro das barras de grupo da planilha (COR.groupGray). */
function SubSecao({ children }: { children: ReactNode }) {
  return (
    <div className="bg-[#D9D9D9] border-y border-border px-4 py-2 text-center font-bold text-[11.5px] uppercase tracking-[0.04em] text-ink">
      {children}
    </div>
  );
}

/** Linha "rótulo | valor" — as duas colunas do modelo em Excel. */
function LinhaOs({
  label,
  hint,
  acao,
  id,
  obrigatorio,
  children,
}: {
  label: string;
  hint?: string;
  /** Marca o rótulo com * vermelho (exigido para emitir a OS). */
  obrigatorio?: boolean;
  acao?: ReactNode;
  /** Âncora do destaque — usada quando este campo trava o salvamento. */
  id?: string;
  children: ReactNode;
}) {
  return (
    <div id={id} className="grid md:grid-cols-[240px_minmax(0,1fr)] gap-x-4 items-start px-4 py-0 border-b border-border-soft last:border-b-0">
      <div className="md:py-1 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <span className="block text-[11.5px] font-extrabold uppercase tracking-[0.03em] text-ink-2">{label}{obrigatorio && <MarcaObrigatorio title="Obrigatório para emitir a OS" />}</span>
          {hint && <span className="block text-[10.5px] font-semibold text-ink-3">{hint}</span>}
        </div>
        {acao && <div className="shrink-0 md:hidden">{acao}</div>}
      </div>
      <div className="min-w-0 py-px flex items-start gap-2">
        <div className="min-w-0 flex-1">{children}</div>
        {acao && <div className="shrink-0 hidden md:block pt-0.5">{acao}</div>}
      </div>
    </div>
  );
}

/**
 * Item de Logística ou de Infraestrutura, com a resposta "Não se aplica".
 *
 * Mesma interação das opções de valor do item da EC, e pelo mesmo motivo: ou a
 * pessoa escreve o combinado, ou responde que aquilo não vale para esta OS. O
 * que não se aplica some do documento e da planilha (ver `itensVisiveis`) —
 * então a tela precisa deixar isso explícito, e não parecer um campo apagado.
 *
 * O texto digitado NÃO é apagado ao marcar: quem marcou por engano volta atrás
 * sem perder o que escreveu.
 */
/**
 * Os dados de um tomador que não está em cadastro nenhum (15/09/2026).
 *
 * "Acrescentar aqui as API's para preenchimento automático dos dados a partir
 * do Número do CNPJ e Lupa para pesquisa da Inscrição Municipal no Site da PBH"
 * — check-list da Pólobh. As duas coisas já existiam no sistema (a consulta de
 * CNPJ do cliente e do fornecedor, e a lupa da Inscrição Municipal); o que
 * faltava era o lugar onde usá-las.
 *
 * A consulta preenche o que a Receita devolve e NÃO apaga o que já estava
 * escrito: quem corrigiu um endereço à mão não o perde por clicar na lupa
 * depois.
 */
function TomadorAvulsoCampos({
  dados,
  editavel,
  onDados,
}: {
  dados: TomadorAvulso | undefined;
  /** O bloco está aberto para edição — só aí a busca automática roda. */
  editavel: boolean;
  onDados: (d: TomadorAvulso) => void;
}) {
  const [buscando, setBuscando] = useState(false);
  const [aviso, setAviso] = useState("");
  const atual: TomadorAvulso = dados ?? {
    razaoSocial: "", endereco: "", cnpjCpf: "", inscricaoEstadual: "", inscricaoMunicipal: "",
  };
  /** O que está na tela AGORA — a resposta da busca chega depois e não pode usar a foto velha. */
  const ultimo = useRef(atual);
  ultimo.current = atual;
  /** O documento cujos dados estão na tela (o que estava gravado, ou o último buscado). */
  const docDosDados = useRef(onlyDigits(atual.cnpjCpf));
  const mudar = (patch: Partial<TomadorAvulso>) => onDados({ ...ultimo.current, ...patch });

  /**
   * Os dados do tomador pelo CPF/CNPJ (18/11/2026): os cadastros de clientes e
   * de fornecedores primeiro, a Receita depois — e sozinha, assim que o
   * documento fica completo. O botão continua para buscar de novo.
   */
  async function consultar() {
    const doc = onlyDigits(atual.cnpjCpf);
    if (!documentoCompleto(doc)) {
      setAviso("Informe um CPF ou CNPJ válido para consultar.");
      return;
    }
    /*
     * Mesmo documento: a busca só COMPLETA o que está vazio — quem corrigiu um
     * endereço à mão não o perde. Outro documento (outra empresa): os dados da
     * tela são da anterior e dão lugar aos da nova.
     */
    const outroDocumento = !!docDosDados.current && docDosDados.current !== doc;
    docDosDados.current = doc;
    setBuscando(true);
    setAviso("");
    try {
      const d = await buscarPorDocumento(doc, { clientes: true, fornecedores: true });
      // O documento mudou enquanto a busca corria: esta resposta é de outro.
      if (onlyDigits(ultimo.current.cnpjCpf) !== doc) return;
      if (!d) {
        setAviso("Documento sem cadastro na casa: preencha os dados abaixo.");
        if (outroDocumento) mudar({ razaoSocial: "", endereco: "", inscricaoEstadual: "", inscricaoMunicipal: "" });
        return;
      }
      const na = ultimo.current;
      const manter = (campo: string) => (outroDocumento ? "" : campo);
      mudar({
        razaoSocial: manter(na.razaoSocial) || d.razaoSocial,
        endereco: manter(na.endereco) || d.endereco,
        inscricaoEstadual: ieDaBusca(d, manter(na.inscricaoEstadual)),
        inscricaoMunicipal: manter(na.inscricaoMunicipal) || d.inscricaoMunicipal,
      });
      setAviso(AVISO_ORIGEM[d.origem]);
    } catch (e) {
      setAviso((e as Error).message);
    } finally {
      setBuscando(false);
    }
  }
  // Só quando o bloco está aberto: em leitura, "Cancelar edição" que troca o
  // documento na tela não pode disparar busca nem mexer na OS.
  useAoCompletarDocumento(atual.cnpjCpf, editavel, () => void consultar());

  return (
    <>
      <LinhaOs
        label="CNPJ/CPF"
        acao={
          <Button variant="soft" size="sm" icon={<IcSearch width={15} height={15} />} onClick={() => void consultar()} disabled={buscando || !flags.consultaCnpj}>
            {buscando ? "Consultando…" : "Consultar CNPJ"}
          </Button>
        }
      >
        <Input value={atual.cnpjCpf} inputMode="numeric" placeholder="00.000.000/0000-00" onChange={(e) => mudar({ cnpjCpf: maskCpfCnpjInput(e.target.value) })} />
        {aviso && <p className="mt-1 text-[12px] text-info">{aviso}</p>}
      </LinhaOs>
      <LinhaOs label="Razão Social">
        <Input formato="titulo-empresa" value={atual.razaoSocial} onChange={(e) => mudar({ razaoSocial: e.target.value })} />
      </LinhaOs>
      <LinhaOs label="Endereço">
        <EnderecoCampos value={atual.endereco} onChange={(endereco) => mudar({ endereco })} />
      </LinhaOs>
      <LinhaOs label="Inscrição Estadual">
        <Input value={atual.inscricaoEstadual} onChange={(e) => mudar({ inscricaoEstadual: e.target.value })} />
      </LinhaOs>
      <LinhaOs label="Inscrição Municipal">
        <InscricaoMunicipalInput value={atual.inscricaoMunicipal} onChange={(inscricaoMunicipal) => mudar({ inscricaoMunicipal })} />
      </LinhaOs>
    </>
  );
}

/**
 * Um bloco de itens da OS — Logística, Infraestrutura ou um grupo criado aqui.
 *
 * Três coisas mudaram em 15/09/2026, e as três vêm do mesmo pedido:
 *
 *  · UM ITEM POR LINHA. Lado a lado, o rótulo e o campo disputavam a mesma
 *    largura, e os de nome longo ("Estacionamento Equipe") quebravam em duas
 *    linhas desalinhando a coluna vizinha. Em linha própria também sobra lugar
 *    para as setas e para o "não se aplica" sem espremer nada.
 *  · ITEM NOVO, criado nesta OS. A lista fixa cobre o que se repete em toda OS;
 *    o que é daquele evento ("gerador de 180 kVA", "balsa para a ilha") não
 *    tinha onde ser escrito senão nas Observações Gerais, onde o fornecedor não
 *    procura.
 *  · ORDEM. Fixos e criados convivem na mesma lista e se movem com as setas —
 *    o mesmo par arraste/setas do cronograma e dos itens da EC, aqui só com as
 *    setas: a lista é curta e o arraste pediria uma alça em cada linha.
 *
 * O bloco INTEIRO pode não se aplicar (é o caso de um grupo criado e depois
 * dispensado), e aí some do documento como qualquer item marcado.
 */
function BlocoDeItens<C extends string>({
  titulo,
  tituloEditavel,
  campos,
  bloco,
  valorDe,
  sugestoes,
  onBloco,
  onCampo,
  onTitulo,
  onExcluir,
  ancoraDom,
  naoSeAplica,
  onNaoSeAplica,
}: {
  titulo: string;
  /** O bloco inteiro não se aplica a esta OS (Logística e Infraestrutura). */
  naoSeAplica?: boolean;
  onNaoSeAplica?: (v: boolean) => void;
  tituloEditavel?: boolean;
  campos: readonly { campo: C; rotulo: string }[];
  bloco: { naoAplicaveis?: readonly C[]; extras?: ItemExtraOs[]; ordem?: string[] } | undefined;
  /** O valor de cada campo fixo do bloco. */
  valorDe: (campo: C) => string;
  sugestoes: Record<string, string[]>;
  /** Metadados do bloco: o que não se aplica, os itens criados aqui e a ordem. */
  onBloco: (patch: { naoAplicaveis?: C[]; extras?: ItemExtraOs[]; ordem?: string[] }) => void;
  /** O valor de um item FIXO — o único patch que depende do tipo do bloco. */
  onCampo: (campo: C, valor: string) => void;
  onTitulo?: (nome: string) => void;
  onExcluir?: () => void;
  ancoraDom?: string;
}) {
  const itens = itensDoBloco(bloco, campos, valorDe);
  const fora: readonly C[] = bloco?.naoAplicaveis ?? [];
  const extras = bloco?.extras ?? [];

  /** A ordem atual, escrita por extenso — é o que as setas reescrevem. */
  const ordemAtual = itens.map((i) => i.chave);

  const mover = (indice: number, direcao: -1 | 1) => {
    const destino = indice + direcao;
    if (destino < 0 || destino >= ordemAtual.length) return;
    const nova = [...ordemAtual];
    [nova[indice], nova[destino]] = [nova[destino], nova[indice]];
    onBloco({ ordem: nova });
  };

  const alternar = (chave: C, extra: boolean) => {
    if (extra) {
      onBloco({ extras: extras.map((e) => (e.id === chave ? { ...e, naoSeAplica: !e.naoSeAplica } : e)) });
      return;
    }
    onBloco({
      naoAplicaveis: fora.includes(chave) ? fora.filter((c) => c !== chave) : [...fora, chave],
    });
  };

  const escrever = (chave: C, extra: boolean, valor: string) => {
    if (extra) onBloco({ extras: extras.map((e) => (e.id === chave ? { ...e, valor } : e)) });
    else onCampo(chave, valor);
  };

  const adicionarItem = () => {
    const novo: ItemExtraOs = { id: novoId(), rotulo: "", valor: "" };
    onBloco({ extras: [...extras, novo], ordem: [...ordemAtual, novo.id] });
  };

  const naoAplicaveisVisiveis = itens.filter((i) => i.naoSeAplica).length;

  return (
    <LinhaOs
      id={ancoraDom}
      label={titulo}
      hint={naoSeAplica ? "(fora do documento)" : naoAplicaveisVisiveis ? `(${naoAplicaveisVisiveis} fora do documento)` : undefined}
      acao={
        <div className="flex items-center gap-2">
          {/* O bloco inteiro pode não se aplicar (27/11/2026), como o cronograma:
              uma chave só, em vez de marcar item por item. */}
          {onNaoSeAplica && (
            <ChaveNaoSeAplica
              ativo={!!naoSeAplica}
              onChange={onNaoSeAplica}
              title={`${titulo} não se aplica a esta OS — o bloco some do documento`}
            />
          )}
          {!naoSeAplica && <Button variant="secondary" size="sm" onClick={adicionarItem}>+ Item</Button>}
          {onExcluir && (
            <button
              type="button"
              onClick={onExcluir}
              className="text-ink-3 hover:text-danger px-1.5"
              title={`Excluir o grupo ${titulo}`}
              aria-label={`Excluir o grupo ${titulo}`}
            >
              ✕
            </button>
          )}
        </div>
      }
    >
      {naoSeAplica ? (
        <AvisoNaoSeAplica>Não se aplica — {titulo.toLocaleLowerCase("pt-BR")} não sai nesta OS.</AvisoNaoSeAplica>
      ) : (
      <>
      {tituloEditavel && onTitulo && (
        <Input
          className="!h-9 mb-2 font-bold"
          formato="grupo"
          value={titulo}
          onChange={(e) => onTitulo(e.target.value)}
          placeholder="Nome do grupo (ex.: Segurança)"
          aria-label="Nome do grupo"
        />
      )}
      <div className="py-1 space-y-1.5">
        {itens.map((item, i) => {
          const extraDoItem = extras.find((e) => e.id === item.chave);
          return (
            <div key={item.chave} className="grid grid-cols-[auto_minmax(0,13rem)_minmax(0,1fr)_auto] items-center gap-2">
              <MoverSetas
                rotulo={item.rotulo || "o item"}
                podeSubir={i > 0}
                podeDescer={i < itens.length - 1}
                onSubir={() => mover(i, -1)}
                onDescer={() => mover(i, 1)}
              />
              {/* O rótulo do item fixo é da casa e não se edita; o do item
                  criado aqui é justamente o que quem cria precisa escrever. */}
              {item.extra ? (
                <Input
                  className="!h-9 !text-[12.5px]"
                  formato="item"
                  value={extraDoItem?.rotulo ?? ""}
                  onChange={(e) => onBloco({ extras: extras.map((x) => (x.id === item.chave ? { ...x, rotulo: e.target.value } : x)) })}
                  placeholder="Nome do item"
                  aria-label="Nome do item"
                />
              ) : (
                <span className="text-[11.5px] font-extrabold uppercase tracking-[0.03em] text-ink-2 truncate" title={item.rotulo}>
                  {item.rotulo}
                </span>
              )}
              {item.naoSeAplica ? (
                <AvisoNaoSeAplica compacto>Não se aplica</AvisoNaoSeAplica>
              ) : (
                <Input
                  className="!h-9"
                  sugestoes={sugestoes[item.chave] ?? []}
                  value={item.valor}
                  onChange={(e) => escrever(item.chave as C, item.extra, e.target.value)}
                  aria-label={item.rotulo || "Valor do item"}
                />
              )}
              <div className="flex items-center gap-1 shrink-0">
                <ChaveNaoSeAplica
                  ativo={!!item.naoSeAplica}
                  onChange={() => alternar(item.chave as C, item.extra)}
                  title="Este item não se aplica — some do documento e da planilha"
                />
                {item.extra && (
                  <button
                    type="button"
                    onClick={() => onBloco({ extras: extras.filter((e) => e.id !== item.chave) })}
                    className="text-ink-3 hover:text-danger px-1"
                    title="Excluir este item"
                    aria-label={`Excluir ${item.rotulo || "o item"}`}
                  >
                    ✕
                  </button>
                )}
              </div>
            </div>
          );
        })}
        {itens.length === 0 && (
          <p className="text-[12.5px] text-ink-3 px-1">Nenhum item. Use “+ Item” para acrescentar.</p>
        )}
      </div>
      </>
      )}
    </LinhaOs>
  );
}


/**
 * Tabela do Resumo dos Custos: o item e as três formas de cobrá-lo.
 *
 * As colunas são CENÁRIOS alternativos para o mesmo item — a soma de uma
 * responde "quanto sairia se tudo fosse cobrado assim". Por isso a linha de
 * totais não fecha uma conta entre elas, e a de baixo separa o que gera nota
 * fiscal (as duas colunas "com NF") do que não gera.
 *
 * Célula vazia é "não se aplica", e é diferente de R$ 0,00: uma é resposta da
 * produção, a outra é um valor.
 */
/**
 * A tabela de formas de pagamento de UM item, SÓ LEITURA (29/09/2026).
 *
 * Valores, BV e justificativas são os da EC — quem os muda é a EC, e a OS não
 * os reescreve. O que se faz aqui é ESCOLHER qual das três formas vale para o
 * item (o Financeiro, na sua fase); o Resumo dos Custos acompanha a escolha.
 * A forma sem valor não pode ser escolhida, e a OS não mistura formas (ver
 * `problemasDaContratacao`).
 */
function ItemContratacao({
  item,
  nome,
  grupo,
  descricao,
  podeEscolher,
  onUpd,
}: {
  item: ItemContratacaoOs;
  nome: string;
  grupo: string;
  descricao: string;
  podeEscolher: boolean;
  onUpd: (patch: Partial<ItemContratacaoOs>) => void;
}) {
  const bv = bvDoItem(item);
  const adotada = formaDoItem(item);

  return (
    <div className="rounded-card border border-border-soft bg-surface p-3">
      <div className="mb-2">
        <span className="text-[13px] font-bold text-ink">{nome}</span>
        <span className="text-[11.5px] text-ink-3"> · {grupo}</span>
        {descricao && <div className="text-[12px] text-ink-2">{descricao}</div>}
      </div>

      <div className="grid sm:grid-cols-3 gap-2">
        {COLUNAS_CONTRATACAO.map(({ chave, longo }) => {
          const opcao = item[chave];
          const temValor = !opcao.naoSeAplica && (Number(opcao.valor) || 0) > 0;
          const escolhida = adotada === chave;
          const justificativa = (opcao.justificativaBv ?? "").trim();
          return (
            <label
              key={chave}
              className={cx(
                "block rounded-btn border-[1.5px] px-2 py-1.5",
                escolhida ? "border-active-border bg-primary-soft/40" : "border-border-soft bg-[#FCFCFD]",
                temValor && podeEscolher ? "cursor-pointer" : "cursor-default"
              )}
            >
              <span className="flex items-start gap-1.5">
                <input
                  type="radio"
                  name={`forma-${item.ecLinhaId}`}
                  checked={escolhida}
                  disabled={!podeEscolher || !temValor}
                  onChange={() => onUpd({ forma: chave })}
                  className="mt-0.5 h-3.5 w-3.5 accent-[#F2820D] shrink-0"
                />
                <span className="text-[11px] font-bold leading-tight text-ink-2">{longo}</span>
              </span>
              <span className={cx("mt-1 block text-[13px] font-display font-bold", temValor ? "text-ink" : "text-ink-3")}>
                {opcao.naoSeAplica ? "Não se aplica" : brl(opcao.valor)}
              </span>
              {chave === "comBvNf" && temValor && (
                <span className="block text-[11px] font-semibold text-ink-3">
                  BV {item.bv.modo === "percentual" ? `${item.bv.valor}%` : brl(item.bv.valor)}
                  {escolhida && ` · ${brl(bv.valor)}`}
                </span>
              )}
              {justificativa && (
                <span className="mt-1 block text-[11.5px] text-ink-2 whitespace-pre-wrap">
                  <span className="font-bold text-ink-3">Justificativa do BV: </span>
                  {justificativa}
                </span>
              )}
            </label>
          );
        })}
      </div>
      {!adotada && (
        <p className="mt-1.5 text-[11.5px] font-bold text-warning">Escolha a forma de pagamento deste item.</p>
      )}
    </div>
  );
}


/**
 * CAIXA COMBINADA (27/11/2026): um campo em que se DIGITA direto e que também
 * abre a lista das opções — as já usadas pela casa, em ordem de leitura.
 *
 * A primeira versão era uma lista fechada com "Outra (digitar)…" no fim: para
 * escrever uma rubrica nova era preciso escolher essa opção antes. Agora o
 * campo é sempre de texto; a lista é ajuda, não porta de entrada:
 *   · digitar filtra as opções que contêm o que foi escrito;
 *   · a seta do campo (ou seta para baixo no teclado) abre a lista inteira;
 *   · setas andam, Enter escolhe, Esc fecha; clicar fora também.
 *
 * A ordem: número na frente ordena por grandeza ("9 - …" antes de "52 - …"), e
 * o resto por ordem alfabética, sem olhar acento ou caixa.
 */
function ListaComDigitacao({
  valor,
  opcoes,
  onValor,
  rotulo,
  placeholder,
}: {
  valor: string;
  opcoes: string[];
  onValor: (v: string) => void;
  rotulo: string;
  placeholder?: string;
}) {
  const [aberta, setAberta] = useState(false);
  /** Só filtra depois de a pessoa digitar: abrir pela seta mostra a lista inteira. */
  const [filtrando, setFiltrando] = useState(false);
  const [ativa, setAtiva] = useState(-1);
  const raiz = useRef<HTMLDivElement>(null);
  const idLista = useId();

  const ordenadas = useMemo(() => {
    const limpas = [...new Set(opcoes.map((o) => (o ?? "").trim()).filter(Boolean))];
    return limpas.sort((a, b) => a.localeCompare(b, "pt-BR", { numeric: true, sensitivity: "base" }));
  }, [opcoes]);
  const semAcento = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLocaleLowerCase("pt-BR");
  const visiveis = useMemo(() => {
    const termo = semAcento(valor.trim());
    return filtrando && termo ? ordenadas.filter((o) => semAcento(o).includes(termo)) : ordenadas;
    // `semAcento` é pura; não entra nas dependências.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ordenadas, valor, filtrando]);

  useEffect(() => {
    if (!aberta) return;
    const fora = (e: MouseEvent) => {
      if (raiz.current && !raiz.current.contains(e.target as Node)) setAberta(false);
    };
    document.addEventListener("mousedown", fora);
    return () => document.removeEventListener("mousedown", fora);
  }, [aberta]);
  // A opção destacada acompanha a rolagem da lista.
  useEffect(() => {
    if (aberta && ativa >= 0) raiz.current?.querySelector(`[data-indice="${ativa}"]`)?.scrollIntoView({ block: "nearest" });
  }, [aberta, ativa]);

  const abrir = (comFiltro: boolean) => {
    setFiltrando(comFiltro);
    setAtiva(comFiltro ? -1 : Math.max(ordenadas.indexOf(valor.trim()), -1));
    setAberta(true);
  };
  const escolher = (opcao: string) => {
    onValor(opcao);
    setAberta(false);
  };

  return (
    <div
      ref={raiz}
      className="relative"
      // Saiu do campo pelo Tab: a lista fecha.
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setAberta(false);
      }}
    >
      <Input
        className="!pr-9"
        value={valor}
        placeholder={placeholder}
        role="combobox"
        aria-label={rotulo}
        aria-expanded={aberta}
        aria-controls={idLista}
        aria-autocomplete="list"
        autoComplete="off"
        onChange={(e) => {
          onValor(e.target.value);
          abrir(true);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            if (!aberta) return abrir(false);
            if (!visiveis.length) return;
            const passo = e.key === "ArrowDown" ? 1 : -1;
            setAtiva((i) => (i + passo + visiveis.length) % visiveis.length);
          } else if (e.key === "Enter" && aberta && ativa >= 0 && visiveis[ativa]) {
            e.preventDefault();
            escolher(visiveis[ativa]);
          } else if (e.key === "Escape" && aberta) {
            e.preventDefault();
            setAberta(false);
          }
        }}
      />
      <button
        type="button"
        tabIndex={-1}
        aria-label={`Abrir a lista: ${rotulo}`}
        onClick={() => (aberta ? setAberta(false) : abrir(false))}
        className="absolute inset-y-0 right-0 flex w-9 items-center justify-center text-ink-3 hover:text-ink"
      >
        <IcSetaLista aberta={aberta} />
      </button>
      {aberta && visiveis.length > 0 && (
        <ul
          id={idLista}
          role="listbox"
          aria-label={rotulo}
          className="absolute left-0 right-0 top-full z-30 mt-1 max-h-64 overflow-auto rounded-card border border-border bg-surface py-1 shadow-modal"
        >
          {visiveis.map((o, i) => (
            <li
              key={o}
              role="option"
              aria-selected={o === valor.trim()}
              data-indice={i}
              // mousedown, e não click: o campo não perde o foco antes da escolha.
              onMouseDown={(e) => {
                e.preventDefault();
                escolher(o);
              }}
              onMouseEnter={() => setAtiva(i)}
              className={cx(
                "cursor-pointer px-3 py-2 text-[13px]",
                i === ativa ? "bg-primary-soft text-ink" : "text-ink",
                o === valor.trim() && "font-bold"
              )}
            >
              {o}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** A seta da caixa combinada — a mesma das listas do formulário. */
function IcSetaLista({ aberta }: { aberta: boolean }) {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={cx("transition-transform", aberta && "rotate-180")}>
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}

/**
 * CNAE da nota: as atividades DESTE CNPJ, e não uma lista geral.
 *
 * Antes era um campo de texto com `datalist`, misturando os CNAEs do cartão
 * CNPJ do fornecedor com todos os que a casa já digitou em qualquer OS. Como o
 * `datalist` só filtra enquanto se digita, e ninguém sabe de cor o código, na
 * prática a lista não ajudava — e ainda oferecia o CNAE de OUTRA empresa como
 * se fosse deste fornecedor, que é o erro que a nota não pode ter.
 *
 * Com o cartão CNPJ consultado, isto vira uma lista fechada das atividades
 * daquele CNPJ (a principal primeiro, como a Receita devolve), com escape para
 * digitar — o cartão pode estar desatualizado, e o financeiro precisa poder
 * corrigir. Sem atividade nenhuma para o CNPJ (ou com CPF), é texto livre —
 * sem a "memória da casa": o CNAE de outra empresa não é opção (27/11/2026).
 */
function CnaeDoFornecedor({
  valor,
  doCnpj,
  onValor,
}: {
  valor: string;
  doCnpj: string[];
  onValor: (v: string) => void;
}) {
  const [digitando, setDigitando] = useState(false);
  const OUTRO = "__outro__";
  // Valor gravado que não está no cartão (CNAE antigo, ou digitado à mão) entra
  // como opção: `select` com valor fora das opções aparece vazio, e salvar
  // depois disso apagaria o dado sem ninguém ver.
  const opcoes = valor && !doCnpj.includes(valor) ? [valor, ...doCnpj] : doCnpj;

  if (!doCnpj.length || digitando) {
    return (
      <>
        {/* Sem sugestões (27/11/2026): os CNAEs usados em outras OS são de OUTRAS
            empresas, e oferecê-los aqui levava à nota a atividade errada. */}
        <Input
          value={valor}
          onChange={(e) => onValor(e.target.value)}
          placeholder="Ex.: 9001-9/06 - Atividades de sonorização e de iluminação"
        />
        {doCnpj.length > 0 && (
          <button type="button" onClick={() => setDigitando(false)} className="mt-1.5 text-[12px] font-bold text-primary-dark hover:underline">
            Voltar às atividades do CNPJ
          </button>
        )}
      </>
    );
  }
  return (
    <Select
      value={valor}
      onChange={(e) => {
        if (e.target.value === OUTRO) {
          setDigitando(true);
          return;
        }
        onValor(e.target.value);
      }}
    >
      <option value="">Selecione…</option>
      {opcoes.map((c) => (
        <option key={c} value={c}>{c}</option>
      ))}
      <option value={OUTRO}>Outro (digitar)…</option>
    </Select>
  );
}

/**
 * O que falta nos Dados Gerais para a OS incentivada sair completa, com o
 * caminho até lá — é o único lugar onde esses dados se corrigem (18/11/2026).
 */
function AvisoIncentivo({ faltando, link }: { faltando: string[]; link: string }) {
  if (!faltando.length) return null;
  return (
    <LinhaOs label="">
      <p className="py-2 text-[12.5px] font-semibold text-danger">
        Falta preencher nos Dados Gerais do projeto: {faltando.join(", ")}.{" "}
        {link && (
          <Link to={link} className="underline text-primary-dark">
            Abrir Dados Gerais
          </Link>
        )}
      </p>
    </LinhaOs>
  );
}

/** Valor automático (vem do Projeto/EC) — somente leitura. */
function Auto({ v }: { v: string | number | null | undefined }) {
  const txt = v === null || v === undefined || v === "" ? "—" : String(v);
  return <div className="text-[13px] text-ink font-semibold py-0.5 whitespace-pre-wrap leading-snug">{txt}</div>;
}


