/**
 * AS CONTAS BANCÁRIAS DO FORNECEDOR (03/12/2026, pedido do Tiago).
 *
 * O cadastro guarda uma LISTA de contas (`contasBancarias`): tipo PF/PJ, banco, agência, conta e
 * chave Pix. A OS paga em UMA delas — a forma de pagamento "Dados bancários" escolhe da lista. A
 * conta que a OS usar e ainda não estiver no cadastro entra na lista ao salvar (`comAContaPrincipal`),
 * assim o cadastro aprende as contas novas sem ninguém redigitar.
 */
import type { DadosBancarios } from "@/data/types";

export const contaVazia = (): DadosBancarios => ({ tipoConta: "", banco: "", agencia: "", conta: "", chavePix: "" });

/** A conta tem algo que permita pagar? (banco, conta ou Pix) */
export const contaPreenchida = (c: DadosBancarios | undefined | null): c is DadosBancarios =>
  !!c && !!((c.banco ?? "").trim() || (c.conta ?? "").trim() || (c.chavePix ?? "").trim());

const chave = (c: DadosBancarios) =>
  [c.banco, c.agencia, c.conta, c.chavePix].map((v) => (v ?? "").toLowerCase().replace(/[\s.\-/]/g, "")).join("|");

/** É a mesma conta? Banco, agência, conta e Pix iguais (sem caixa nem pontuação). */
export const mesmaConta = (a: DadosBancarios, b: DadosBancarios): boolean => chave(a) === chave(b);

/** Limpa a lista: tira espaços, descarta conta vazia e repetida, mantém a ordem. */
export function limparContas(contas: readonly DadosBancarios[] | undefined): DadosBancarios[] {
  const saida: DadosBancarios[] = [];
  for (const c of contas ?? []) {
    const limpa: DadosBancarios = {
      tipoConta: c.tipoConta === "PF" || c.tipoConta === "PJ" ? c.tipoConta : "",
      banco: (c.banco ?? "").trim(),
      agencia: (c.agencia ?? "").trim(),
      conta: (c.conta ?? "").trim(),
      chavePix: (c.chavePix ?? "").trim(),
    };
    if (contaPreenchida(limpa) && !saida.some((s) => mesmaConta(s, limpa))) saida.push(limpa);
  }
  return saida;
}

/** A lista com a conta principal incluída (no fim) quando ela é nova. */
export function comAContaPrincipal(contas: readonly DadosBancarios[] | undefined, principal: DadosBancarios | undefined): DadosBancarios[] {
  const lista = limparContas(contas);
  if (contaPreenchida(principal) && !lista.some((c) => mesmaConta(c, principal))) return limparContas([...lista, principal]);
  return lista;
}

/** "Itaú · Ag 1234 · CC 56789-0 · Pix 123… (PJ)" — para escolher a conta numa lista. */
export function rotuloConta(c: DadosBancarios): string {
  const partes = [
    c.banco,
    c.agencia && `Ag ${c.agencia}`,
    c.conta && `CC ${c.conta}`,
    c.chavePix && `Pix ${c.chavePix}`,
  ].filter(Boolean);
  return `${partes.join(" · ") || "(conta sem dados)"}${c.tipoConta ? ` (${c.tipoConta})` : ""}`;
}
