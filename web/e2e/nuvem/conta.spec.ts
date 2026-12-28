import { expect, test, type Browser, type Page } from "@playwright/test";

const SENHA = "senha-de-teste";
const novoEmail = () => `teste-${crypto.randomUUID()}@example.com`;
const aparelho = async (b: Browser, viewport?: { width: number; height: number }) => (await b.newContext(viewport && { viewport })).newPage();
const ler = (p: Page, k: string) => p.evaluate((c) => JSON.parse(localStorage.getItem(c) ?? "null"), k);
const por = (p: Page, k: string, v: unknown) => p.evaluate(([c, t]) => localStorage.setItem(c, t), [k, JSON.stringify(v)] as const);
async function entrar(p: Page, email: string, criar = false) {
  await p.goto("/entrar");
  if (criar) await p.getByRole("button", { name: "Criar conta" }).click();
  await p.getByLabel("E-mail").fill(email);
  await p.getByLabel("Senha").fill(SENHA);
  await p.locator("form").getByRole("button").click();
}
const chegou = async (p: Page) => { await p.waitForURL("**/inicio"); await sincronizar(p); };
const emDia = (p: Page) => expect(p.getByText(/^Progresso sincronizado às/)).toBeVisible({ timeout: 15_000 });
const sincronizar = async (p: Page) => { await p.goto("/conta"); await emDia(p); };

test("o progresso de visitante vai para a conta e dois aparelhos se juntam", async ({ browser }) => {
  const email = novoEmail(), a = await aparelho(browser), b = await aparelho(browser);
  await a.goto("/inicio");
  await por(a, "estudo:notas", { "q:2024.1-1": "do celular" });
  await por(a, "estudo:diario", { "2026-12-26": 5 });
  await entrar(a, email, true);
  await chegou(a);

  await entrar(b, email);
  await chegou(b);
  expect(await ler(b, "estudo:notas")).toEqual({ "q:2024.1-1": "do celular" });

  // Os dois estudam sem se falar.
  await por(a, "estudo:notas", { "q:2024.1-1": "do celular", "q:2024.1-2": "só no A" });
  await por(a, "estudo:diario", { "2026-12-26": 8 });
  await por(b, "estudo:notas", { "q:2024.1-3": "só no B" });
  await por(b, "estudo:diario", { "2026-12-26": 7 });
  await sincronizar(a); await sincronizar(b); await sincronizar(a);
  const juntas = { "q:2024.1-2": "só no A", "q:2024.1-3": "só no B" };
  for (const p of [a, b]) {
    expect(await ler(p, "estudo:notas")).toEqual(juntas);
    expect(await ler(p, "estudo:diario")).toEqual({ "2026-12-26": 10 });
  }
});

test("o uso normal envia sozinho", async ({ page, browser }) => {
  const email = novoEmail();
  await entrar(page, email, true);
  await chegou(page);
  await page.goto("/questao/2026.2-37");
  await page.getByRole("radio").first().check({ force: true });
  await page.getByRole("button", { name: "Conferir" }).click();
  await page.getByRole("button", { name: "Favoritar" }).click();
  await expect.poll(() => ler(page, "estudo:favoritos")).toHaveProperty(["2026.2-37"]);
  await page.evaluate(() => { Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true }); document.dispatchEvent(new Event("visibilitychange")); });
  const b = await aparelho(browser);
  await expect(async () => { await entrar(b, email); await chegou(b); }).toPass();
  await expect(async () => { await sincronizar(b); expect(await ler(b, "estudo:favoritos")).toHaveProperty(["2026.2-37"]); }).toPass({ timeout: 20_000 });
});

test("sair tira os dados do aparelho; entrar traz de volta; outra conta não os recebe", async ({ page }) => {
  const email = novoEmail();
  await page.goto("/inicio");
  await por(page, "estudo:notas", { "q:2024.1-1": "minha" });
  await entrar(page, email, true);
  await chegou(page);
  await page.getByRole("button", { name: "Sair" }).click();
  await page.waitForURL("**/inicio");
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => /^(estudo|sessao|nuvem):/.test(k) && k !== "estudo:lembretes"))).toEqual([]);

  await entrar(page, novoEmail(), true);
  await chegou(page);
  expect(await ler(page, "estudo:notas")).toBeNull();
  await page.getByRole("button", { name: "Sair" }).click();
  await page.waitForURL("**/inicio");
  await entrar(page, email);
  await chegou(page);
  expect(await ler(page, "estudo:notas")).toEqual({ "q:2024.1-1": "minha" });
});

test("excluir a conta apaga a nuvem e mantém o aparelho", async ({ page }) => {
  const email = novoEmail();
  await page.goto("/inicio");
  await por(page, "estudo:notas", { "q:2024.1-1": "fica" });
  await entrar(page, email, true);
  await chegou(page);
  await page.getByRole("button", { name: "Excluir conta" }).click();
  const janela = page.getByRole("dialog");
  await janela.getByLabel(/Sua senha/).fill("errada-mesmo");
  await janela.getByRole("button", { name: "Excluir conta" }).click();
  await expect(janela.getByRole("alert")).toHaveText("E-mail ou senha não conferem.");
  await janela.getByLabel(/Sua senha/).fill(SENHA);
  await janela.getByRole("button", { name: "Excluir conta" }).click();
  await expect(page.getByRole("link", { name: "Entrar ou criar conta" })).toBeVisible();
  expect(await ler(page, "estudo:notas")).toEqual({ "q:2024.1-1": "fica" });
  await entrar(page, email);
  await expect(page.getByRole("alert")).toHaveText("E-mail ou senha não conferem.");
});

test("as regras barram quem não é dono e dado fora do formato", async ({ request }) => {
  const nova = async () => {
    const r = await request.post("http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo", { data: { email: novoEmail(), password: SENHA, returnSecureToken: true } });
    const { localId, idToken } = await r.json();
    return { uid: localId as string, cab: { Authorization: `Bearer ${idToken}` } };
  };
  const docs = "projects/demo-estudo/databases/(default)/documents", raiz = `http://127.0.0.1:8088/v1/${docs}`;
  const dono = await nova(), outro = await nova();
  const gravar = async (cab: Record<string, string>, uid: string, chave: string, fields: object, hora = true) =>
    (await request.post(`${raiz}:commit`, { headers: cab, data: { writes: [{ update: { name: `${docs}/usuarios/${uid}/dados/${chave}`, fields }, ...(hora ? { updateTransforms: [{ fieldPath: "em", setToServerValue: "REQUEST_TIME" }] } : {}) }] } })).status();
  const v = { valor: { stringValue: "{}" } };
  expect(await gravar(dono.cab, dono.uid, "estudo:notas", v)).toBe(200);
  expect(await gravar(outro.cab, dono.uid, "estudo:notas", v)).toBe(403);
  expect(await gravar({}, dono.uid, "estudo:notas", v)).toBe(403);
  expect(await gravar(dono.cab, dono.uid, "qualquer", v)).toBe(403);
  expect(await gravar(dono.cab, dono.uid, "estudo:notas", { ...v, extra: { booleanValue: true } })).toBe(403);
  expect(await gravar(dono.cab, dono.uid, "estudo:notas", { ...v, em: { timestampValue: "2020-01-01T00:00:00Z" } }, false)).toBe(403);
  expect(await gravar(dono.cab, dono.uid, "estudo:notas", { valor: { stringValue: "x".repeat(900_001) } })).toBe(403);
  const url = `${raiz}/usuarios/${dono.uid}/dados`;
  expect((await request.get(url, { headers: dono.cab })).status()).toBe(200);
  expect((await request.get(url, { headers: outro.cab })).status()).toBe(403);
  expect((await request.get(`${raiz}/usuarios`, { headers: outro.cab })).status()).toBe(403);
});

test("convite no resultado: recusar esconde; criar conta volta para o resultado", async ({ page, isMobile }) => {
  await page.goto("/simulados/novo");
  await page.getByRole("button", { name: "5 questões", exact: true }).click();
  await page.getByRole("radio").first().check({ force: true });
  await page.getByRole("button", { name: "Conferir" }).click();
  if (isMobile) await page.getByRole("button", { name: "Mapa", exact: true }).click();
  await page.getByRole("button", { name: "Finalizar e corrigir" }).last().click();
  await page.getByRole("dialog", { name: "Finalizar e corrigir?" }).getByRole("button", { name: "Finalizar e corrigir" }).click();
  const convite = page.getByRole("heading", { name: "Guarde seu progresso" });
  await expect(convite).toBeVisible();
  const resultado = page.url();
  await page.getByRole("link", { name: "Criar conta" }).click();
  await expect(page.getByRole("heading", { name: "Criar conta" })).toBeVisible();
  await page.goBack();
  await page.getByRole("button", { name: "Agora não" }).click();
  await expect(convite).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Detalhes" })).toBeVisible();
  await expect(convite).toHaveCount(0);
  // Sem a recusa, o convite leva à conta e volta para cá.
  await page.evaluate(() => localStorage.removeItem("estudo:perfil"));
  await page.reload();
  await page.getByRole("link", { name: "Criar conta" }).click();
  await page.getByLabel("E-mail").fill(novoEmail());
  await page.getByLabel("Senha").fill(SENHA);
  await page.locator("form").getByRole("button").click();
  await page.waitForURL(resultado);
  await expect(convite).toHaveCount(0);
});
