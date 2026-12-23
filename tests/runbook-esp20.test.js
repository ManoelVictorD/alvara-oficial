import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Gate ESP-20 (2026-12-23): runbook de operacao com secoes
// obrigatorias, taxa de queima numerica e link de ESPECIALISTAS.md.
const runbook = readFileSync(new URL("../docs/RUNBOOK.md", import.meta.url), "utf8");
const especialistas = readFileSync(
  new URL("../docs/ESPECIALISTAS.md", import.meta.url), "utf8");

const SECOES = [
  "## Subida", "## Saude", "## Sintomas e primeiros sinais",
  "## Onde olhar: logs, métricas e health",
  "## Diagnóstico passo a passo", "## Mitigação", "## Rollback",
  "## Alerta por taxa de queima do orçamento de erro",
  "## Escalação", "## Pós-incidente",
];

describe("runbook ESP-20", () => {
  it("tem todas as secoes obrigatorias", () => {
    for (const secao of SECOES) expect(runbook, secao).toContain(secao);
  });
  it("aponta rollback e SLO do projeto", () => {
    expect(runbook).toContain("docs/ROLLBACK.md");
    expect(runbook).toContain("docs/SLO.md");
  });
  it("taxa de queima numerica em janela curta e longa", () => {
    for (const trecho of ["14,4x", "6x", "1 h", "5 min", "6 h", "30 min"]) {
      expect(runbook).toContain(trecho);
    }
  });
  it("alcancavel a partir de ESPECIALISTAS.md e sem travessao", () => {
    expect(especialistas).toContain("RUNBOOK.md");
    expect(runbook).not.toContain("\u2014");
  });
});
