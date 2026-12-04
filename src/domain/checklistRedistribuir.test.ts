import { describe, expect, it } from "vitest";
import { redistribuirAposProrrogacao } from "./checklistRedistribuir";
import type { ItemChecklist, StatusChecklist } from "@/data/types";

const t = (id: string, dataLimite: string, status: StatusChecklist = "Pendente"): ItemChecklist =>
  ({ id, checklistId: "c", origemModeloItemId: "m", titulo: id, descricao: "", etapa: "", status, dataLimite, dataManual: false,
     concluidoEm: "", concluidoPor: "", responsavel: "", observacoes: [], oculto: false, ordem: 0 }) as ItemChecklist;

// Dezembro de 2026: 10 qui, 15 ter, 18 sex, 21 seg, 24 qui, 25 sex, 30 qua.
const EVENTO = "2026-12-30";

describe("prorrogar uma tarefa redistribui as seguintes até o evento", () => {
  it("dissolve os 5 dias proporcionalmente: quem está perto anda mais, quem está perto do evento anda menos", () => {
    const itens = [t("A", "2026-12-10"), t("B", "2026-12-18"), t("C", "2026-12-24")];
    const r = redistribuirAposProrrogacao(itens, "A", "2026-12-10", "2026-12-15", EVENTO);
    expect(r.dias).toBe(5);
    const datas = Object.fromEntries(r.itens.map((i) => [i.id, i.dataLimite]));
    expect(datas).toEqual({ B: "2026-12-21", C: "2026-12-25" }); // B +3 dias, C +1 dia (sábado vira sexta)
    expect(r.itens.every((i) => i.dataManual)).toBe(true);
  });

  it("antecipar não mexe nas outras", () => {
    const itens = [t("A", "2026-12-10"), t("B", "2026-12-18")];
    expect(redistribuirAposProrrogacao(itens, "A", "2026-12-10", "2026-12-08", EVENTO).itens).toEqual([]);
  });

  it("concluídas, anteriores e de depois do evento ficam onde estão", () => {
    const itens = [t("A", "2026-12-10"), t("antes", "2026-12-09"), t("feita", "2026-12-18", "Concluído"), t("pos", "2027-01-05")];
    expect(redistribuirAposProrrogacao(itens, "A", "2026-12-10", "2026-12-15", EVENTO).itens).toEqual([]);
  });

  it("prorrogar até o evento ou além: nada a redistribuir", () => {
    const itens = [t("A", "2026-12-10"), t("B", "2026-12-18")];
    expect(redistribuirAposProrrogacao(itens, "A", "2026-12-10", "2026-12-30", EVENTO).itens).toEqual([]);
    expect(redistribuirAposProrrogacao(itens, "A", "2026-12-10", "2027-01-04", EVENTO).itens).toEqual([]);
  });

  it("a ordem entre as tarefas se mantém e nenhuma passa do evento", () => {
    const itens = [t("A", "2026-12-01"), ...["03", "07", "11", "16", "22", "29"].map((d, i) => t(`T${i}`, `2026-12-${d}`))];
    const r = redistribuirAposProrrogacao(itens, "A", "2026-12-01", "2026-12-14", EVENTO);
    const novas = itens.slice(1).map((i) => r.itens.find((x) => x.id === i.id)?.dataLimite ?? i.dataLimite);
    expect([...novas].sort()).toEqual(novas);
    expect(novas.every((d) => d <= EVENTO && d >= "2026-12-14")).toBe(true);
  });
});
