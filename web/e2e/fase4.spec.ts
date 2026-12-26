import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

const pasta = process.env.CAPTURAS;
const foto = async (p: Page, nome: string) => {
  expect(await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), nome).toBe(0);
  if (!pasta) return;
  await p.evaluate(() => document.fonts.ready);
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
  await page.getByRole("link", { name: "Imprimir ou salvar em PDF" }).click();
  await expect(page.locator(".questao-impressa")).toHaveCount(5);
  const letras = (await page.locator(".respostas").last().locator("li span").allTextContents());
  for (let i = 0; i < 5; i++) {
    if (letras[i] === "Anulada") continue;
    const texto = await page.locator(".questao-impressa").nth(i).locator(".opcoes li").nth("ABCD".indexOf(letras[i])).locator("> div").innerText();
    const [edicao, q] = await page.evaluate(([s, k]) => { const x = JSON.parse(localStorage.getItem(`sessao:${s}`)!).ids[Number(k)]; return [x.slice(0, x.lastIndexOf("-")), x]; }, [id!, String(i)]);
    const oficial = JSON.parse(readFileSync(new URL(`../../dados/questoes/${edicao}.json`, import.meta.url), "utf8")).questoes.find((x: any) => x.id === q);
    const so = (t: string) => t.replace(/[^\p{L}\d]/gu, "").slice(0, 25);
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
