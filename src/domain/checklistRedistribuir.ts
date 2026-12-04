/**
 * PRORROGAR UMA TAREFA REDISTRIBUI AS SEGUINTES (04/12/2026, Carol/Guilherme).
 *
 * Mudar a data de uma tarefa mexia só nela: prorrogar a tarefa A em 5 dias deixava a B com a data
 * de antes, e a folga entre A e B — que é o tempo de fazer a B — sumia inteira de uma vez.
 *
 * A regra agora DISSOLVE a prorrogação no resto do caminho até o evento, por igual: o trecho que ia
 * da data antiga de A até o evento passa a ir da data nova de A até o evento, e cada tarefa no meio
 * escorrega na mesma proporção. Cada intervalo entre duas tarefas encolhe pelo MESMO fator
 * (evento − nova) ÷ (evento − antiga), e o evento não sai do lugar.
 *
 *   Ex.: A 10/12 → 15/12, evento 30/12. Fator = 15 ÷ 20 = 0,75.
 *        B (20/12, a 10 dias de A) → 15/12 + 7,5 dias ≈ 23/12 (andou 3 dias).
 *        C (25/12, a 15 dias de A) → 15/12 + 11,25 dias ≈ 26/12 (andou 1 dia).
 *
 * Regras de borda:
 *   · só PRORROGAR redistribui: antecipar uma tarefa não puxa as outras para trás (ninguém perde prazo
 *     porque outra terminou antes);
 *   · só tarefas ABERTAS e com data entre a data antiga de A e o evento; concluídas, as que não se
 *     aplicam e as de depois do evento (pós-evento) ficam onde estão;
 *   · a data nova cai em DIA ÚTIL e nunca antes da original nem depois do evento;
 *   · prorrogar A para o evento ou além dele não tem o que redistribuir — só A muda;
 *   · as tarefas redistribuídas ficam marcadas como data ajustada (`dataManual`), como a A: o
 *     recálculo pela régua da lista padrão não desfaz a decisão.
 */
import type { ItemChecklist } from "@/data/types";
import { diasEntre, ehDiaUtil, encerrado, somarDias, type Feriados } from "./checklist";

export interface Redistribuicao {
  /** As tarefas seguintes com a data nova (só as que mudaram). */
  itens: ItemChecklist[];
  /** Dias que a tarefa prorrogada andou. */
  dias: number;
}

/** O dia útil mais próximo para trás, sem passar de `piso`; se não houver, o primeiro para frente. */
function emDiaUtil(iso: string, piso: string, teto: string, feriados?: Feriados): string {
  let d = iso;
  for (let i = 0; i < 15 && !ehDiaUtil(d, feriados); i++) d = somarDias(d, -1);
  if (d >= piso && ehDiaUtil(d, feriados)) return d;
  d = iso;
  for (let i = 0; i < 15 && !ehDiaUtil(d, feriados) && d < teto; i++) d = somarDias(d, 1);
  return d;
}

export function redistribuirAposProrrogacao(
  itens: readonly ItemChecklist[],
  prorrogadaId: string,
  dataAntiga: string,
  dataNova: string,
  evento: string,
  feriados?: Feriados,
): Redistribuicao {
  const dias = diasEntre(dataAntiga, dataNova) ?? 0;
  const vazio = { itens: [], dias };
  if (!dataAntiga || !dataNova || !evento || dias <= 0) return vazio;
  const trechoAntigo = diasEntre(dataAntiga, evento) ?? 0;
  const trechoNovo = diasEntre(dataNova, evento) ?? 0;
  if (trechoAntigo <= 0 || trechoNovo <= 0) return vazio;
  const fator = trechoNovo / trechoAntigo;

  const mudadas: ItemChecklist[] = [];
  for (const item of itens) {
    if (item.id === prorrogadaId || encerrado(item) || !item.dataLimite) continue;
    if (item.dataLimite <= dataAntiga || item.dataLimite > evento) continue;
    const distancia = diasEntre(dataAntiga, item.dataLimite) ?? 0;
    const bruta = somarDias(dataNova, Math.round(distancia * fator));
    let nova = emDiaUtil(bruta, dataNova, evento, feriados);
    if (nova < item.dataLimite) nova = item.dataLimite; // prorrogar nunca encurta o prazo de outra tarefa
    if (nova > evento) nova = evento;
    if (nova !== item.dataLimite) mudadas.push({ ...item, dataLimite: nova, dataManual: true });
  }
  return { itens: mudadas, dias };
}
