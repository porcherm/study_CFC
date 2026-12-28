import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

const pasta = process.env.CAPTURAS;
const foto = async (p: Page, nome: string) => {
  expect(await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), nome).toBe(0);
  if (!pasta) return;
  await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(1300);
  await p.screenshot({ path: `${pasta}/${test.info().project.name}-${nome}.png`, fullPage: true });
};
test.beforeEach(({ page }) => { page.on("pageerror", (e) => { throw e; }); });

test.describe("sem internet", () => {
  test.use({ serviceWorkers: "allow" });
  test("abre, responde uma prova nunca vista e guarda a resposta", async ({ page, context }) => {
    await page.goto("/conta");
    await expect(page.getByText("Pronto: o site já está guardado")).toBeVisible({ timeout: 20_000 });
    await context.setOffline(true);
    await page.goto("/provas/2013.1");
    await expect(page.getByText("Sem internet. Pode continuar")).toBeVisible();
    await page.getByRole("button", { name: "Começar prova" }).click();
    await expect(page.getByRole("radio")).toHaveCount(4);
    await page.keyboard.press("c");
    await page.reload();
    await expect(page.getByRole("radio").nth(2)).toBeChecked();
    await page.goto("/cartoes/revisar?baralho=custos");
    await expect(page.locator("h1")).toBeVisible();
    // Questão com fórmula e figura: o KaTeX e a imagem também saem do aparelho.
    await page.goto("/questao/2011.1-32");
    await expect(page.locator("img.figura").first()).toHaveJSProperty("complete", true);
    expect(await page.locator("img.figura").first().evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
    await context.setOffline(false);
    await expect(page.getByText("Sem internet. Pode continuar")).toHaveCount(0);
  });
});

test("impressão: questões, folha de respostas e gabarito em páginas separadas, no tema claro", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("tema", "escuro"));
  await page.goto("/provas/2024.2");
  await page.getByRole("link", { name: "Imprimir ou salvar em PDF" }).click();
  await expect(page.locator(".questao-impressa")).toHaveCount(50);
  await expect(page.locator(".formula[aria-busy]")).toHaveCount(0);
  const itens = page.locator(".respostas").last().locator("li");
  await expect(itens).toHaveCount(50);
  await expect(itens.nth(36)).toHaveText("37Anulada");
  await foto(page, "imprimir");
  await page.evaluate(() => { window.print = () => { dispatchEvent(new Event("beforeprint")); document.body.dataset.impresso = document.documentElement.dataset.tema; dispatchEvent(new Event("afterprint")); }; });
  await page.getByRole("button", { name: "Imprimir ou salvar em PDF" }).click();
  await expect(page.locator("body")).toHaveAttribute("data-impresso", "claro");
  await expect(page.locator("html")).toHaveAttribute("data-tema", "escuro");
  if (pasta) { await page.evaluate(() => { document.documentElement.dataset.tema = "claro"; }); await page.pdf({ path: `${pasta}/${test.info().project.name}-prova.pdf`, preferCSSPageSize: true, format: "A4" }); }
});

test("impressão: o gabarito do simulado segue a ordem em que as alternativas apareceram", async ({ page }) => {
  await page.goto("/simulados/novo");
  await page.getByRole("button", { name: "5 questões", exact: true }).click();
  await expect(page.getByRole("radio")).toHaveCount(4);
  if (test.info().project.name === "celular") await page.getByRole("button", { name: "Mapa" }).click();
  await page.getByRole("button", { name: "Finalizar e corrigir" }).last().click();
  await page.getByRole("dialog", { name: "Finalizar e corrigir?" }).getByRole("button", { name: "Finalizar e corrigir" }).click();
  await page.waitForURL(/resultado/);
  const id = page.url().split("/").at(-2);
  await page.getByText("Mais opções").click();
  await page.getByRole("link", { name: "Imprimir ou salvar em PDF" }).click();
  await expect(page.locator(".questao-impressa")).toHaveCount(5);
  const letras = (await page.locator(".respostas").last().locator("li span").allTextContents());
  for (let i = 0; i < 5; i++) {
    if (letras[i] === "Anulada") continue;
    const texto = await page.locator(".questao-impressa").nth(i).locator(".opcoes li").nth("ABCD".indexOf(letras[i])).locator("> div").innerText();
    const [edicao, q] = await page.evaluate(([s, k]) => { const x = JSON.parse(localStorage.getItem(`sessao:${s}`)!).ids[Number(k)]; return [x.slice(0, x.lastIndexOf("-")), x]; }, [id!, String(i)]);
    const oficial = JSON.parse(readFileSync(new URL(`../../dados/questoes/${edicao}.json`, import.meta.url), "utf8")).questoes.find((x: any) => x.id === q);
    const so = (t: string) => t.replace(/<\/?u>|[^\p{L}\d]/gu, "").slice(0, 25);
    if (!/[\\{$]/.test(oficial.alternativas[oficial.gabarito])) expect(so(texto), q).toBe(so(oficial.alternativas[oficial.gabarito]));
  }
});

test("lembretes: baixa a agenda com as datas e desliga o aviso do Início", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2027-01-10T10:00:00"));
  await page.goto("/inicio");
  await expect(page.getByText("Inscrições de 26/01/2027 a 25/02/2027.")).toBeVisible();
  await foto(page, "inicio-inscricao");
  await page.getByRole("link", { name: "Criar lembretes" }).click();
  await page.getByLabel("Hora de revisar").fill("07:30");
  const espera = page.waitForEvent("download");
  await page.getByRole("button", { name: "Baixar para a agenda" }).click();
  const ics = readFileSync(await (await espera).path(), "utf8");
  expect(ics).toContain("DTSTART;VALUE=DATE:20270314");
  expect(ics).toContain("DTSTART:20270110T073000");
  await page.getByText("Criar um por um").click();
  await foto(page, "conta-lembretes");
  await page.getByRole("checkbox", { name: /Avisar no Início/ }).uncheck();
  await page.goto("/inicio");
  await expect(page.getByRole("heading", { name: "Início" })).toBeVisible();
  await expect(page.getByText("Inscrições de 26/01/2027")).toHaveCount(0);
});

test("carteirinha: marca passos, escolhe o estado e lembra depois de recarregar", async ({ page }) => {
  await page.goto("/estudar");
  await page.getByRole("link", { name: /^Do exame à carteirinha/ }).click();
  await page.getByLabel("Seu estado").selectOption("RJ");
  await page.getByRole("checkbox", { name: /Certidão de Aprovação/ }).check();
  await page.reload();
  await expect(page.getByRole("checkbox", { name: /Certidão de Aprovação/ })).toBeChecked();
  await expect(page.getByRole("link", { name: "Site do CRC-RJ" })).toHaveAttribute("href", "https://www.crc.org.br/");
  await expect(page.getByText("1 de 11 passos feitos")).toBeVisible();
  await foto(page, "carteirinha");
});

test.describe("administração", () => {
  const baseURL = "http://localhost:5199";
  test.use({ baseURL, httpCredentials: { origin: baseURL, username: "admin", password: process.env.CFC_TEST_ADMIN! } });
  test("revisa a questão ao lado do original, com histórico, e responde a um relato", async ({ page }) => {
    // Os dois tamanhos rodam ao mesmo tempo sobre a mesma cópia: cada um mexe na sua questão.
    const celular = test.info().project.name === "celular", id = celular ? "2025.1-49" : "2024.2-38";
    await page.goto(`/questao/${id}`);
    await page.getByRole("radio").first().check({ force: true });
    await page.getByRole("button", { name: "Conferir" }).click();
    await page.getByRole("button", { name: "Reportar problema" }).click();
    await page.getByLabel("O que está errado").fill(`Conferir a conta da ${id}`);
    await page.getByRole("button", { name: "Enviar" }).click();
    await expect(page.getByText("Relato registrado")).toBeVisible();

    await page.goto("/admin");
    await expect(page.getByRole("heading", { name: "Administração" })).toBeVisible();
    await foto(page, "admin");
    await page.goto(`/admin?fila=todas&busca=${id}`);
    await page.getByRole("link", { name: new RegExp(`^${id}`) }).click();
    await expect(page.locator("img.original")).toHaveJSProperty("complete", true);
    expect(await page.locator("img.original").evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
    await foto(page, "admin-questao");
    await page.getByLabel("Gabarito").selectOption(celular ? "B" : "A");
    await page.getByLabel("Motivo da mudança").fill("Teste de troca");
    await page.getByRole("button", { name: "Salvar", exact: true }).click();
    await expect(page.getByText("Salvo, com o valor anterior no histórico.")).toBeVisible();
    await expect(page.locator(".lista li").first()).toContainText(celular ? "gabarito, de D para B. Teste de troca" : "gabarito, de B para A. Teste de troca");
    await page.getByRole("checkbox", { name: /Li e conferi/ }).check();
    await page.getByRole("button", { name: "Salvar comentário" }).click();
    await expect(page.getByText("Comentário salvo.")).toBeVisible();
    // Com o gabarito trocado, o comentário passa a divergir e entra na primeira fila.
    await page.goto("/admin");
    await expect(page.getByRole("link", { name: new RegExp(`^${id}`) })).toBeVisible();

    await page.goto("/admin?aba=relatos");
    const relato = page.locator("form.acao", { hasText: `Conferir a conta da ${id}` });
    await relato.getByLabel("O que foi feito").fill("Gabarito trocado");
    await relato.getByRole("button", { name: "Marcar como respondido" }).click();
    await expect(page.getByText("Relato respondido.")).toBeVisible();
    await expect(relato).toHaveCount(0);
  });

  test("pesos só salvam somando 50; datas e importação abrem", async ({ page }) => {
    await page.goto("/admin?aba=pesos");
    const campo = page.getByLabel("Contabilidade de Custos"), antes = await campo.inputValue();
    await campo.fill("49");
    await expect(page.getByRole("button", { name: "Salvar pesos" })).toBeDisabled();
    await campo.fill(antes);
    await page.getByRole("button", { name: "Salvar pesos" }).click();
    await expect(page.getByText("Pesos salvos.")).toBeVisible();
    await foto(page, "admin-pesos");
    await page.getByText("Datas", { exact: true }).click();
    await expect(page.getByLabel("Inscrição abre").first()).toHaveValue("2027-01-26");
    await foto(page, "admin-datas");
    await page.getByText("Importar", { exact: true }).click();
    await expect(page.getByRole("button", { name: "Buscar gabarito novo" })).toBeVisible();
    await foto(page, "admin-importar");
  });
});

test("o site publicado não tem a administração", async ({ page, request }) => {
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "Página não encontrada" })).toBeVisible();
  expect((await request.get("/admin/api/estado")).headers()["content-type"]).not.toContain("json");
});

test("proteções do navegador: script de fora é barrado e nenhuma tela esbarra na regra", async ({ page, request }) => {
  const h = (await request.get("/")).headers();
  expect(h["content-security-policy"]).toContain("script-src 'self' https://apis.google.com;");
  expect(h["x-frame-options"]).toBe("DENY");
  await page.addInitScript(() => { (window as unknown as { barrados: string[] }).barrados = []; document.addEventListener("securitypolicyviolation", (e) => (window as unknown as { barrados: string[] }).barrados.push(`${e.violatedDirective} ${e.blockedURI}`)); });
  const barrados = () => page.evaluate(() => (window as unknown as { barrados: string[] }).barrados);
  for (const u of ["/", "/questao/2011.1-32", "/provas/2024.2", "/biblioteca", "/desempenho", "/conta", "/privacidade", "/termos"]) {
    await page.goto(u);
    await foto(page, `csp${u.replaceAll("/", "-")}`);
    expect(await barrados(), u).toEqual([]);
  }
  await page.evaluate(() => { const s = document.createElement("script"); s.textContent = "window.invadiu = 1"; document.body.append(s); });
  expect(await page.evaluate(() => (window as unknown as { invadiu?: number }).invadiu)).toBeUndefined();
  expect(await barrados()).toHaveLength(1);
});
