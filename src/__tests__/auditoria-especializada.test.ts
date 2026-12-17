// Regressão auditoria especializada 17/12/2026: axe color-contrast (serious)
// no rodapé do login — text-slate-500 sobre fundo azul-claro reprovava AA.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("auditoria especializada 17/12 — contraste do login", () => {
  it("textos xs do login não usam slate-500 sobre fundo claro", () => {
    const login = readFileSync(
      new URL("../../web/src/pages/LoginPage.tsx", import.meta.url),
      "utf8",
    );
    expect(login).not.toContain("text-xs text-slate-500");
    expect(login).not.toContain("leading-relaxed text-slate-500");
  });

  it("CSP permite fonte data: e existe sonda de sessão sem 401", () => {
    const server = readFileSync(new URL("../server.ts", import.meta.url), "utf8");
    // Rota extraída para src/routes/auth.ts (monolito, auditoria quíntupla 17/12).
    const authRoutes = readFileSync(new URL("../routes/auth.ts", import.meta.url), "utf8");
    expect(server).toContain("fontSrc: [\"'self'\", 'data:']");
    expect(authRoutes).toContain("app.get('/v1/session'");
  });
});
