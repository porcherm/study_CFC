import { test, expect, type Page } from "@playwright/test";
const clicar = (p: Page, name: string) => p.getByRole("button", { name, exact: true }).click();
const largura = async (p: Page) =>
  expect(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
test.beforeEach(({ page }) =>
  page.on("pageerror", (e) => {
    throw e;
  }),
);
test("menu e busca cabem em janelas estreitas e baixas", async ({ page }) => {
  await page.goto("/caderno");
  const busca = page.getByLabel("Buscar no caderno");
  await expect(busca).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const itens = page.getByRole("navigation", { name: "Principal" }).getByRole("link");
  await expect(itens).toHaveCount(6);
  for (const [width, height] of [[320, 568], [1024, 320], [1280, 360], [360, 740]]) {
    await page.setViewportSize({ width, height });
    await largura(page);
    for (const item of await itens.all()) await expect(item).toBeInViewport({ ratio: 1 });
    expect(await itens.first().evaluate((el) => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(12);
    expect(await busca.evaluate((el: HTMLInputElement) => {
      const estilo = getComputedStyle(el);
      const ctx = document.createElement("canvas").getContext("2d")!;
      ctx.font = getComputedStyle(el, "::placeholder").font || estilo.font;
      return ctx.measureText(el.placeholder).width <= el.clientWidth - parseFloat(estilo.paddingLeft) - parseFloat(estilo.paddingRight);
    })).toBe(true);
  }
});

test("escrita, cartão, revisão, impressão e recuperação", async ({ page: p }) => {
  await p.clock.setFixedTime(new Date("2027-02-01T12:00:00"));
  await p.goto("/caderno");
  await expect(p.locator(".miolo nav button").first()).toBeVisible();
  expect(
    await p.locator(".miolo nav button").evaluateAll((ns) => ns.every((n) => n.scrollWidth <= n.clientWidth + 1)),
  ).toBe(true);
  await clicar(p, "+ Nova anotação");
  await p.getByLabel("Título da nota").fill("Depreciação");
  const campo = p.getByLabel("Texto da nota");
  await campo.fill("**Valor residual** e $x^2$");
  await largura(p);
  await clicar(p, "Prévia");
  await expect(p.locator(".leitura-nota strong")).toHaveText("Valor residual");
  await expect(p.locator(".katex")).toHaveCount(1);
  await clicar(p, "Editar");
  await clicar(p, "Criar cartão");
  await p.getByLabel("Frente", { exact: true }).fill("Como calcular?");
  await clicar(p, "Salvar cartão");
  await expect(p.getByText("Cartão criado")).toBeVisible();
  await clicar(p, "Amanhã");
  await p.reload();
  await expect(campo).toHaveValue("**Valor residual** e $x^2$");
  await p.clock.setFixedTime(new Date("2027-02-02T12:00:00"));
  await p.goto("/inicio");
  await p.getByText("Revisar no caderno (1)").click();
  await clicar(p, "Continuar revisão →");
  await clicar(p, "Concluir revisão");
  await p.goto("/caderno");
  await p.getByLabel("Buscar no caderno").fill("depreciacao");
  await largura(p);
  await p.getByLabel("PDF", { exact: true }).check();
  await p.emulateMedia({ media: "print" });
  await expect(p.locator(".apostila h3")).toHaveText("Depreciação");
  await p.emulateMedia({ media: "screen" });
  await p.locator(".abrir-nota").click();
  await clicar(p, "Mover para lixeira");
  await p.getByRole("button", { name: /Lixeira 1/ }).click();
  await clicar(p, "Restaurar");
  await expect(p.locator(".abrir-nota")).toHaveCount(0);
});
test("notas antigas, grifo e comentário", async ({ page: p }) => {
  await p.goto("/caderno");
  await p.evaluate(() => {
    localStorage.setItem("estudo:notas", JSON.stringify({ "q:2026.2-37": "Nota existente" }));
    localStorage.setItem(
      "estudo:grifos",
      JSON.stringify({ "2026.2-37": [{ campo: "enunciado", ini: 0, texto: "teste" }] }),
    );
  });
  await p.reload();
  await p.getByText("Nota existente").click();
  await expect(p.getByLabel("Texto da nota")).toHaveValue("Nota existente");
  await p.getByText("Enunciado e resolução").click();
  await largura(p);
  await clicar(p, "← Meu Caderno");
  await p.getByRole("button", { name: /Grifos 1/ }).click();
  await p.locator(".abrir-nota").click();
  await p.getByLabel("Cor do grifo").selectOption("2");
  await p.getByLabel("Texto da nota").fill("Atenção");
  await clicar(p, "Transformar em anotação");
  await expect(p.getByLabel("Texto da nota")).toHaveValue("teste\nAtenção");
});
test("rascunho, desenho, modelo e histórico", async ({ page: p }) => {
  await p.goto("/caderno");
  await clicar(p, "+ Rascunho");
  await p.getByLabel("Inserir modelo").selectOption("Fórmula");
  await clicar(p, "Transformar em anotação");
  await clicar(p, "Desenhar");
  await p.locator("canvas").click();
  await clicar(p, "Salvar desenho");
  await expect(p.getByAltText("Desenho.png")).toBeVisible();
  await p.reload();
  await expect(p.getByAltText("Desenho.png")).toBeVisible();
  await p.getByLabel("Texto da nota").fill("Segunda versão");
  await clicar(p, "Fixar");
  p.once("dialog", (d) => d.accept());
  await p.getByLabel("Restaurar versão").selectOption("0");
  await expect(p.getByLabel("Texto da nota")).toHaveValue(/Variáveis/);
});

test("rascunho da calculadora continua no caderno", async ({ page: p }) => {
  await p.goto("/simulados/novo");
  await clicar(p, "5 questões");
  await clicar(p, "Calculadora e rascunho");
  await p.getByLabel("Rascunho", { exact: true }).fill("12 x 3 = 36");
  await clicar(p, "Salvar rascunho no caderno");
  await expect(p.getByText("Salvo no caderno")).toBeVisible();
  await p.goto("/caderno?f=Rascunhos");
  await p.locator(".abrir-nota").click();
  await expect(p.getByLabel("Texto da nota")).toHaveValue("12 x 3 = 36");
  await expect(p.getByRole("link", { name: /Refazer Questão/ })).toBeVisible();
});

test("formatação, filtro, anexo e conteúdo seguro", async ({ page: p }) => {
  await p.goto("/caderno");
  await clicar(p, "+ Nova anotação");
  await p.getByLabel("Etiquetas").fill("#contábil");
  const campo = p.getByLabel("Texto da nota");
  await campo.fill("Saldo");
  await campo.selectText();
  await clicar(p, "Negrito");
  await expect(campo).toHaveValue("**Saldo**");
  await campo.fill("**Saldo**\n\n- [x] Revisar\n\n<img src=x onerror=alert(1)><script>bad()</script>");
  await clicar(p, "Prévia");
  await expect(p.locator(".leitura-nota img, .leitura-nota script")).toHaveCount(0);
  await expect(p.locator(".leitura-nota strong")).toHaveText("Saldo");
  await p.getByRole("checkbox", { name: "Tarefa 1" }).uncheck();
  await clicar(p, "Editar");
  await expect(campo).toHaveValue(/- \[ \] Revisar/);
  await p
    .locator("input[type=file]")
    .setInputFiles({ name: "conta.txt", mimeType: "text/plain", buffer: Buffer.from("42") });
  await expect(p.getByText("conta.txt")).toBeVisible();
  await clicar(p, "← Meu Caderno");
  await p.getByLabel("Buscar no caderno").fill("contabil");
  await expect(p.locator(".abrir-nota")).toHaveCount(1);
  await p.getByLabel("Buscar no caderno").fill("inexistente");
  await expect(p.locator(".abrir-nota")).toHaveCount(0);
});
