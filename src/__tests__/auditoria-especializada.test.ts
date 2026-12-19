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

describe("regressao insufficient-password-hash (CodeQL 19/12/2026)", () => {
  it("armazenamento e argon2id e HIBP so recebe o prefixo de 5 caracteres", async () => {
    const { checkPasswordLeaked, hashPassword, verifyPassword } = await import("../auth.js");
    const senha = "senha-de-teste-forte-19-12";
    const hash = await hashPassword(senha);
    expect(hash.startsWith("$argon2id$")).toBe(true);
    expect(hash).not.toContain(senha);
    expect(await verifyPassword(hash, senha)).toBe(true);
    expect(await verifyPassword(hash, "outra-senha-errada")).toBe(false);

    const anterior = process.env.SKIP_HIBP_CHECK;
    delete process.env.SKIP_HIBP_CHECK;
    const fetchOriginal = globalThis.fetch;
    let urlChamada = "";
    globalThis.fetch = (async (url: string) => {
      urlChamada = String(url);
      return { ok: true, text: async () => "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA:1\n" };
    }) as typeof fetch;
    try {
      const resultado = await checkPasswordLeaked(senha);
      expect(resultado.checked).toBe(true);
      expect(urlChamada).toMatch(/^https:\/\/api\.pwnedpasswords\.com\/range\/[0-9A-F]{5}$/);
      expect(urlChamada).not.toContain(senha);
    } finally {
      globalThis.fetch = fetchOriginal;
      if (anterior === undefined) delete process.env.SKIP_HIBP_CHECK;
      else process.env.SKIP_HIBP_CHECK = anterior;
    }
  });
});
