import { describe, expect, it } from "vitest";
import { comAContaPrincipal, contaPreenchida, limparContas, mesmaConta, rotuloConta } from "./contasBancarias";

const itau = { tipoConta: "PJ" as const, banco: "Itaú", agencia: "1234", conta: "56789-0", chavePix: "" };
const nubank = { tipoConta: "PF" as const, banco: "Nubank", agencia: "0001", conta: "111-2", chavePix: "a@b.com" };

describe("contas bancárias do fornecedor", () => {
  it("mesma conta com pontuação ou caixa diferentes é a mesma", () => {
    expect(mesmaConta(itau, { ...itau, conta: "567890", banco: "itaú" })).toBe(true);
    expect(mesmaConta(itau, nubank)).toBe(false);
  });
  it("limpa: tira vazia e repetida, mantém a ordem", () => {
    const vazia = { tipoConta: "" as const, banco: " ", agencia: "", conta: "", chavePix: "" };
    expect(limparContas([itau, vazia, { ...itau, conta: "56789 0" }, nubank])).toEqual([itau, nubank]);
    expect(contaPreenchida(vazia)).toBe(false);
  });
  it("a conta usada na OS que não está no cadastro entra na lista", () => {
    expect(comAContaPrincipal([itau], nubank)).toEqual([itau, nubank]);
    expect(comAContaPrincipal([itau, nubank], { ...nubank })).toEqual([itau, nubank]);
  });
  it("rótulo para escolher na OS", () => {
    expect(rotuloConta(itau)).toBe("Itaú · Ag 1234 · CC 56789-0 (PJ)");
  });
});
