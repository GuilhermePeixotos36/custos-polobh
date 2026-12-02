import { describe, expect, it } from "vitest";
import { juntarEdicoes } from "./juntarEdicoes";

const base = { numero: "OS 01", descritivo: "A", financeiro: { tomador: "", prazo: "", valor: 100 }, itens: [{ v: 100 }], atualizadoEm: "t0" };

describe("juntarEdicoes", () => {
  it("a EC mudou os valores e a pessoa mudou o faturamento: junta os dois, sem conflito", () => {
    const minha = { ...base, financeiro: { ...base.financeiro, prazo: "30 dias" } };
    const deFora = { ...base, financeiro: { ...base.financeiro, valor: 120 }, itens: [{ v: 120 }], atualizadoEm: "t1" };
    const r = juntarEdicoes(base, minha, deFora, ["atualizadoEm"]);
    expect(r.conflitos).toEqual([]);
    expect(r.comAsMinhas).toEqual({ ...base, financeiro: { tomador: "", prazo: "30 dias", valor: 120 }, itens: [{ v: 120 }], atualizadoEm: "t1" });
    expect(r.deFora).toEqual(expect.arrayContaining(["financeiro.valor", "itens"]));
  });

  it("os dois mudaram o mesmo campo para valores diferentes: conflito, com as duas saídas", () => {
    const minha = { ...base, descritivo: "Meu texto" };
    const deFora = { ...base, descritivo: "Texto da EC" };
    const r = juntarEdicoes(base, minha, deFora);
    expect(r.conflitos).toEqual(["descritivo"]);
    expect(r.comAsMinhas.descritivo).toBe("Meu texto");
    expect(r.comAsDeFora.descritivo).toBe("Texto da EC");
  });

  it("os dois chegaram ao mesmo valor: não é conflito", () => {
    const minha = { ...base, descritivo: "B" };
    const r = juntarEdicoes(base, minha, { ...base, descritivo: "B" });
    expect(r.conflitos).toEqual([]);
    expect(r.comAsMinhas.descritivo).toBe("B");
  });

  it("só a pessoa mudou: fica o dela", () => {
    const minha = { ...base, numero: "OS 01 novo" };
    const r = juntarEdicoes(base, minha, base);
    expect(r.comAsMinhas).toEqual(minha);
    expect(r.deFora).toEqual([]);
  });
});
