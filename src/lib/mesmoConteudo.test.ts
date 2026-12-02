import { describe, expect, it } from "vitest";
import { mesmoConteudo } from "./mesmoConteudo";

describe("mesmoConteudo", () => {
  it("ignora a ordem das chaves (o jsonb do Postgres reordena)", () => {
    expect(mesmoConteudo({ a: 1, b: { x: 1, y: [1, 2] } }, { b: { y: [1, 2], x: 1 }, a: 1 })).toBe(true);
  });
  it("vê a mudança de valor, de chave e de ordem numa lista", () => {
    expect(mesmoConteudo({ a: 1 }, { a: 2 })).toBe(false);
    expect(mesmoConteudo({ a: 1 }, { a: 1, b: 0 })).toBe(false);
    expect(mesmoConteudo([1, 2], [2, 1])).toBe(false);
  });
  it("chave com undefined conta como ausente", () => {
    expect(mesmoConteudo({ a: 1, b: undefined }, { a: 1 })).toBe(true);
  });
});
