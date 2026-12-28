import { expect, test } from "vitest";
import { fonteWeb } from "./links.ts";

test("mantém referências web e rejeita protocolos, caminhos e credenciais indevidos", () => {
  expect(fonteWeb("https://example.org/prova.pdf")).toBe("https://example.org/prova.pdf");
  expect(fonteWeb("http://example.org/")).toBe("http://example.org/");
  for (const v of ["javascript:", "data:", "file:", "/local", "https://nome@example.org/"]) {
    expect(fonteWeb(v)).toBeUndefined();
  }
});
