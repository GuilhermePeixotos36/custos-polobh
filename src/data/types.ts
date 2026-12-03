/**
 * Modelo de domínio do sistema Pólobh (EC e OS).
 * Fonte de verdade: planilhas reais em /reference.
 */
import type { FaseOs } from "@/domain/faseOs";
import type { CustoInterno } from "@/domain/rentabilidade";
import type { CampoCredenciamento } from "@/domain/credenciamentoCampos";
import type { ChaveClausula, ModeloContrato } from "@/domain/contratoModelo";
import type { CampoAcerto } from "@/domain/acertoFinanceiro";

/**
 * Nível de segurança de dados. Governa a RLS no banco (`papel_atual()`) — por
 * isso continua sendo um conjunto fechado. Quem escolhe as telas é a Área.
 */
export type Papel = "Admin" | "Direcao" | "Producao" | "Administrativo";

/**
 * Grupo de permissão cadastrável ("área", no vocabulário da Pólobh).
 * `recursos` são chaves do tipo `Recurso` (src/store/auth.ts) — as telas que a
 * área vê/edita. `papelBase` é o nível de segurança herdado no banco.
 */
export interface Area {
  id: string;
  nome: string;
  papelBase: Papel;
  recursos: string[];
  /** Área inativa não pode ser atribuída a novos usuários; quem já está nela mantém o acesso. */
  ativa: boolean;
}

export interface Usuario {
  id: string;
  nome: string;
  email: string;
  telefone: string;
  papel: Papel;
  /** Área à qual o usuário pertence (define suas telas). */
  areaId?: string;
  /** Nome da área, para exibição em listas. */
  areaNome?: string;
  /**
   * Conta ativa (24/09/2026). Ausente conta como ATIVA — é o que a coluna nova
   * assume no banco, e tratar ausente como inativo apagaria o acesso de todo
   * mundo de uma vez.
   *
   * Inativar não é apagar: o login para de valer, e o histórico continua com
   * dono. O bloqueio é na RLS (ver `papel_atual`), não na tela.
   */
  ativo?: boolean;
}

/** Empresa emissora do grupo Pólobh (dados fiscais usados na OS). */
export interface EmpresaGrupo {
  id: string; // slug estável ("polobh", "mf")
  nome: string;
  razaoSocial: string;
  cnpj: string;
  endereco: string;
  inscricaoEstadual: string;
  inscricaoMunicipal: string;
  /** Telefone da empresa — entra na qualificação do CONTRATANTE no contrato (11/11/2026). */
  telefone?: string;
  padrao: boolean;
  ordem: number;
}

/* --------------------------- Trilha de auditoria ------------------------- */

export type LogNivel = "info" | "aviso" | "erro";

export type LogCategoria =
  | "Autenticação"
  | "Acesso"
  | "Projeto"
  | "EC"
  | "OS"
  | "Fornecedor"
  | "Cliente"
  | "Configuração"
  | "Exportação"
  | "IA"
  | "Sistema";

/** Um evento de auditoria. Estrutura pronta para virar tabela `audit_log`. */
export interface LogEntry {
  id: string;
  ts: string; // ISO 8601
  nivel: LogNivel;
  categoria: LogCategoria;
  acao: string; // identificador técnico, ex.: "auth.login", "ec.atualizar"
  mensagem: string; // descrição legível em pt-BR
  usuario?: string; // nome de quem executou
  papel?: Papel;
  alvoId?: string; // id do registro afetado, quando houver
}

/* ------------------------------- Cliente -------------------------------- */

export interface Representante {
  nome: string;
  cargo: string;
  telefones: string;
  email: string;
}

export interface Cliente {
  id: string;
  /** `false` = inativo (27/11/2026): fica no cadastro e some das sugestões de preenchimento. */
  ativo?: boolean;
  /** O ID do cadastro (27/11/2026): sequencial, dado pelo banco e mostrado com quatro casas. Só leitura. */
  codigo?: number;
  /** Apelido único do cliente, reutilizado como prefixo dos novos projetos. */
  apelido: string;
  nome: string;
  razaoSocial: string;
  endereco: string;
  cnpjCpf: string;
  inscricaoEstadual: string;
  inscricaoMunicipal: string;
  representante: Representante;
}

/* ----------------------------- Fornecedor ------------------------------- */

export interface DadosBancarios {
  tipoConta: "PF" | "PJ" | "";
  banco: string;
  agencia: string;
  conta: string;
  chavePix: string;
}

export interface Fornecedor {
  id: string;
  /** `false` = inativo (27/11/2026): fica no cadastro e some das sugestões de preenchimento. */
  ativo?: boolean;
  /**
   * O ID do cadastro (27/11/2026): numero sequencial que o banco da ao gravar e
   * que a tela mostra com quatro casas ("0042"). So leitura: nunca e enviado.
   */
  codigo?: number;
  razaoSocial: string;
  /**
   * Nome curto pelo qual a casa chama o fornecedor — é ele que entra no título
   * da OS (ver `numeroOs`). Diferente do nome fantasia, que vem do cadastro na
   * Receita: aqui quem escolhe é a Pólobh.
   */
  apelido?: string;
  nomeFantasia?: string;
  cnpj: string;
  perfilTributario: string; // MEI / Simples / etc. (vem da consulta de CNPJ)
  endereco: string;
  inscricaoEstadual: string;
  inscricaoMunicipal: string;
  /** A conta principal (a última usada numa OS) — o que o resto do app já lia. */
  dadosBancarios: DadosBancarios;
  /**
   * TODAS as contas do fornecedor (03/12/2026, Tiago): há quem receba em mais de uma. Na OS, a
   * forma de pagamento "Dados bancários" escolhe uma delas. Ver `domain/contasBancarias`.
   */
  contasBancarias?: DadosBancarios[];
  representante: string;
  telefone: string;
  email: string;
  cnaes?: string[];
  /**
   * A agenda do fornecedor: as PESSOAS com quem se fala ali dentro.
   *
   * Diferente de `representante`/`telefone`/`email`, que são o contato único da
   * empresa e vão para a OS. Aqui moram os vários: quem atende a produção, quem
   * resolve nota fiscal, o sócio. Cada vez que alguém informa um contato numa
   * EC, ele entra nesta lista se ainda não estiver.
   */
  contatos?: ContatoFornecedor[];
}

/**
 * Uma pessoa dentro do fornecedor.
 *
 * Isto já foi UMA LINHA DE TEXTO — "Maria — (31) 9…" — e era ruim exatamente
 * onde mais importava: não dava para ligar com um toque no celular, não dava
 * para mandar e-mail, não dava para ordenar, e "qual delas cuida de nota
 * fiscal?" só se descobria perguntando. Separado, cada pedaço serve para
 * alguma coisa.
 *
 * Todos os campos são opcionais menos a existência de ALGUM: um contato só com
 * o telefone é um contato legítimo — é o que sobra de um recado às pressas.
 */
export interface ContatoFornecedor {
  nome: string;
  /** O que a pessoa é ali dentro: "Produção", "Financeiro", "Sócia". */
  funcao?: string;
  telefone?: string;
  email?: string;
}

/* --------------------------------- EC ----------------------------------- */

/**
 * O que o app GRAVA em `ecs.status`. A EC tem dois estados — no ar ou no
 * arquivo (ver `domain/ec`) —, e a coluna acompanha a bandeira `ativa`: quem
 * decide é ela, e o banco normaliza o status em toda gravação (migração
 * `20260909100000`).
 */
export type StatusEc = "Ativa" | "Arquivada" | StatusEcLegado;

/**
 * Selos do antigo fluxo de aprovação do cliente, que não existe mais. Podem vir
 * de linhas gravadas antes da normalização; nada no app os escreve, e a leitura
 * da situação os ignora de propósito.
 */
type StatusEcLegado = "Rascunho" | "Aguardando" | "Aprovada" | "Reprovada" | "Cancelada";

export type StatusAprovacao = "Pendente" | "OK";
export type StatusOs = "Pendente" | "Emitir" | "Emitir Nova Versão" | "OK" | "Não se Aplica";
export type DocumentoPg = "" | "Fatura" | "Nota Fiscal" | "Fatura e Nota Fiscal" | "Recibo Simples" | "Não se aplica";

/**
 * Arquivo pendurado num comentário — SÓ nas tarefas do check-list.
 *
 * Aqui mora apenas a FICHA do arquivo; os bytes ficam no bucket
 * `anexos-checklist` do Supabase Storage, e `caminho` é a chave que os acha. O
 * bucket é fechado: para abrir, a tela pede um link assinado de curta duração.
 *
 * EC e OS não têm anexo de propósito — ver `domain/anexos`.
 */
export interface AnexoObservacao {
  id: string;
  /** Caminho dentro do bucket (`<itemId>/<id>-<nome-seguro>`). */
  caminho: string;
  /** Nome como a pessoa mandou — é este que ela vê e baixa. */
  nome: string;
  tamanho: number; // bytes
  tipo: string; // MIME
  enviadoPorNome: string;
  enviadoEm: string; // ISO 8601
}

/** Resposta a uma observação (thread) — mantém a discussão até a pendência ser resolvida. */
export interface RespostaObservacao {
  id: string;
  texto: string;
  autorId: string;
  autorNome: string;
  criadoEm: string; // ISO 8601
  /** Arquivos leves da resposta (só check-list). */
  anexos?: AnexoObservacao[];
}

/**
 * Observação (comentário) de um item da EC — feed estilo chat. Cada uma tem o
 * autor (usuário que escreveu) e pode ser endereçada a um responsável (usuário do
 * sistema). Enquanto aberta (não resolvida), é uma PENDÊNCIA daquele responsável.
 * Só o autor pode editar/excluir a própria observação.
 */
export interface Observacao {
  id: string;
  texto: string;
  autorId: string;
  autorNome: string;
  criadoEm: string; // ISO 8601
  /** Usuário a quem a observação está endereçada (gera a pendência dele). */
  responsavelNome?: string;
  /** Resolvida = a pendência foi encerrada (fica no histórico, pode ser excluída). */
  resolvida?: boolean;
  resolvidoPorNome?: string;
  resolvidoEm?: string;
  /** Thread de respostas dos usuários. */
  respostas?: RespostaObservacao[];
  /** Arquivos leves do comentário (só check-list — ver `domain/anexos`). */
  anexos?: AnexoObservacao[];
}

export type ModalidadeProjeto = "Corporativo" | "Cultural" | "";
export type EtapaCronogramaProjeto = "montagem" | "alinhamentos" | "ensaios" | "evento" | "desmontagem";

export interface FaixaCronogramaProjeto {
  id: string;
  data: string;
  inicio: string;
  fim: string;
}

export type CronogramaProjeto = Record<EtapaCronogramaProjeto, FaixaCronogramaProjeto[]>;

/** Bloco adicional do cronograma, criado pelo usuário além das cinco etapas padrão. */
export interface BlocoCronogramaExtra {
  id: string;
  titulo: string;
  faixas: FaixaCronogramaProjeto[];
}

export interface RoteirosProjeto {
  preEvento: string;
  evento: string;
  posEvento: string;
}

/** Bloco adicional de roteiro, criado pelo usuário além das três etapas padrão. */
export interface RoteiroExtraProjeto {
  id: string;
  titulo: string;
  conteudo: string;
}

export interface ProjetoInfo {
  /** Composto automaticamente a partir de clienteAbreviado + nomeProjeto + anoProjeto. */
  titulo: string;
  clienteAbreviado: string;
  nomeProjeto: string;
  anoProjeto: string;
  modalidade: ModalidadeProjeto;
  local: string;
  enderecoLocal: string;
  participantes: number | null;
  produtoraResponsavel: string;
  telefoneProdutora: string;
  emailProdutora: string;
  preEvento: string; // ISO date
  evento: string;
  posEvento: string;
  horario: string;
  roteiro: string;
  /**
   * Texto composto "lei — código", MANTIDO por compatibilidade: é o que a EC, a
   * OS e as exportações já liam. Desde 29/09/2026 ele é DERIVADO dos três campos
   * abaixo (ver `sincronizarCamposLegados`) — quem edita são eles.
   */
  incentivosFiscais: string;
  /** Campos que aparecem na NF (29/09/2026), no lugar do antigo campo único. */
  projetoIncentivado: string;
  leiIncentivo: string;
  codigoProjetoIncentivado: string;
  cronograma: CronogramaProjeto;
  /** Blocos adicionais, livres, do cronograma. */
  cronogramaExtras: BlocoCronogramaExtra[];
  /** Ordem de exibição das etapas padrão e dos blocos adicionais do cronograma. */
  cronogramaOrdem: string[];
  /** Etapas do cronograma ocultadas pelo usuário (ficam recolhidas, mas os dados não são perdidos). */
  etapasOcultas: EtapaCronogramaProjeto[];
  roteiros: RoteirosProjeto;
  /** Seções do roteiro ocultadas pelo usuário (ficam recolhidas, mas os dados não são perdidos). */
  roteirosOcultos: (keyof RoteirosProjeto)[];
  /** Blocos adicionais, livres, do roteiro. */
  roteirosExtras: RoteiroExtraProjeto[];
  /** Ordem de exibição das etapas padrão e dos blocos adicionais do roteiro. */
  roteiroOrdem: string[];
}

/**
 * As três formas de cobrar um item. Os rótulos de tela/planilha vivem em
 * `OPCOES_VALOR_ITEM`, em domain/calc.
 *
 * Não existe mais um "" de "ninguém escolheu ainda": na EC as três são
 * informação lado a lado, e não uma escolha — quem decide a condição de
 * pagamento é a OS (revisão de 09/09/2026).
 */
export type OpcaoValorDefinida = "comBvNf" | "semBvComNf" | "semBvSemNf";

/**
 * BV do item: a bonificação que o fornecedor dá à Pólobh.
 *
 * Vale só quando a forma de cobrança escolhida é "com BV e NF" — nas outras
 * duas, por definição, não há BV, e o que resta é a justificativa de por quê.
 * Mesmo formato de honorários e encargos da EC, para ser o mesmo raciocínio.
 */
export interface BvItem {
  /** Percentual sobre o valor com BV do item, ou valor fixo em R$. */
  modo: "percentual" | "fixo";
  /** O número combinado: % quando percentual, R$ quando fixo. */
  valor: number;
  /** Por que o BV está fora do padrão da casa (sem BV, ou abaixo de 15%). */
  justificativa: string;
  /**
   * As observações das outras duas formas de cobrança (15/09/2026).
   *
   * A "Alternativas de Custos" da Pólobh pede uma coluna "Observações sob o BV"
   * EM CADA LINHA da tabela, e as duas formas sem BV também têm o que dizer
   * ("fornecedor não trabalha com BV", "valor fechado no PIX"). Elas moram aqui
   * dentro, e não em colunas novas de `ec_linhas`, porque `bv` já é um jsonb que
   * atravessa inteiro os QUATRO lugares que listam coluna a coluna — a view
   * mascarada, `salvar_ec_completa`, `nova_versao_ec` e `importar_ec`. Coluna
   * nova exigiria acertar os quatro, e esquecer um deles é como o BV de uma EC
   * importada nasceria zerado (ver README).
   */
  observacaoSemBvComNf?: string;
  observacaoSemBvSemNf?: string;
}

/* ------------------- A contratação: o que a OS decide pagar --------------- */

/**
 * Uma das três formas de cobrança, já decidida na OS.
 *
 * Na EC as três são informação lado a lado; aqui cada uma vale ou não vale, e
 * por quanto. A justificativa é UMA POR FORMA (na EC era uma por item): ali só
 * uma valia, aqui as três convivem na mesma tabela e cada uma responde por si.
 */
export interface OpcaoContratacaoOs {
  /** A forma não vale para este item nesta contratação. */
  naoSeAplica: boolean;
  /** O valor NEGOCIADO — chega da EC e segue editável, que a OS é acordo. */
  valor: number;
  /** Por que sem BV, ou com BV fora do padrão da casa. */
  justificativaBv: string;
}

/** O que foi fechado para UM item da EC dentro desta OS (ver `domain/contratacaoOs`). */
export interface ItemContratacaoOs {
  /** Item da EC a que esta decisão pertence. */
  ecLinhaId: string;
  comBvNf: OpcaoContratacaoOs;
  /** O BV combinado — só existe na cobrança com BV e NF, e por isso mora fora dela. */
  bv: { modo: "percentual" | "fixo"; valor: number };
  semBvComNf: OpcaoContratacaoOs;
  semBvSemNf: OpcaoContratacaoOs;
  /**
   * A forma de pagamento ADOTADA para este item (29/09/2026), escolhida pelo
   * Financeiro. Os valores das três formas vêm da EC e não se editam na OS; aqui
   * se decide qual vale. Ausente = ainda não escolhida — e, quando só uma forma
   * tem valor, é ela (ver `formaDoItem`).
   */
  forma?: "comBvNf" | "semBvComNf" | "semBvSemNf";
}

export interface EcLinha {
  id: string;
  grupo: string;
  item: string;
  /** Descrição Financeiro: descrição resumida do item (era o antigo `descricao`). */
  descricao: string;
  /** Descrição Completa: detalhamento do item em rich-text (HTML com bullets/negrito). */
  descricaoCompleta: string;
  valorPolobh: number;
  valorCliente: number;
  /** Valor total gasto até a presente data no item (para rentabilidade). */
  valorGasto: number;
  /**
   * As três formas de cobrar ESTE item, levantadas pela produção. A OS consolida
   * vários itens e cada um é negociado do seu jeito — um sai com nota, outro
   * sem, outro com BV —, então o preço de cada forma mora no item.
   *
   * Aqui elas são INFORMAÇÃO: as três seguem lado a lado para a OS, que é onde
   * se decide por qual delas o item vai ser pago. Na EC não há escolha.
   */
  valorComBvNf: number;
  valorSemBvComNf: number;
  valorSemBvSemNf: number;
  /**
   * Formas que NÃO SE APLICAM a este item. Cada um dos três campos é uma coisa
   * ou outra: um valor digitado ou "Não se aplica" — e as duas respostas são
   * diferentes de "ainda não preenchi", que é o campo em branco.
   */
  valoresNaoAplicaveis: OpcaoValorDefinida[];
  /**
   * BV combinado com o fornecedor NESTE item.
   *
   * Ele é negociado junto com o valor, e uma OS consolida vários itens do mesmo
   * fornecedor — cada um podendo ter saído com um BV diferente. Por isso mora
   * aqui, e a OS soma o dos itens que consolida.
   */
  bv: BvItem;
  statusAprovacao: StatusAprovacao;
  fornecedorRazao: string;
  fornecedorCnpj: string;
  /** Contato do fornecedor informado nesta linha (acumula no cadastro do fornecedor). */
  fornecedorContato: string;
  faturaNf: DocumentoPg;
  codigoServico: string;
  pedidoCompra: string;
  statusOs: StatusOs;
  /** Contrato: Pendente | Emitir | OK | Não se Aplica. */
  contratoStatus: StatusOs;
  /** @deprecated Observação legada (texto único). Migrada para `observacoes`. */
  observacao: string;
  /** Observações do item (comentários com pessoa responsável). */
  observacoes: Observacao[];
  /** Item ocultado da EC (fica guardado, some da visão e do Excel; pode reexibir). */
  oculto: boolean;
  ordem: number;
  /**
   * Chave do ITEM COM PARTES (20/10/2026): igual em todas as partes de um mesmo
   * serviço atendido por mais de um fornecedor. Ausente = item inteiro. Ver
   * `domain/divisaoEc`.
   */
  divisao?: string;
}

/** Valores padrão de produção — editáveis por EC. */
export interface Producao {
  despesasOperacionais: number;
  equipeBH: number; // diária BH
  equipeViagem: number; // diária viagem
  transporteBH: number; // /dia
  transporteViagem: number; // /dia
  alimentacaoBH: number; // /dia
  alimentacaoViagem: number; // /dia
  /** Quantidades para compor o subtotal de produção. */
  qtdDespesas: number;
  qtdEquipeBH: number;
  qtdEquipeViagem: number;
  qtdTransporteBH: number;
  qtdTransporteViagem: number;
  qtdAlimentacaoBH: number;
  qtdAlimentacaoViagem: number;
}

/* ------------------------------- Projeto -------------------------------- */

export type TemplateEc = "Corporativo" | "Cultural" | "";
/**
 * O projeto está no ar, ou está no arquivo — dois estados, como a EC
 * (15/09/2026). "Concluído" e "Cancelado" saíram; ver `domain/statusProjeto`.
 */
export type StatusProjeto = "Ativo" | "Arquivado";

/**
 * Projeto = container de tudo (segue a hierarquia project-centric).
 * Guarda Cliente + informações do projeto + roteiro + link de documentos,
 * e é dono das ECs (que podem ter versões).
 */
/**
 * Toda aba do projeto que JÁ TEVE conversa gravada.
 *
 * É o formato do que está no banco (`projetos.conversas`), e por isso continua
 * incluindo "ec" e "os" mesmo depois de as duas saírem de cena: apagar a chave
 * do tipo não apagaria os comentários gravados lá, só os tornaria ilegíveis.
 */
export const ABAS_CONVERSA_GRAVADAS = [
  "dados", "checklist", "ec", "os", "fornecedores", "cronograma", "credenciamento",
] as const;
export type AbaComConversa = (typeof ABAS_CONVERSA_GRAVADAS)[number];

/**
 * As abas que MOSTRAM a conversa — o corredor de cada etapa (15/09/2026).
 *
 * Dados Gerais e Check-list entraram, a pedido da Pólobh. As duas tinham ficado
 * de fora por bom motivo (uma é o cadastro do evento, a outra já é feita de
 * tarefas com dono e prazo), mas na prática o recado da etapa ia parar no campo
 * de texto mais próximo, que era pior.
 *
 * EC e OS saíram: ali a conversa fica DENTRO do documento, que é onde o assunto
 * mora. No corredor da listagem ela era uma terceira caixa de texto para o mesmo
 * assunto — e, de quebra, era ela o número "a mais" que fazia a pílula da
 * subguia divergir do badge da linha da EC.
 */
export const ABAS_COM_CONVERSA = [
  "dados", "checklist", "fornecedores", "cronograma", "credenciamento",
] as const;

export interface Projeto {
  id: string;
  /** ID de exibição (27/11/2026): número sequencial dado pelo banco. Só leitura. */
  codigo?: number;
  nome: string;
  cliente: Cliente;
  info: ProjetoInfo; // título, modalidade, datas, local, participantes, produtora, roteiro
  docsUrl: string;
  status: StatusProjeto;
  /**
   * A conversa geral de cada aba: "@Marisa o palco não respondeu o
   * credenciamento". Interna — nunca sai em documento, e-mail ou planilha.
   *
   * Gravada por caminho próprio, uma aba de cada vez (`salvarConversa`):
   * comentar não é editar o projeto, e duas pessoas conversando em abas
   * diferentes não podem apagar a mensagem uma da outra.
   */
  conversas?: Partial<Record<AbaComConversa, Observacao[]>>;
  criadoEm: string;
  atualizadoEm: string;
}

/* --------------------------------- EC ----------------------------------- */

/** Configuração de uma taxa da EC: percentual (fração, ex.: 0,15) ou valor fixo em R$. */
export interface TaxaConfig {
  modo: "percentual" | "fixo";
  valor: number;
  /**
   * Taxa mínima em R$ (piso). Só vale no modo percentual: quando o percentual
   * rende menos que este valor, cobra-se o mínimo; quando rende mais, vale o
   * percentual. Ausente ou 0 = sem piso.
   */
  minimo?: number;
}

export interface Ec {
  id: string;
  /** ID de exibição (27/11/2026): número sequencial dado pelo banco. Só leitura. */
  codigo?: number;
  numero: string; // "EC – Cliente – Projeto – V01"
  slugPublico: string; // token não-adivinhável p/ o link público do cronograma
  versao: number;
  status: StatusEc;
  projetoId: string; // Projeto (container) a que esta EC pertence
  template: TemplateEc; // tipo de modelo usado ("Corporativo" | "Cultural" | "")
  clienteId: string;
  cliente: Cliente; // snapshot embutido (simplicidade)
  projeto: ProjetoInfo;
  linhas: EcLinha[];
  /**
   * Observações GERAIS da EC — a conversa da equipe sobre o evento inteiro,
   * antes de ela se dividir item a item.
   *
   * É o corredor onde alguém escreve "@Marisa o cliente cortou o coffee break"
   * e a equipe combina o que fazer. Cada pessoa depois trata o que é dela
   * DENTRO do item, na thread do item — as duas conversas convivem: esta é a
   * pauta do evento, aquela é o acerto de um custo.
   *
   * Não sai em documento, e-mail nem planilha: é interna, como as observações
   * dos itens. Gravada por caminho próprio (`salvarObservacoes`), fora do
   * salvamento da EC — comentar não é editar a estimativa, e uma conversa não
   * pode esbarrar na trava de edição de quem está mexendo nos custos.
   */
  observacoes: Observacao[];
  producao: Producao;
  /** Honorários Pólobh — % sobre a soma dos fornecedores ou valor fixo (padrão 15%). */
  honorarios: TaxaConfig;
  /** Encargos — % sobre a soma dos fornecedores ou valor fixo (padrão 16,33%). */
  encargos: TaxaConfig;
  /** Rótulo editável de Honorários no resumo/planilha (vazio = usa o padrão). */
  honorariosRotulo?: string;
  /**
   * Custos da Pólobh que NÃO estão na EC e entram no cálculo da rentabilidade
   * (15/09/2026) — a diária da equipe, o combustível, o que a casa gasta e não
   * cobra do cliente item a item.
   *
   * Viajam dentro do jsonb `producao`, como as taxas: não é dado do documento
   * que vai ao cliente, é dado de gestão, e coluna nova em `ecs` custaria
   * migração para guardar o que já cabe onde as outras configurações estão.
   */
  custosInternos?: CustoInterno[];
  /**
   * VERSÃO DE FECHAMENTO (27/11/2026). A EC revisada e dada como final: no
   * título, a palavra "Fechamento" ocupa o lugar do número da versão — "EC – …
   * (Fechamento) em 27 11 26". Só existe quando alguém pede ("Gerar
   * Fechamento"); o número continua guardado em `versao`, e uma versão nova
   * gerada depois volta a ser numerada. Viaja no jsonb `producao`, como os
   * custos internos: é marca de gestão, não coluna.
   */
  fechamento?: boolean;
  /** Rótulo editável de Encargos no resumo/planilha (vazio = usa o padrão). */
  encargosRotulo?: string;
  responsavel: string; // produtora responsável / visto Pólobh
  validadeDias: number;
  criadoEm: string;
  atualizadoEm: string;
  canceladaSubstituida?: boolean;
  /** Apenas uma EC fica ativa por projeto; as demais versões ficam arquivadas. */
  ativa: boolean;
  /**
   * Quando esta versão foi baixada (Excel) ou arquivada na pasta do projeto.
   * Depois disso ela não muda mais: editar e salvar gera uma versão nova
   * (30/10/2026), para o arquivo da pasta nunca divergir do sistema.
   */
  baixadaEm?: string | null;
}

/* --------------------------------- OS ----------------------------------- */

/**
 * Os quatro estados da OS (15/09/2026). "Disparada" saiu: ela não dizia em que
 * estado o documento está, dizia que um e-mail saiu — virou o carimbo
 * `disparadaEm`, ao lado do status. Ver a migração `20260916130000`.
 */
export type StatusOsDoc = "Ativa" | "Emitida" | "Arquivada";

export type Modalidade =
  | "Produto"
  | "Serviço"
  | "Locação"
  | "Produto + Serviço"
  | "Locação + Serviço"
  | "";

export type DocumentoFiscal =
  | "Recibo Simples"
  | "Fatura"
  | "Nota Fiscal"
  | "Fatura e Nota Fiscal"
  | "";

export interface CronogramaItem {
  /** Chave estável de UI (React). Opcional: registros antigos não têm. */
  id?: string;
  etapa: string; // Montagem, Alinhamentos/Testes, Ensaios, Evento...
  data: string;
  horario: string;
  atividades: string;
}

/** Um dos itens de Logística do Fornecedor (ver `CAMPOS_LOGISTICA` em domain/os). */
export type CampoLogistica =
  | "transporteMaterial"
  | "transporteEquipe"
  | "hospedagem"
  | "alimentacao"
  | "estacionamentoCarga"
  | "estacionamentoEquipe"
  | "uniformizacao";

/**
 * Um item CRIADO NA OS, além dos previstos na lista fixa (15/09/2026).
 *
 * "Permitir a criação de Novos Grupos e Novos Itens de Logística e
 * Infraestrutura, além dos itens já previstos" — check-list da Pólobh. A lista
 * fixa cobre o que se repete em toda OS; o que é daquele evento ("gerador de
 * 180 kVA", "balsa para a ilha") não tinha onde ser escrito senão nas
 * Observações Gerais, onde o fornecedor não procura.
 *
 * Mora dentro do próprio bloco (`Logistica.extras`), que é jsonb: nenhuma
 * coluna nova, e o item novo já viaja para o documento e para a planilha pelo
 * mesmo caminho dos fixos (ver `itensParaDocumento`).
 */
export interface ItemExtraOs {
  id: string;
  rotulo: string;
  valor: string;
  /** Mesma resposta dos itens fixos: some do documento, sem apagar o valor. */
  naoSeAplica?: boolean;
}

/**
 * Um grupo inteiro criado na OS, com os seus itens — "Segurança", "Limpeza".
 * Vive em `Os.gruposExtras`, ao lado de Logística e Infraestrutura.
 */
export interface GrupoExtraOs {
  id: string;
  nome: string;
  itens: ItemExtraOs[];
  /** A ordem dos itens — ver `Logistica.ordem`. */
  ordem?: string[];
  naoSeAplica?: boolean;
}

export interface Logistica {
  /**
   * O BLOCO INTEIRO não se aplica a esta OS (27/11/2026): some do documento de
   * uma vez, sem precisar marcar item por item. Os valores digitados ficam.
   */
  naoSeAplica?: boolean;
  transporteMaterial: string;
  transporteEquipe: string;
  hospedagem: string;
  alimentacao: string;
  estacionamentoCarga: string;
  estacionamentoEquipe: string;
  uniformizacao: string;
  /**
   * Itens que NÃO SE APLICAM a esta OS. Eles somem do documento impresso, do
   * que vai por e-mail e da planilha — "Hospedagem: ____" numa OS de locação
   * só faz o fornecedor procurar o que responder.
   *
   * É diferente de campo vazio: vazio é pergunta sem resposta, "não se aplica"
   * é resposta. O valor digitado não é apagado ao marcar (quem marcou por
   * engano volta atrás sem perder o que escreveu).
   */
  naoAplicaveis?: CampoLogistica[];
  /** Itens criados nesta OS, além dos previstos acima. */
  extras?: ItemExtraOs[];
  /**
   * A ordem em que os itens aparecem — chaves dos fixos e ids dos extras,
   * misturados. Vazio (ou item ausente dela) significa "na ordem da lista fixa,
   * e os extras no fim", que é como tudo nasce.
   */
  ordem?: string[];
}

/** Um dos itens de Infraestrutura (ver `CAMPOS_INFRAESTRUTURA` em domain/os). */
export type CampoInfraestrutura =
  | "energia"
  | "internet"
  | "pontosEletricos"
  | "estruturas"
  | "servicosApoio"
  | "artLaudos";

export interface Infraestrutura {
  /**
   * O BLOCO INTEIRO não se aplica a esta OS (27/11/2026): some do documento de
   * uma vez, sem precisar marcar item por item. Os valores digitados ficam.
   */
  naoSeAplica?: boolean;
  energia: string;
  internet: string;
  pontosEletricos: string;
  estruturas: string;
  servicosApoio: string;
  artLaudos: string;
  /** Itens que não se aplicam a esta OS — mesma regra da Logística. */
  naoAplicaveis?: CampoInfraestrutura[];
  /** Itens criados nesta OS, além dos previstos acima. */
  extras?: ItemExtraOs[];
  /** A ordem em que os itens aparecem — ver `Logistica.ordem`. */
  ordem?: string[];
}

export interface Parcela {
  /** Chave estável de UI (React). Opcional: registros antigos não têm. */
  id?: string;
  descricao: string;
  valor: number;
  /**
   * Data de pagamento da parcela (ISO), combinada pela PRODUÇÃO com o
   * fornecedor (27/10/2026). A forma de pagamento é do Financeiro.
   */
  data?: string;
}

export interface Orcamento {
  valorEc: number; // auto da EC (somado das linhas consolidadas)
  /**
   * O último valor da contratação (soma da forma escolhida em cada item) que a
   * OS acompanhou. É a "memória" que deixa a parcela única, o Faturamento e o
   * Contrato seguirem a EC quando o valor do item muda (03/11/2026).
   */
  valorContratado?: number;
  valorComBvNf: number;
  valorSemBvComNf: number;
  valorSemBvSemNf: number;
  parcelas: Parcela[];
  documentoFiscal: DocumentoFiscal;
}

/** Bloco financeiro Pólobh (restrito a Direção/Administrativo). */
/**
 * Os dados fiscais de um tomador que NÃO está cadastrado (15/09/2026).
 *
 * "Acrescentar MF e a permissão para que sejam lançados manualmente os dados de
 * outro Tomador" — check-list da Pólobh. Acontece quando quem paga é uma
 * empresa do cliente, uma coligada, um patrocinador: ninguém do grupo, ninguém
 * do cadastro.
 */
export interface TomadorAvulso {
  razaoSocial: string;
  endereco: string;
  cnpjCpf: string;
  inscricaoEstadual: string;
  inscricaoMunicipal: string;
}

export interface FinanceiroOs {
  /**
   * Quem figura como tomador do serviço na nota.
   *
   * Pode ser o ID de uma empresa do grupo ("polobh", "mf" — ver
   * `EmpresaGrupo`), o `Cliente` do projeto, ou `Outro`, com os dados lançados
   * à mão em `tomadorAvulso`. "Polobh" (maiúsculo) é o valor das OS gravadas
   * antes disto e continua valendo: significa a empresa padrão do grupo.
   */
  tomador: string;
  /** Os dados do tomador quando ele é "Outro". */
  tomadorAvulso?: TomadorAvulso;
  descritivoNf: string;
  /** Nome do projeto incentivado (aparece no descritivo da NF e no contrato). */
  projetoIncentivado?: string;
  /**
   * Lei de incentivo à cultura COM o número do projeto — um campo só.
   *
   * Eram dois (`leiIncentivo` + `numeroProjetoIncentivado`), e a separação não
   * pagava o que custava: a lei e o número nunca aparecem um sem o outro, e o
   * Projeto já guarda os dois juntos numa string (`incentivosFiscais`:
   * "Lei Federal de Incentivo à Cultura (Rouanet) — PRONAC 26 1234"). Partir
   * isso em dois obrigava a redigitar na OS o que a EC já sabia. Agora este
   * campo nasce preenchido com a string inteira do Projeto.
   */
  leiIncentivo?: string;
  /**
   * O CÓDIGO do projeto incentivado, sozinho (16/09/2026).
   *
   * `leiIncentivo` guarda a lei e o número juntos, como o Projeto os guarda, e
   * é assim que eles aparecem na nota. O contrato Cultural, porém, cita os dois
   * em lugares diferentes da Cláusula Primeira — "no âmbito da LEI, sob o
   * CÓDIGO" —, e partir a string na hora de gerar o Word seria adivinhar onde
   * a lei acaba. Então o código também existe à parte, e nasce preenchido a
   * partir do que estiver depois do travessão em `leiIncentivo`.
   */
  codigoProjetoIncentivado?: string;
  cnae: string;
  /**
   * As retenções fiscais que o fornecedor precisa destacar na nota
   * (15/09/2026). Texto padrão da casa, editável, ou "não se aplica" — as duas
   * são resposta. Sai em destaque na OS, em box de cor própria.
   */
  retencoes?: string;
  retencoesNaoSeAplica?: boolean;
  codigoServico: string;
  /**
   * Ordem de compra do tomador (15/09/2026).
   *
   * Nasce aqui, na emissão do faturamento, e volta para o item da EC válida
   * junto com o código de serviço — os dois são decisão de quem emite a nota,
   * e na EC são leitura. Antes o "Pedido de Compra" era digitado na EC e a OS
   * nem o conhecia: dois campos, dois donos, um dado só.
   */
  ordemCompra?: string;
  valorUnitario: number;
  valorTotal: number;
  descontoNegociado: number;
  valorAPagar: number;
  /**
   * Como o fornecedor recebe o que a nota cobra — o campo que FECHA o bloco de
   * emissão, logo depois do valor a pagar (revisão de 09/09/2026). É outra
   * coisa que a forma de pagamento do CONTRATO: aquela é cláusula contratual, e
   * existe só quando há contrato; esta acompanha a nota, e existe sempre.
   */
  formaPagamento?: string;
  /**
   * FORMA DE PAGAMENTO do bloco de faturamento (27/11/2026): por onde o
   * fornecedor recebe — dados bancários, cartão de crédito ou boleto. Com
   * "Dados bancários", os dados da conta (`fornecedor.dadosBancarios`) são
   * preenchidos no mesmo bloco. Obrigatória para emitir a OS.
   */
  meioPagamento?: "Dados bancários" | "Cartão de crédito" | "Boleto bancário" | "";
  /** PRAZO DE PAGAMENTO, em texto livre (27/11/2026). Sem ele, vale o texto antigo de `formaPagamento`. */
  prazoPagamento?: string;
  bvPercentual: number; // %
  bvValor: number; // auto
  /**
   * @deprecated A justificativa do BV é UMA POR FORMA, dentro de cada item da
   * contratação (`ItemContratacaoOs.comBvNf.justificativaBv` e companhia) — é lá
   * que o BV é combinado. O campo continua no tipo e na tabela só para não
   * perder o que já foi escrito nas OS antigas; a tela não o mostra mais e nada
   * o exige (revisão de 09/09/2026).
   */
  bvJustificativa: string;
  acertoFinanceiro: string;
  /**
   * @deprecated Ignorado desde 24/11/2026: o acerto financeiro não tem mais "Não se aplica" e o
   * cálculo aparece sempre. Fica no tipo só porque OSs antigas o têm gravado.
   */
  /** @deprecated Sem efeito desde 24/11/2026: o acerto financeiro aparece sempre. Fica só nas OS antigas. */
  acertoNaoSeAplica?: boolean;
  /** % de encargos sobre o acréscimo — o único número digitado do acerto. */
  encargosAcrescimoPercentual?: number;
  /**
   * O valor ORIGINAL dos serviços, quando não é o que a contratação diz
   * (17/11/2026): a EC já foi atualizada com o acréscimo, e o valor de antes não
   * existe mais em lugar nenhum da OS — a Produção ou o Financeiro o digita.
   * Ausente (ou zero) = o automático. Ver `domain/acertoFinanceiro`.
   */
  valorOriginalServicos?: number;
  /**
   * Os valores do acerto DIGITADOS por quem preenche (18/11/2026, pedido da
   * Carol): a Produção preenche e o Financeiro valida, e os dois precisam poder
   * corrigir qualquer linha. Campo ausente = o que o sistema calcula. Ver
   * `domain/acertoFinanceiro`.
   */
  acertoDigitado?: Partial<Record<CampoAcerto, number>>;
}

export interface Credenciamento {
  prazoLimite: string;
  linkFormulario: string;
  /**
   * O que o fornecedor preenche NESTE credenciamento. Vazio = o padrão de
   * sempre (ver `camposDoCredenciamento`): mudar o padrão mudaria, em silêncio,
   * o que os credenciamentos já disparados pedem de quem ainda não respondeu.
   */
  campos?: CampoCredenciamento[];
}

/** Bloco "Dados para Contrato" da OS (modelo Pólobh). */
export interface ContratoOs {
  /**
   * Quem figura como CONTRATANTE. Mesmo vocabulário do tomador da nota (ver
   * `domain/tomadorOs`): id de empresa do grupo, `Cliente` ou `Outro`. Os
   * valores antigos "Polobh" e "Cliente" continuam valendo e significam o
   * mesmo. Em branco quer dizer "segue o tomador do faturamento", que é o que
   * o modelo de contrato manda fazer.
   */
  contratante: string;
  descritivoServicos: string; // parte do descritivo NF, editável
  informacoesComplementares: string;
  valorUnitario: number;
  /** Quantidade contratada (11/11/2026). Sem valor, 1 — e o valor total é unitário × quantidade. */
  quantidade?: number;
  valorTotal: number;
  /** "Desconto Especial Negociado" no formulário e no contrato. */
  descontoNegociado: number;
  valorAPagar: number;
  /** Forma de pagamento (ex.: "À vista, no ato da emissão da nota fiscal"). */
  formaPagamento?: string;
  /** Observações gerais do contrato. */
  observacoesGerais?: string;
  dataContrato: string; // ISO date
  rubrica: string;
  /**
   * PROJETO INCENTIVADO NO CONTRATO (11/11/2026). Na OS cultural os três campos
   * dos Dados Gerais do projeto entram no bloco Dados para Contrato — quem o
   * preenche é a Produção, que não grava o faturamento (restrito). Nascem dos
   * Dados Gerais e são a fonte da Cláusula Primeira do contrato Cultural.
   */
  projetoIncentivado?: string;
  codigoProjetoIncentivado?: string;
  leiIncentivo?: string;
  /**
   * Alguém CORRIGIU à mão um dos três dados acima, neste bloco (13/11/2026). Sem
   * esta marca eles acompanham os Dados Gerais do projeto — quem preencheu os
   * Dados Gerais depois de a OS nascer não deve ser ignorado por uma cópia velha.
   * Com a marca, o que a Produção corrigiu é o que vale.
   */
  incentivoManual?: boolean;
  /**
   * Quem validou o contrato da OS cultural e quando (11/11/2026) — preenchido
   * pelo "Validar contrato e enviar ao Financeiro". A emissão de uma OS cultural
   * com contrato sem isto pede confirmação.
   */
  validadoEm?: string;
  validadoPor?: string;
  /**
   * CONTRATO DISPENSADO PELA OS (27/11/2026) — o "Não se aplica" do bloco Dados
   * para Contrato. A verdade continua sendo a coluna Contrato dos itens na EC:
   * ao salvar a OS com isto ligado, os itens dela passam a "Não se Aplica" lá.
   * A marca fica na OS para o bloco não voltar só porque alguém já tinha
   * digitado nele (ver `temContrato`); se a EC voltar a pedir contrato, a marca
   * é desfeita na abertura da OS.
   */
  naoSeAplica?: boolean;
  /**
   * O PDF DO CONTRATO emitido (11/11/2026). Cada contrato tem versões, como a EC
   * e a OS: a primeira emissão é a (01); mudou o conteúdo e emitiu de novo, nasce
   * a (02) — e a anterior continua na pasta do projeto, como estava.
   * `impressaoEmitida` é a impressão digital do que foi emitido: é ela que diz se
   * o contrato mudou desde então.
   */
  versaoEmitida?: number;
  impressaoEmitida?: string;
  emitidoEm?: string;
  emitidoPor?: string;
  /**
   * O HISTÓRICO DAS EMISSÕES (27/11/2026): uma entrada por versão emitida, com o
   * nome do arquivo que foi para a pasta do projeto. É o que diz, na tela, qual
   * contrato vale e quais foram substituídos — os arquivos antigos continuam na
   * pasta com o nome que tinham.
   */
  emissoes?: { versao: number; emitidoEm: string; emitidoPor: string; arquivo: string }[];
  /**
   * Qual dos dois modelos da casa este contrato usa (16/09/2026).
   *
   * Em branco significa "o que a modalidade do projeto disser" — Cultural para
   * projeto cultural, Corporativo para o resto. Fica gravado só quando alguém
   * escolhe o outro: um projeto corporativo com item incentivado existe, e é
   * mais raro do que a regra, não o contrário.
   */
  modelo?: ModeloContrato;
  /**
   * As cláusulas que a pessoa reescreveu, por chave (ver `domain/contratoModelo`).
   *
   * Só o que saiu do padrão mora aqui. Guardar as sete sempre congelaria o
   * texto do modelo dentro de cada OS: corrigir uma vírgula na vigência deixaria
   * de valer para os contratos já feitos — e eles ainda não foram assinados.
   */
  clausulas?: Partial<Record<ChaveClausula, string>>;
  /** Cidade da assinatura. Vazio = Belo Horizonte. */
  cidade?: string;
  testemunha1?: TestemunhaContrato;
  testemunha2?: TestemunhaContrato;
}

/** Quem assina como testemunha. Os dois campos do modelo: nome e CPF. */
export interface TestemunhaContrato {
  nome: string;
  cpf: string;
}

/* Respostas do formulário público de credenciamento (preenchido pelo fornecedor) */
export interface CredenciamentoMembro {
  nome: string;
  cpf: string;
  funcao: string;
  /**
   * Os campos que a Pólobh passou a poder pedir por evento (15/09/2026) — ver
   * `domain/credenciamentoCampos`. Opcionais porque o credenciamento escolhe
   * quais entram no formulário, e o que não foi pedido não existe na resposta.
   */
  rg?: string;
  endereco?: string;
  telefone?: string;
  aniversario?: string;
}
export interface CredenciamentoVeiculo {
  modelo: string;
  placa: string;
}
export interface CredenciamentoResposta {
  id: string;
  equipe: CredenciamentoMembro[];
  veiculos: CredenciamentoVeiculo[];
  enviadoEm: string;
}

export interface Os {
  id: string;
  /** ID de exibição (27/11/2026): número sequencial dado pelo banco. Só leitura. */
  codigo?: number;
  numero: string; // "...– OS-01"
  slugCredenciamento: string; // token do link público de credenciamento
  seq: number;
  ecId: string;
  ecNumero: string;
  ecLinhaIds: string[]; // linhas da EC consolidadas
  /**
   * A CONTRATAÇÃO: o que se decidiu pagar, item a item (ver
   * `domain/contratacaoOs`). Nasce dos valores levantados na EC e segue
   * editável — é aqui que se fecha a condição com o fornecedor, e é daqui que
   * sai o Resumo dos Custos do documento.
   */
  itens: ItemContratacaoOs[];
  status: StatusOsDoc;
  /**
   * Em que etapa do fluxo a OS está (15/09/2026): produção monta, financeiro
   * conclui, back-office emite. Ver `domain/faseOs` — é a fase, e não só a
   * permissão da pessoa, que decide o que está aberto para edição.
   */
  fase?: FaseOs;
  /** Quando a OS entrou na fase atual. */
  faseEm?: string;
  /** Quando a OS foi enviada ao fornecedor por e-mail — carimbo, não status. */
  disparadaEm?: string;
  fornecedor: Fornecedor; // snapshot
  /**
   * Dados gerais do evento COMO ESTAVAM na emissão desta OS — o bloco "Dados do
   * Projeto" que o fornecedor recebeu impresso.
   *
   * É um snapshot de propósito. A OS lia esses dados direto da EC, e então
   * qualquer edição posterior no projeto ou na EC reescrevia, em silêncio, um
   * documento que já estava na mão do fornecedor. Com a foto guardada aqui, a
   * OS emitida é imutável: mudou o evento? Gera-se uma NOVA VERSÃO da OS (ver
   * `domain/mudancasEvento`), e a anterior continua contando a história que
   * contava.
   */
  projeto: ProjetoInfo;
  /** Bloco "Dados do Cliente" da OS, congelado na emissão pelo mesmo motivo. */
  cliente: Cliente;
  modalidade: Modalidade;
  descritivo: string;
  entrega: string;
  cronograma: CronogramaItem[];
  logistica: Logistica;
  infraestrutura: Infraestrutura;
  /**
   * Grupos criados NESTA OS, além de Logística e Infraestrutura (15/09/2026).
   * Saem no documento logo depois dos dois, na ordem em que foram criados.
   */
  gruposExtras?: GrupoExtraOs[];
  /**
   * O cronograma inteiro não se aplica a esta OS.
   *
   * É resposta, e não ausência: uma OS de locação sem montagem no local não tem
   * cronograma, e a tabela vazia fazia o fornecedor procurar o que preencher.
   */
  cronogramaNaoSeAplica?: boolean;
  /** As observações gerais não se aplicam — mesma ideia do cronograma. */
  observacoesGeraisNaoSeAplica?: boolean;
  /**
   * Observações gerais da OS em TEXTO LIVRE, escritas para o fornecedor ler.
   * Saem no documento impresso, no e-mail e na planilha.
   */
  observacoesGerais: string;
  /**
   * Thread INTERNA de comentários e pendências da OS (mesmo padrão dos itens da
   * EC, com @menção e responsável). Não sai em documento, e-mail nem planilha —
   * para isso existe `observacoesGerais`.
   */
  observacoes: Observacao[];
  credenciamento: Credenciamento;
  orcamento: Orcamento;
  financeiro: FinanceiroOs;
  contrato: ContratoOs;
  criadoEm: string;
  atualizadoEm: string;
}

/* -------------------------- HELP DESK / CHAMADOS -------------------------- */

/**
 * De quem é a vez num chamado — o mesmo "batata quente" das conversas do resto
 * do app. O status não é digitado: ele decorre de quem falou por último.
 */
export type StatusChamado = "Aberto" | "Respondido" | "Resolvido";

/** Uma fala dentro do chamado, depois da abertura. */
export interface MensagemChamado {
  id: string;
  texto: string;
  autorNome: string;
  autorEmail: string;
  /** Veio do suporte? É o que decide o lado em que a mensagem aparece. */
  suporte: boolean;
  /**
   * Prints e arquivos desta fala. Mesma ficha dos anexos do check-list — os
   * bytes ficam no bucket `anexos-chamados`, aqui fica só o que a tela precisa
   * para listar e abrir.
   */
  anexos?: AnexoObservacao[];
  criadoEm: string;
}

/**
 * Um chamado do Help Desk.
 *
 * O e-mail continua saindo — é ele que AVISA —, mas a informação mora aqui: a
 * conversa acontece dentro do app, e quem abriu acompanha sem depender da caixa
 * de entrada.
 */
export interface Chamado {
  id: string;
  /** Quem abriu. Nulo quando o usuário foi desligado — o chamado sobrevive. */
  abertoPor: string | null;
  autorNome: string;
  autorEmail: string;
  tipo: string;
  assunto: string;
  descricao: string;
  /** Onde a pessoa estava e em que navegador — preenchidos pelo sistema. */
  tela: string;
  ambiente: string;
  status: StatusChamado;
  /** Prints e arquivos do RELATO (a abertura). Os das respostas vão na fala. */
  anexos: AnexoObservacao[];
  mensagens: MensagemChamado[];
  criadoEm: string;
  atualizadoEm: string;
}

/* ------------------------------ CHECK-LIST ------------------------------- */

/** Status de um item do check-list (work flow do projeto). */
export type StatusChecklist = "Pendente" | "Em andamento" | "Concluído" | "Não se aplica";

/**
 * Onde a tarefa cai no calendário do projeto. Seis réguas — as duas primeiras
 * são as do primeiro desenho do módulo; as quatro últimas nasceram com as listas
 * padrão da Pólobh (01/10/2026), que descrevem o prazo do jeito que a equipe
 * fala: "segunda-feira da 5ª semana antes do evento", "1º dia útil após a
 * desmontagem".
 *
 *  - `percentual` — distribui a tarefa proporcionalmente ao período completo do
 *    projeto (0 = início, 1 = fim).
 *  - `ancora` — fixa a tarefa a uma distância em dias do DIA DO EVENTO
 *    (negativo = antes, positivo = depois).
 *  - `semanas-antes` — "segunda-feira da Nª semana anterior ao evento". É a
 *    régua ADAPTÁVEL: o projeto pode ser criado 6 semanas ou 6 dias antes do
 *    evento, e as tarefas se esticam ou se comprimem na janela que existe,
 *    mantendo a proporção entre elas (ver `calcularDataLimite`).
 *  - `cronograma` — puxa a data de TRABALHO do cronograma do projeto
 *    (montagem, alinhamentos, evento, desmontagem).
 *  - `dias-uteis-apos` — "Nº dia útil após a desmontagem".
 *  - `semanas-apos` — "segunda-feira da Nª semana após o evento".
 */
export type ModoPrazoChecklist =
  | "percentual"
  | "ancora"
  | "semanas-antes"
  | "cronograma"
  | "dias-uteis-apos"
  | "semanas-apos";

export interface RegraPrazoChecklist {
  modo: ModoPrazoChecklist;
  /** Modo percentual: fração de 0 a 1 do período do projeto. */
  percentual?: number;
  /** Modo âncora: dias em relação ao evento (ex.: -7 = uma semana antes). */
  diasDoEvento?: number;
  /** `semanas-antes` e `semanas-apos`: quantas semanas (1 = a semana anterior/seguinte). */
  semanas?: number;
  /**
   * `semanas-antes`: a tarefa NÃO se adapta — fica sempre na Nª semana antes do
   * evento, qualquer que seja o tamanho da janela do projeto.
   */
  fixo?: boolean;
  /** `cronograma`: de qual etapa do cronograma a data é puxada. */
  etapa?: EtapaCronogramaProjeto;
  /** `cronograma`: etapa de reserva, quando a principal não foi preenchida. */
  ou?: EtapaCronogramaProjeto;
  /** `cronograma`: o primeiro ou o último dia da etapa (padrão: o último). */
  ponta?: "primeira" | "ultima";
  /** `dias-uteis-apos` e `semanas-apos`: a partir de quê (padrão: a desmontagem). */
  base?: "evento" | "desmontagem";
  /** `dias-uteis-apos`: quantos dias úteis depois da base. */
  diasUteis?: number;
}

/** Item de uma lista padrão (o "molde" de onde nascem os itens do projeto). */
export interface ItemModeloChecklist {
  id: string;
  titulo: string;
  descricao: string;
  /** Agrupador na tela (ex.: "PRÉ-PRODUÇÃO", "MONTAGEM", "PÓS-EVENTO"). */
  etapa: string;
  prazo: RegraPrazoChecklist;
  /** Sugestão de responsável — pode ficar vazio e ser definido no projeto. */
  responsavelPadrao: string;
  /**
   * FUNÇÕES responsáveis pela tarefa, como a lista da Pólobh as escreve
   * ("Direção de Produção", "Back-Office"…). Uma tarefa pode ter mais de uma.
   * É informação para a equipe saber de quem é a tarefa; quem recebe a
   * pendência continua sendo o `responsavel` (pessoa).
   */
  funcoes?: string[];
  ordem: number;
}

/**
 * Lista padrão de tarefas de uma modalidade. É o cadastro que a Coordenação
 * mantém em Configurações e de onde o sistema instancia o check-list de cada
 * projeto novo.
 */
export interface ModeloChecklist {
  id: string;
  modalidade: ModalidadeProjeto;
  nome: string;
  itens: ItemModeloChecklist[];
  atualizadoEm: string;
}

/** Item do check-list de um projeto — o que a equipe de fato acompanha. */
export interface ItemChecklist {
  id: string;
  checklistId: string;
  /** Item de modelo que originou este (vazio quando criado à mão no projeto). */
  origemModeloItemId: string;
  titulo: string;
  descricao: string;
  etapa: string;
  status: StatusChecklist;
  /** Data-limite (ISO). Calculada pelo motor de prazos ou definida à mão. */
  dataLimite: string;
  /**
   * Data-limite editada à mão. Quando verdadeiro, recalcular os prazos do
   * projeto NÃO sobrescreve esta data — o ajuste da pessoa vale mais que a régua.
   */
  dataManual: boolean;
  /** Quando o item foi concluído (ISO) — vazio enquanto não conclui. */
  concluidoEm: string;
  concluidoPor: string;
  responsavel: string;
  /** Funções responsáveis, herdadas da lista padrão (ver `ItemModeloChecklist.funcoes`). */
  funcoes?: string[];
  /** Thread de observações — mesmo formato e comportamento dos itens da EC. */
  observacoes: Observacao[];
  /** Item recolhido da visão principal (some da lista, não é apagado). */
  oculto: boolean;
  ordem: number;
}

/** Check-list de um projeto: uma lista, instanciada a partir de um modelo. */
export interface Checklist {
  id: string;
  projetoId: string;
  modalidade: ModalidadeProjeto;
  /** Modelo que originou a lista — rastreia de onde os itens vieram. */
  modeloId: string;
  itens: ItemChecklist[];
  criadoEm: string;
  atualizadoEm: string;
}

/**
 * Uma linha do histórico de back-up.
 *
 * Existe para que "temos back-up" deixe de ser uma crença e passe a ser uma
 * data e um tamanho na tela. Quem escreve é a Edge Function, com a chave de
 * serviço; o aplicativo só lê.
 */
export interface RegistroBackup {
  id: string;
  criadoEm: string;
  origem: "manual" | "automatico";
  /** Para onde foi de fato: "email", "dropbox", "download". */
  destinos: string[];
  arquivo?: string;
  tamanhoBytes?: number;
  /** Quantas linhas de cada tabela entraram no pacote. */
  tabelas: Record<string, number>;
  anexos: number;
  status: "concluido" | "parcial" | "erro";
  erro?: string;
}

/* ------------------- Cadastros: uso, exclusão e unificação ------------------ */

/**
 * Onde um registro do cadastro é usado (27/11/2026). `...Ativos` é o que a
 * unificação atualiza; os totais incluem o histórico (emitido e arquivado).
 */
export interface UsoDoCadastro {
  itensEc?: number;
  itensEcAtivos?: number;
  projetos?: number;
  projetosAtivos?: number;
  ecs?: number;
  ecsAtivas?: number;
  oss?: number;
  ossAtivas?: number;
}

/** O que a unificação atualizou antes de apagar o registro. */
export interface ResultadoExclusaoCadastro {
  itensEc: number;
  oss: number;
  ecs: number;
  projetos: number;
}
