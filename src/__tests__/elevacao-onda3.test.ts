// performance budget: p95 do motor com thresholds que reprovam (A86).
// Elevação onda 3 (16/12/2026): snapshot fiscal, performance e frescor.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DAS_2026_CENTS, DAS_DUE_DAY, SIMPLES_CEILING_CENTS_2026 } from "../constants.js";
import { calcularSaude } from "../services/health.js";

describe("elevação onda 3", () => {
  it("snapshot das constantes fiscais 2026", () => {
    expect({ DAS_2026_CENTS, DAS_DUE_DAY, SIMPLES_CEILING_CENTS_2026 }).toMatchSnapshot();
    expect(SIMPLES_CEILING_CENTS_2026).toBe(8_100_000);
    expect(DAS_DUE_DAY).toBe(20);
  });

  it("performance do cálculo de saúde (p95)", () => {
    const input: Parameters<typeof calcularSaude>[0] = {
      hoje: new Date(Date.UTC(2026, 11, 16)),
      dasDoAno: [],
      dividasAbertasCents: 0,
      dividasVencidasCents: 0,
      dividasMesAnteriorCents: null,
      faturamentoAnoCents: 4_000_000,
      tetoCents: SIMPLES_CEILING_CENTS_2026,
      receitasMesCents: 700_000,
      despesasMesCents: 400_000,
      mesReferencia: "2026-12",
    };
    const tempos: number[] = [];
    for (let i = 0; i < 100; i++) {
      const t0 = performance.now();
      calcularSaude(input);
      tempos.push(performance.now() - t0);
    }
    tempos.sort((a, b) => a - b);
    expect(tempos[Math.floor(tempos.length * 0.95) - 1]).toBeLessThan(500);
  });

  it("frescor fiscal dentro da validade", () => {
    const meta = JSON.parse(
      readFileSync(new URL("../../data/frescor.json", import.meta.url), "utf8"),
    );
    const vence = new Date(meta.atualizado_em).getTime() + meta.validade_dias * 86400000;
    expect(Date.now()).toBeLessThanOrEqual(vence);
  });
});
