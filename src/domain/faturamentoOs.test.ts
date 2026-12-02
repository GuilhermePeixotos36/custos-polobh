import { describe, expect, it } from "vitest";
import { agruparPorFornecedor, faturamentoDoItem } from "./calc";
import type { EcLinha } from "@/data/types";

const l = (id: string, valorPolobh: number, valorCliente: number, cnpj = "47.424.982/0001-02"): EcLinha =>
  ({ id, valorPolobh, valorCliente, fornecedorCnpj: cnpj, fornecedorRazao: "Barbara Duarte Miranda" }) as EcLinha;

describe("uma OS por fornecedor E faturamento (02/12/2026)", () => {
  it("faturamento do item sai das colunas de valor da EC", () => {
    expect(faturamentoDoItem({ valorPolobh: 0, valorCliente: 2520 })).toBe("cliente");
    expect(faturamentoDoItem({ valorPolobh: 984, valorCliente: 0 })).toBe("polobh");
    expect(faturamentoDoItem({ valorPolobh: 500, valorCliente: 800 })).toBe("polobh");
    expect(faturamentoDoItem({ valorPolobh: 0, valorCliente: 0 })).toBe("polobh");
  });

  it("o caso da Carol: mesma fornecedora, Promotores ao cliente e Equipe Apoio à Pólobh = duas OSs", () => {
    const grupos = agruparPorFornecedor([l("promotores", 0, 2520), l("apoio", 984, 0)]);
    expect(grupos).toHaveLength(2);
    expect(grupos.map((g) => [g.faturamento, g.linhas.map((x) => x.id)])).toEqual([
      ["cliente", ["promotores"]],
      ["polobh", ["apoio"]],
    ]);
  });

  it("mesmo fornecedor e mesmo faturamento continuam numa OS só", () => {
    expect(agruparPorFornecedor([l("a", 100, 0), l("b", 200, 0, "47424982000102")])).toHaveLength(1);
  });
});
