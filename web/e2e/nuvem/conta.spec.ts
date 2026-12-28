import { expect, test, type Browser, type Page } from "@playwright/test";

const SENHA = "senha-de-teste-longa";
const novoEmail = () => `teste-${crypto.randomUUID()}@example.com`;
const aparelho = async (b: Browser, viewport?: { width: number; height: number }) => (await b.newContext(viewport && { viewport })).newPage();
const ler = (p: Page, k: string) => p.evaluate((c) => JSON.parse(localStorage.getItem(c) ?? "null"), k);
const por = (p: Page, k: string, v: unknown) => p.evaluate(([c, t]) => localStorage.setItem(c, t), [k, JSON.stringify(v)] as const);
const pasta = process.env.CAPTURAS;
const foto = async (p: Page, nome: string) => {
  expect(await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), nome).toBe(0);
  if (pasta) { await p.waitForTimeout(1300); await p.screenshot({ path: `${pasta}/${test.info().project.name}-${nome}.png`, fullPage: true }); }
};
async function preencher(p: Page, email: string) {
  await p.getByLabel("E-mail").fill(email);
  await p.getByLabel("Senha", { exact: true }).fill(SENHA);
  const aceite = p.getByRole("checkbox", { name: /aceito os termos/ });
  if (await aceite.count()) await aceite.check();
  await p.locator("form button:not([type=button])").click();
}
async function entrar(p: Page, email: string, criar = false) {
  await p.goto("/entrar");
  if (criar) await p.getByRole("button", { name: "Criar conta" }).click();
  await preencher(p, email);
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
  await page.waitForURL((u) => u.pathname === "/");
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => /^(estudo|sessao|nuvem):/.test(k) && k !== "estudo:lembretes"))).toEqual([]);

  await entrar(page, novoEmail(), true);
  await chegou(page);
  expect(await ler(page, "estudo:notas")).toBeNull();
  await page.getByRole("button", { name: "Sair" }).click();
  await page.waitForURL((u) => u.pathname === "/");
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
  expect((await request.get(url)).status()).toBe(403);
  expect((await request.delete(`${url}/estudo:notas`, { headers: outro.cab })).status()).toBe(403);
  expect((await request.delete(`${url}/estudo:notas`, { headers: dono.cab })).status()).toBe(200);
});

test("visitante: questão e plano livres, conta para o resto, e o plano vai junto", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Ir para o início" })).toHaveCount(0);
  await page.getByRole("radio").first().check({ force: true });
  await page.getByRole("button", { name: "Conferir" }).click();
  await page.getByRole("link", { name: "Montar meu plano" }).click();
  await page.getByRole("button", { name: "Montar meu plano" }).click();
  await expect(page.getByRole("heading", { name: "Crie sua conta para começar" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Fazer o nivelamento" })).toHaveCount(0);
  await foto(page, "comecar-conta");
  const plano = (await ler(page, "estudo:plano")).atual;
  await page.getByRole("link", { name: "Criar conta gratuita" }).click();
  await expect(page.getByRole("heading", { name: "Criar conta" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Principal" })).toHaveCount(0);
  await foto(page, "criar-conta");
  await preencher(page, novoEmail());
  await page.waitForURL("**/comecar");
  await page.getByRole("button", { name: "Fazer o nivelamento" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("1 de 10");
  expect((await ler(page, "estudo:plano")).atual.prova).toBe(plano.prova);
});

test("sem conta, as telas de estudo levam à entrada e voltam para o mesmo endereço", async ({ page }) => {
  for (const url of ["/inicio", "/provas/2026.2", "/questao/2026.2-37", "/desafios", "/simulado/nada", "/carteirinha"]) {
    await page.goto(url);
    await expect(page.getByRole("heading", { name: "Criar conta" }), url).toBeVisible();
  }
  for (const url of ["/conta", "/privacidade", "/termos"]) { await page.goto(url); await expect(page, url).toHaveURL(new RegExp(`${url}$`)); await expect(page.locator("h1")).toBeVisible(); }
  await foto(page, "privacidade-fora");
  await page.goto("/questoes?tema=custos-conceitos");
  await preencher(page, novoEmail());
  await page.waitForURL("**/questoes?tema=custos-conceitos");
  await page.reload();
  await expect(page.getByRole("heading", { name: "Buscar questões" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Principal" })).toBeVisible();
});

test("sessão perdida pede para entrar; apagar os dados libera o aparelho para outra conta", async ({ page }) => {
  await page.goto("/conta");
  await por(page, "nuvem:estado", { uid: "de-outra-pessoa", cursor: null, base: {} });
  await page.goto("/inicio");
  await expect(page.getByRole("heading", { name: "Entrar" })).toBeVisible({ timeout: 10_000 });
  await entrar(page, novoEmail(), true);
  await expect(page.getByRole("alert")).toContainText("Este aparelho guarda dados de outra conta");
  await page.goto("/conta");
  await expect(page.getByRole("link", { name: "Entrar ou criar conta" })).toBeVisible();
  await page.getByRole("button", { name: "Apagar meus dados" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Apagar tudo" }).click();
  await expect(page.getByRole("heading", { name: "Criar conta" })).toBeVisible();
  await preencher(page, novoEmail());
  await page.waitForURL("**/inicio");
});

test("o desafio aparece no outro aparelho", async ({ browser }) => {
  const email = novoEmail(), a = await aparelho(browser), b = await aparelho(browser);
  await entrar(a, email, true); await chegou(a);
  await a.goto("/desafios");
  await a.getByRole("button", { name: "Criar desafio" }).click();
  await expect(a.getByText("0 de 30")).toBeVisible();
  await sincronizar(a);
  await entrar(b, email); await chegou(b);
  await b.goto("/desafios");
  await expect(b.getByText("0 de 30")).toBeVisible();
});

test("conta: aceite obrigatório, senha fraca recusada, senha visível a pedido", async ({ page }) => {
  await page.goto("/inicio");
  const senha = page.getByLabel("Senha", { exact: true }), criar = page.locator("form button:not([type=button])");
  await page.getByLabel("E-mail").fill(novoEmail());
  await expect(senha).toHaveAttribute("minlength", "8");
  await senha.fill("senha123");
  await criar.click();
  expect(await page.getByRole("checkbox").evaluate((c: HTMLInputElement) => c.validity.valueMissing)).toBe(true);
  await page.getByRole("button", { name: "Continuar com o Google" }).click();
  expect(page.context().pages()).toHaveLength(1);
  await page.getByRole("checkbox").check();
  await criar.click();
  await expect(page.getByRole("alert")).toContainText("fácil de adivinhar");
  await page.getByRole("button", { name: "Mostrar senha" }).click();
  await expect(senha).toHaveAttribute("type", "text");
  await senha.fill(SENHA);
  await criar.click();
  await page.waitForURL("**/inicio");
  expect(await ler(page, "estudo:aceite")).toMatchObject({ versao: expect.stringMatching(/^\d{4}-/), em: expect.any(Number) });
});

test("quem já tinha conta aceita os termos uma vez, e o aceite vale nos outros aparelhos", async ({ browser, request }) => {
  const email = novoEmail(), a = await aparelho(browser), b = await aparelho(browser);
  await request.post("http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo", { data: { email, password: SENHA } });
  await a.goto("/desafios"); await a.getByRole("button", { name: "Já tenho conta" }).click();
  await preencher(a, email);
  await expect(a.getByRole("heading", { name: "Antes de continuar" })).toBeVisible();
  await foto(a, "aceite");
  await a.getByRole("checkbox").check();
  await a.getByRole("button", { name: "Continuar", exact: true }).click();
  await a.waitForURL("**/desafios");
  await sincronizar(a);
  await entrar(b, email);
  await b.waitForURL("**/inicio");
  await sincronizar(b);
  await b.goto("/desafios");
  await expect(b.getByRole("button", { name: "Criar desafio" })).toBeVisible();
  await b.waitForTimeout(2500);
  await expect(b).toHaveURL(/desafios$/);
});

test("trocar e-mail e senha: pede a senha, envia link e só muda depois de confirmado", async ({ page, request }) => {
  const antigo = novoEmail(), novoEndereco = novoEmail();
  await entrar(page, antigo, true);
  await chegou(page);
  await expect(page.getByText("Seu e-mail ainda não foi confirmado")).toBeVisible();
  await foto(page, "conta-dentro");
  await page.getByRole("button", { name: "Trocar senha" }).click();
  await expect(page.getByText("link para criar outra senha")).toBeVisible();
  await page.getByRole("button", { name: "Trocar e-mail" }).click();
  const janela = page.getByRole("dialog");
  await janela.getByLabel("Novo e-mail").fill(novoEndereco);
  await janela.getByLabel(/Sua senha/).fill("errada-errada-errada");
  await janela.getByRole("button", { name: "Enviar link" }).click();
  await expect(janela.getByRole("alert")).toHaveText("E-mail ou senha não conferem.");
  await janela.getByLabel(/Sua senha/).fill(SENHA);
  await janela.getByRole("button", { name: "Enviar link" }).click();
  await expect(page.getByText("Enviamos o link ao novo endereço")).toBeVisible();
  await expect(page.getByText(antigo)).toBeVisible();
  const { oobCodes } = await (await request.get("http://127.0.0.1:9099/emulator/v1/projects/demo-estudo/oobCodes")).json() as { oobCodes: { requestType: string; email: string; newEmail?: string; oobLink: string }[] };
  await request.get(oobCodes.find((o) => o.newEmail === novoEndereco)!.oobLink);
  const outro = await page.context().browser()!.newPage();
  await entrar(outro, novoEndereco);
  await outro.waitForURL("**/inicio");
});

test("o caderno sincroniza texto, revisão e desenho em outro aparelho", async ({ page, browser }) => {
  const email = novoEmail();
  await entrar(page, email, true);
  await chegou(page);
  await page.goto("/caderno");
  await page.getByText("+ Nova anotação").click();
  await page.getByLabel("Título da nota").fill("Resumo da aula");
  await page.getByLabel("Texto da nota").fill("Saldo de abertura");
  await page.getByText("Amanhã", { exact: true }).click();
  await page.getByText("Desenhar", { exact: true }).click();
  await page.getByText("Salvar desenho").click();
  await expect(page.getByAltText("Desenho.png")).toBeVisible();
  await sincronizar(page);
  const outro = await aparelho(browser);
  await entrar(outro, email);
  await chegou(outro);
  await outro.goto("/caderno");
  await outro.getByText("Resumo da aula").click();
  await expect(outro.getByLabel("Texto da nota")).toHaveValue("Saldo de abertura");
  await expect(outro.getByLabel("Data da revisão")).not.toHaveValue("");
  await expect(outro.getByAltText("Desenho.png")).toBeVisible();
});

test("recuperação mantém mensagem genérica e evita reenvio imediato", async ({ page }) => {
  const email = novoEmail();
  await page.goto("/entrar");
  await page.getByRole("button", { name: "Esqueci a senha" }).click();
  const enviar = page.getByRole("button", { name: "Enviar link" });
  await page.getByLabel("E-mail").fill(email);
  await enviar.click();
  await expect(page.getByText(/Se houver uma conta/)).toBeVisible();
  await page.getByLabel("E-mail").fill(email.toUpperCase());
  await enviar.click();
  await expect(page.getByRole("alert")).toContainText("Aguarde um minuto");
});
