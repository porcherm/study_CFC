import { expect, test, type Page } from "@playwright/test";

const pasta = process.env.CAPTURAS;
const foto = async (p: Page, nome: string) => {
  expect(await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), nome).toBe(0);
  if (!pasta) return;
  await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(1300);
  await p.waitForTimeout(250);
  await p.screenshot({ path: `${pasta}/${test.info().project.name}-${nome}.png`, fullPage: true });
};
const lancar = async (p: Page, conta: string, lado: string, valor: string) => {
  await p.getByRole("combobox", { name: "Conta" }).selectOption(conta);
  await p.getByText(lado, { exact: true }).last().click();
  await p.getByLabel("Valor", { exact: true }).fill(valor);
  await p.getByRole("button", { name: "Lançar" }).click();
};
const valores = (t: string) => [...t.matchAll(/R\$\s([\d.]+,\d\d)/g)].map((m) => m[1]);
const dividir = (v: string, n: number) => (Number(v.replace(/[.,]/g, "")) / n / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2 });

test.beforeEach(({ page }) => { page.on("pageerror", (e) => { throw e; }); });

test("razonetes: lança os fatos, erra, corrige e os saldos conferem", async ({ page }) => {
  await page.goto("/estudar");
  await page.getByRole("link", { name: /^Treino prático/ }).click();
  await foto(page, "treinos");
  await page.getByRole("link", { name: /^Razonetes/ }).click();
  await page.locator(".fatos li").first().waitFor();
  const fatos = await page.locator(".fatos li").allTextContents(), v = fatos.map((f) => valores(f)[0]);
  await lancar(page, "Caixa", "Débito", v[0]);
  await page.getByRole("button", { name: "Conferir saldos" }).click();
  await expect(page.getByText("Há saldos para corrigir")).toBeVisible();
  await foto(page, "razonete-erro");
  await page.getByRole("button", { name: "Corrigir" }).click();
  await lancar(page, "Capital social", "Crédito", v[0]);
  await lancar(page, "Estoques", "Débito", v[1]); await lancar(page, "Fornecedores", "Crédito", v[1]);
  await lancar(page, "Caixa", "Débito", v[2]); await lancar(page, "Receita de vendas", "Crédito", v[2]);
  await lancar(page, "Custo das mercadorias vendidas", "Débito", dividir(v[2], 2)); await lancar(page, "Estoques", "Crédito", dividir(v[2], 2));
  for (const i of [3, 4]) {
    const [d, c] = fatos[i].startsWith("Empréstimo") ? ["Bancos", "Empréstimos de curto prazo"] : fatos[i].includes("salários") ? ["Despesa de salários", "Salários a pagar"]
      : fatos[i].startsWith("Cliente") ? ["Caixa", "Adiantamento de clientes"] : fatos[i].includes("energia") ? ["Despesa de energia", "Contas a pagar"] : ["Despesa de aluguel", "Caixa"];
    await lancar(page, d, "Débito", v[i]); await lancar(page, c, "Crédito", v[i]);
  }
  await expect(page.getByText("Os dois lados fecham.")).toBeVisible();
  await page.getByRole("button", { name: "Conferir saldos" }).click();
  await expect(page.getByText("Todos os saldos estão certos")).toBeVisible();
  await foto(page, "razonete");
});

test("lançamentos: recusa valor inválido, mostra o certo e o efeito", async ({ page }) => {
  await page.goto("/treino/lancamentos");
  await page.getByRole("button", { name: "Lançar" }).click();
  await expect(page.getByRole("alert")).toHaveText("Escolha a conta.");
  await lancar(page, "Veículos", "Crédito", "0");
  await expect(page.getByRole("alert")).toContainText("maior que zero");
  await lancar(page, "Veículos", "Crédito", "1,00");
  await page.getByRole("button", { name: "Conferir" }).click();
  await expect(page.getByText("O lançamento certo é este:")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Efeito no patrimônio" })).toBeVisible();
  await foto(page, "lancamentos");
});

const GRUPO: Record<string, string> = {
  "Bancos": "Ativo circulante", "Clientes": "Ativo circulante", "Estoques": "Ativo circulante", "Seguros a apropriar": "Ativo circulante", "Adiantamento a fornecedores": "Ativo circulante",
  "Veículos": "Ativo não circulante", "Depreciação acumulada": "Ativo não circulante", "Fornecedores": "Passivo circulante", "Salários a pagar": "Passivo circulante", "Adiantamento de clientes": "Passivo circulante",
  "Dividendos a pagar": "Passivo circulante", "Financiamentos de longo prazo": "Passivo não circulante", "Capital social": "Patrimônio líquido", "Reservas de lucros": "Patrimônio líquido",
};
test("balancete: toca ou arrasta as contas e fecha o balanço", async ({ page, isMobile }) => {
  await page.goto("/treino/balancete");
  await expect(page.locator(".conta").first()).toBeVisible();
  await foto(page, "balancete-inicio");
  const linhas = await page.locator(".conta").evaluateAll((bs) => bs.map((b) => [b.querySelector("span")!.textContent!, b.querySelector("b")!.textContent!]));
  let ativo = 0, lucro = 0;
  for (const [i, [c, s]] of linhas.entries()) {
    const g = GRUPO[c] ?? "Resultado (DRE)", v = Number(s.replace(/\D/g, "")) * (s.endsWith("D") ? 1 : -1);
    if (g.startsWith("Ativo")) ativo += v; if (g.startsWith("Resultado")) lucro -= v;
    const conta = page.locator(".conta", { has: page.getByText(c, { exact: true }) });
    if (!isMobile && i === 0) await conta.dragTo(page.locator(".grupos section").filter({ hasText: g }).first(), { steps: 5 });
    else { await conta.click(); if (i === 1) await foto(page, "balancete-escolhida"); await page.getByRole("button", { name: `Pôr em ${g}`, exact: true }).click(); }
  }
  const br = (c: number) => (c / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2 });
  await page.getByLabel("Resultado do período").fill(br(lucro));
  await page.getByLabel("Total do ativo").fill(br(ativo));
  await page.getByLabel("Total do passivo e do patrimônio líquido").fill("1,00");
  await page.getByRole("button", { name: "Conferir" }).click();
  await expect(page.getByText("Todas as contas no grupo certo")).toBeVisible();
  await expect(page.getByText("Certo", { exact: true })).toHaveCount(2);
  await expect(page.getByText(`Era ${br(ativo)}`)).toBeVisible();
  await foto(page, "balancete");
});

test("estoques: preenche linha por linha nos dois métodos", async ({ page }) => {
  await page.goto("/treino/estoques");
  const [q, u] = /de (\d+) un\. a R\$ ([\d.,]+)/.exec(await page.locator("h2").innerText())!.slice(1), saldo = (Number(q) * Number(u.replace(/\D/g, "")) / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2 });
  await page.getByLabel("Saldo em estoque").first().fill(saldo);
  await page.getByRole("button", { name: "Conferir linha" }).click();
  await expect(page.getByText("Certo", { exact: true })).toHaveCount(1);
  await expect(page.getByText(`Era ${saldo}`)).toBeVisible();
  for (let i = 1; i < 5; i++) { await page.getByRole("button", { name: "Próxima linha" }).click(); await page.getByRole("button", { name: "Conferir linha" }).click(); }
  await expect(page.locator(".estoque tbody tr")).toHaveCount(5);
  await expect(page.getByRole("button", { name: "Próxima linha" })).toHaveCount(0);
  await foto(page, "estoques");
});

test("custo-volume-lucro e amortização respondem na hora", async ({ page }) => {
  await page.goto("/treino/cvl");
  await expect(page.getByRole("heading", { name: "Equilíbrio em 2.000 un." })).toBeVisible();
  await foto(page, "cvl");
  await page.getByLabel(/^Preço de venda/).fill("3000");
  await expect(page.getByText("Não há ponto de equilíbrio")).toBeVisible();
  await page.goto("/treino/amortizacao");
  await expect(page.locator(".contabil tbody tr")).toHaveCount(12);
  await expect(page.locator(".contabil tbody tr").first()).toContainText("888,49");
  await foto(page, "amortizacao");
  await page.getByText("SAC", { exact: true }).click();
  await expect(page.locator(".contabil tbody tr").last()).toContainText("0,00");
  await page.getByLabel("Meses").fill("400");
  await expect(page.getByRole("alert")).toContainText("prazo de 1 a 360");
  await page.goto("/treino/nada");
  await expect(page.getByRole("heading", { name: "Treino não encontrado" })).toBeVisible();
});

const comentario = (p: Page) => p.locator(".comentario");
test("comentário: aparece só depois de corrigir, com selo, contas e norma; o que diverge fica retido", async ({ page }) => {
  await page.goto("/questao/2024.1-23");
  await page.getByRole("radio").first().check({ force: true });
  await expect(comentario(page)).toHaveCount(0);
  await page.getByRole("button", { name: "Conferir" }).click();
  await expect(comentario(page)).toContainText("Comentário gerado por IA, não oficial");
  await expect(comentario(page)).toContainText("Por que a B está certa.");
  await expect(comentario(page).locator("li b")).toHaveText(["A", "C", "D"]);
  await expect(comentario(page).getByRole("link", { name: "NBC TG 01" })).toHaveAttribute("href", /cfc\.org\.br/);
  await foto(page, "comentario");
  // Nenhuma questão real diverge do gabarito: a divergência é simulada no arquivo da prova.
  await page.route("**/conteudo/provas/2024.2.json", async (rota) => {
    const resposta = await rota.fetch(), prova: { id: string; comentario?: object; revisar_comentario?: true }[] = await resposta.json();
    const q = prova.find((x) => x.id === "2024.2-38")!;
    delete q.comentario; q.revisar_comentario = true;
    await rota.fulfill({ response: resposta, json: prova });
  });
  for (const [id, aviso] of [["2024.2-38", true], ["2024.2-37", false]] as const) {
    await page.goto(`/questao/${id}`);
    await page.getByRole("radio").first().check({ force: true });
    await page.getByRole("button", { name: "Conferir" }).click();
    await expect(page.locator(".correcao")).toBeVisible();
    await expect(comentario(page)).toHaveCount(0);
    await expect(page.getByText("está em revisão")).toHaveCount(aviso ? 1 : 0);
  }
});

test("comentário: no treino, as letras acompanham a ordem da tela", async ({ page }) => {
  await page.goto("/simulados/novo");
  await page.getByText("Do seu jeito").click();
  await page.getByText("Mais filtros").click();
  await page.getByLabel("Provas a partir de").selectOption("2024");
  await page.getByRole("button", { name: "Começar com 10 questões" }).click();
  let vistos = 0;
  for (let n = 1; n <= 8; n++) {
    await expect(page.getByRole("heading", { level: 1 })).toContainText(`${n} de 10`);
    await page.keyboard.press("a");
    await page.getByRole("button", { name: "Conferir" }).click();
    await expect(page.locator(".correcao")).toBeVisible();
    if (await comentario(page).count()) {
      const certa = await page.locator(".alt.certa .letra").innerText();
      await expect(comentario(page)).toContainText(`Por que a ${certa} está certa.`);
      await expect(comentario(page).locator("li b")).toHaveText([..."ABCD"].filter((l) => l !== certa));
      vistos++;
    }
    await page.getByRole("button", { name: "Próxima" }).click();
  }
  expect(vistos).toBeGreaterThan(3);
});
