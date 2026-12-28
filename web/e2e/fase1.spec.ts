import { readdirSync, readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

type Q = { id: string; tabelas: unknown[]; figuras: unknown[]; numero: number; gabarito: string; anulada: boolean };
const prova = (JSON.parse(readFileSync("../dados/questoes/2026.2.json", "utf8")).questoes as Q[]);
const pasta = process.env.CAPTURAS;

const sessao = (p: Page) => p.evaluate(() => {
  const k = Object.keys(localStorage).filter((x) => x.startsWith("sessao:"));
  return k.map((x) => JSON.parse(localStorage.getItem(x)!)).sort((a, b) => b.criadaEm - a.criadaEm)[0];
});
const semRolagemLateral = async (p: Page) =>
  expect(await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
const foto = async (p: Page, nome: string) => {
  await expect(p.locator("h1")).toBeAttached();
  await semRolagemLateral(p);
  if (!pasta) return;
  await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(1300);
  await p.screenshot({ path: `${pasta}/${test.info().project.name}-${nome}.png` });
};
const finalizar = async (p: Page) => {
  await p.getByRole("button", { name: "Finalizar e corrigir" }).last().click();
};

test.beforeEach(({ page }) => { page.on("pageerror", (e) => { throw e; }); });

test("página pública: responde uma questão real e vê a correção", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("radio")).toHaveCount(4);
  await foto(page, "publica");
  await page.getByRole("radio").first().check({ force: true });
  await page.getByRole("button", { name: "Conferir" }).click();
  await expect(page.locator(".alt.certa")).toHaveCount(1);
  await expect(page.locator("footer")).toContainText("sem vínculo com o CFC");
});

test("prova oficial: guarda respostas e tempo ao recarregar e corrige certo", async ({ page, isMobile }) => {
  await page.goto("/provas");
  await foto(page, "provas");
  await page.goto("/provas/2026.2");
  await foto(page, "prova");
  await page.getByRole("button", { name: "Começar prova" }).click();
  await expect(page.getByRole("timer")).toHaveText(/3:59|4:00/);
  await expect(page.getByRole("button", { name: "Pausar o tempo" })).toHaveCount(0);

  // Acerta as 10 primeiras, erra a 11ª e deixa o resto em branco.
  for (let i = 0; i < 11; i++) {
    const g = "ABCD".indexOf(prova[i].gabarito);
    await page.keyboard.press("abcd"[i < 10 ? g : (g + 1) % 4]);
    if (i === 3) await foto(page, "questao");
    await page.getByRole("button", { name: "Próxima" }).click();
  }
  await expect(page.getByRole("heading", { level: 1 })).toContainText("12 de 50");
  const antes = await sessao(page);
  await page.waitForTimeout(1500);
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("12 de 50");
  const depois = await sessao(page);
  expect(Object.values<{ letra: string | null }>(depois.respostas).filter((r) => r.letra).length).toBe(11);
  // Na prova o relógio não para: o prazo é o mesmo de antes de recarregar.
  expect(depois.cronometro).toEqual(antes.cronometro);

  if (isMobile) await page.getByRole("button", { name: "Mapa", exact: true }).click();
  await foto(page, "mapa");
  await finalizar(page);
  await expect(page.getByRole("dialog", { name: "Finalizar e corrigir?" })).toContainText("39 questões estão em branco");
  await page.getByRole("dialog", { name: "Finalizar e corrigir?" }).getByRole("button", { name: "Finalizar e corrigir" }).click();
  const nota = prova.filter((q, i) => q.anulada || i < 10).length;
  await expect(page.locator("tfoot .verde")).toHaveText(`Total ${nota}`);
  await expect(page.locator("tfoot .vermelho")).toHaveText(String(50 - nota));
  await foto(page, "resultado");
  await page.getByRole("button", { name: "Revisar erros" }).click();
  await expect(page.locator(".alt.certa, .correcao").first()).toBeVisible();
  await foto(page, "revisao");
  await page.getByRole("button", { name: "Ver original" }).click();
  await expect.poll(() => page.locator(".original").evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(100);
});

test("simulado completo: 50 questões, 4 horas, sem repetir e sem mostrar a disciplina", async ({ page }) => {
  await page.goto("/simulados/novo");
  await foto(page, "novo");
  await page.getByRole("button", { name: "Começar simulado completo" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("1 de 50");
  const s = await sessao(page);
  expect(new Set(s.ids).size).toBe(50);
  expect(s.real).toBe(true);
});

test("prova real: quando o tempo acaba, corrige sozinha", async ({ page }) => {
  await page.clock.install();
  await page.goto("/simulados/novo");
  await page.getByRole("button", { name: "Começar simulado completo" }).click();
  await expect(page.getByRole("timer")).toBeVisible();
  await page.clock.fastForward("03:31:00");
  await expect(page.getByText("Faltam 30 minutos.")).toBeVisible();
  await page.clock.fastForward("00:30:00");
  await expect(page).toHaveURL(/resultado$/);
});

test("rápido: confere na hora, pausa e termina", async ({ page }) => {
  await page.goto("/simulados/novo");
  await page.getByRole("button", { name: "5 questões", exact: true }).click();
  await page.getByRole("button", { name: "Pausar o tempo" }).click();
  await expect(page.getByRole("heading", { name: "Tempo pausado" })).toBeVisible();
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByRole("button", { name: "Calculadora e rascunho" }).click();
  for (const t of ["1", "2", "Multiplicar", "3", "Igual"]) await page.getByRole("dialog").getByRole("button", { name: t, exact: true }).click();
  await expect(page.locator("output")).toHaveText("36");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  for (let i = 0; i < 5; i++) {
    await page.keyboard.press("a");
    await page.getByText("Chute", { exact: true }).click();
    await page.getByRole("button", { name: "Conferir" }).click();
    await expect(page.locator(".correcao")).toBeVisible();
    if (i === 0) await foto(page, "conferida");
    await page.getByRole("button", { name: i < 4 ? "Próxima" : "Finalizar", exact: true }).click();
  }
  await page.getByRole("dialog").getByRole("button", { name: "Finalizar e corrigir" }).click();
  await expect(page.getByText("Chutes certos")).toBeVisible();
  await page.goto("/desempenho");
  await expect(page.getByRole("heading", { name: "Últimas provas e simulados" })).toBeVisible();
  await page.goto("/inicio");
  await expect(page.locator(".capa")).toContainText("5 de 10 questões");
  await foto(page, "inicio");
});

test("treino: recarregar não gasta o tempo parado", async ({ page }) => {
  await page.goto("/simulados/novo");
  await page.getByRole("button", { name: "10 questões", exact: true }).click();
  await expect(page.getByRole("radio")).toHaveCount(4);
  await page.keyboard.press("b");
  await expect(page.getByRole("radio").nth(1)).toBeChecked();
  await page.waitForTimeout(300);
  await page.goto("about:blank");
  await page.waitForTimeout(3000);
  await page.goBack();
  await expect(page.getByRole("radio").nth(1)).toBeChecked();
  await expect(page.getByRole("timer")).toHaveText(/47:5[7-9]|48:00/);
});

test("personalizado: respeita a disciplina e avisa quando não há questões", async ({ page }) => {
  await page.goto("/simulados/novo");
  await page.getByText("Do seu jeito").click();
  await page.getByRole("checkbox", { name: "Contabilidade de Custos" }).check();
  await page.getByText("Mais filtros").click();
  await page.getByLabel("Quais questões").selectOption("erradas");
  await expect(page.getByText("Nenhuma questão com esses filtros")).toBeVisible();
  await page.getByLabel("Quais questões").selectOption("todas");
  await foto(page, "personalizado");
  await page.getByRole("button", { name: "Começar com 10 questões" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("1 de 10");
  await expect(page.locator(".questao > .apoio").first()).toContainText("Custos");
});

test("tema escuro continua depois de recarregar", async ({ page }) => {
  await page.goto("/inicio");
  await page.getByRole("button", { name: "Trocar tema" }).click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-tema", "escuro");
  await foto(page, "inicio-escuro");
});

// Todas as questões com tabela, figura ou fórmula, em três partes para rodar ao mesmo tempo.
const visuais = readdirSync("../dados/questoes").flatMap((f) => JSON.parse(readFileSync(`../dados/questoes/${f}`, "utf8")).questoes as Q[])
  .filter((q) => q.tabelas.length || q.figuras.length || JSON.stringify(q).includes("\\\\(")).map((q) => q.id);
for (const parte of [0, 1, 2])
  test(`questões com tabela ou figura cabem na tela, parte ${parte + 1}`, async ({ page }) => {
    test.setTimeout(90_000);
    const ids = visuais.filter((_, i) => i % 3 === parte);
    await page.goto("/simulados/novo");
    await page.getByRole("button", { name: "5 questões", exact: true }).click();
    await expect(page.getByRole("timer")).toBeVisible();
    const s = await sessao(page);
    await page.goto("/inicio");
    await page.evaluate((x) => localStorage.setItem(`sessao:${x.id}`, JSON.stringify(x)), { ...s, ids, atual: 0 });
    await page.goto(`/simulado/${s.id}`);
    await expect(page.getByRole("timer")).toBeVisible();
    const largas = await page.evaluate(async (ids) => {
      const ruins: string[] = [];
      for (const id of ids) {
        const figuras = [...document.querySelectorAll<HTMLImageElement>(".figura")];
        await Promise.all(figuras.map((f) => f.decode().catch(() => ruins.push(`${id} figura`))));
        while (document.querySelector(".formula[aria-busy]")) await new Promise((r) => setTimeout(r, 20));
        document.getAnimations().forEach((a) => a.finish()); // mede a tela parada, não no meio do deslize
        const raiz = document.documentElement, q = document.querySelector(".questao")!;
        if (raiz.scrollWidth > raiz.clientWidth || q.scrollWidth > q.clientWidth) ruins.push(id);
        // Número de tabela tem de ficar em uma linha só.
        for (const c of q.querySelectorAll<HTMLElement>(".contabil .num"))
          if (!c.querySelector("br") && c.textContent) {
            const r = document.createRange(); r.selectNodeContents(c);
            if (new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size > 1) { ruins.push(`${id} número`); break; }
          }
        if (/\{\{|\*\*|<\/?(u|sup|sub)>/.test(q.textContent!)) ruins.push(`${id} marcação`);
        document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
        await new Promise((r) => setTimeout(r));
      }
      return ruins;
    }, ids);
    expect(largas).toEqual([]);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(`${ids.length} de ${ids.length}`);
  });
