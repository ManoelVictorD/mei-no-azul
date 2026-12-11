// fuzz-csv.ts — fuzzing do parser de CSV de importação (A46, baseline v2.9).
//
// Entrada NÃO CONFIÁVEL: o CSV que o usuário importa (upload). A propriedade
// prova que:
//  - `parseTransactionsCsv` nunca lança exceção para QUALQUER texto;
//  - o resultado é sempre `{ rows, errors }` bem-formado;
//  - toda linha válida tem `amountCents` inteiro positivo e `occurredOn`
//    em AAAA-MM-DD, e `kind` é 'receita' ou 'despesa'.
// Linhas inválidas NÃO quebram a importação: voltam em `errors` com o
// número da linha e o motivo (contrato do parser).
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { parseTransactionsCsv } from "../src/services/csv.js";

const RUNS = Number(
  (
    globalThis as {
      process?: { env?: Record<string, string | undefined> };
    }
  ).process?.env?.["FUZZ_RUNS"] ?? 1000,
);

const csvText = (lines: string[]): string =>
  ["data;tipo;descricao;categoria;valor", ...lines].join("\n");

describe("fuzzing do parser de CSV (A46)", () => {
  it("nunca lança e devolve rows/errors bem-formados para qualquer texto", () => {
    fc.assert(
      fc.property(
        fc.array(fc.string({ maxLength: 200 }), { maxLength: 20 }),
        (lines) => {
          const result = parseTransactionsCsv(csvText(lines));
          expect(Array.isArray(result.rows)).toBe(true);
          expect(Array.isArray(result.errors)).toBe(true);
          for (const row of result.rows) {
            expect(Number.isInteger(row.amountCents)).toBe(true);
            expect(row.amountCents).toBeGreaterThan(0);
            expect(/^\d{4}-\d{2}-\d{2}$/.test(row.occurredOn)).toBe(true);
            expect(["receita", "despesa"]).toContain(row.kind);
            expect(typeof row.description).toBe("string");
            expect(row.description.length).toBeGreaterThan(0);
            expect(row.description.length).toBeLessThanOrEqual(200);
          }
          for (const error of result.errors) {
            expect(Number.isInteger(error.line)).toBe(true);
            expect(error.line).toBeGreaterThanOrEqual(0);
            expect(typeof error.reason).toBe("string");
          }
        },
      ),
      { numRuns: RUNS },
    );
  });

  it("texto sem cabeçalho válido vira erro, nunca crash", () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 500 }), (text) => {
        const result = parseTransactionsCsv(text);
        expect(Array.isArray(result.rows)).toBe(true);
        expect(Array.isArray(result.errors)).toBe(true);
      }),
      { numRuns: RUNS },
    );
  });
});
