/**
 * As peças comuns das janelas de cadastro (fornecedores e clientes): a janela,
 * o título de bloco e o erro de campo. As duas fichas e os dois formulários são
 * montados com elas, para os cadastros terem uma cara só.
 *
 * A janela é a `JanelaModal` + `CabecalhoJanela` do design system 2.0 (faixa navy, ESC,
 * saída animada). O formulário passa `sujo`/`novo` e ESC, X e clique fora perguntam antes de
 * descartar o que foi preenchido — antes a janela escrita à mão nem fechava com ESC.
 */
import type { ReactNode } from "react";
import { JanelaModal } from "@/components/padrao/JanelaModal";
import { CabecalhoJanela } from "@/components/padrao/CabecalhoJanela";

/**
 * Acima dos modais de tela (9990) e do formulário que abre este por cima (o "+" da EC e dos
 * Dados Gerais do projeto), abaixo dos avisos e das caixas de busca (10030 em diante).
 */
const CAMADA_JANELA_CADASTRO = 10000;

export function Janela({ titulo, subtitulo, onClose, children, rodape, sujo = false, novo = false }: {
  titulo: string; subtitulo?: ReactNode; onClose: () => void; children: ReactNode; rodape?: ReactNode;
  /** Formulário com alteração não salva: ESC, clique fora e o X perguntam antes de fechar. */
  sujo?: boolean;
  /** Registro ainda não gravado: a pergunta fala em "Descartar cadastro?". */
  novo?: boolean;
}) {
  return (
    <JanelaModal
      onFechar={onClose}
      // Formulário longo: um clique fora sem querer não pode perder o preenchido. A ficha (só leitura) fecha no véu.
      fecharNoVeu={!sujo}
      sujo={sujo}
      novo={novo}
      rotulo={titulo}
      camada={CAMADA_JANELA_CADASTRO}
      className="flex max-h-[92vh] w-full max-w-[820px] flex-col overflow-hidden bg-card"
    >
      <CabecalhoJanela titulo={titulo} subtitulo={subtitulo} onFechar={onClose} />
      <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
      {rodape && <div className="flex justify-end gap-2 border-t border-border-soft px-6 py-4">{rodape}</div>}
    </JanelaModal>
  );
}

/** Título de um bloco do formulário ou da ficha. */
export const Bloco = ({ titulo, children, acao }: { titulo: string; children: ReactNode; acao?: ReactNode }) => (
  <section>
    <div className="mb-2.5 flex items-center justify-between gap-2">
      <h3 className="text-xs font-semibold text-muted-foreground">{titulo}</h3>
      {acao}
    </div>
    {children}
  </section>
);

export const ErroCampo = ({ texto }: { texto?: string }) => (texto ? <p className="mt-1 text-xs font-semibold text-danger" role="alert">{texto}</p> : null);
