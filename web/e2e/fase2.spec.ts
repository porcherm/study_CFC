import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

type Q = { id: string; gabarito: string };
const { questoes } = JSON.parse(readFileSync("../dados/questoes/2026.2.json", "utf8")) as { questoes: Q[] };
const gabarito = new Map(questoes.map((q) => [q.id, q.gabarito]));
const Q1 = "2026.2-37", pasta = process.env.CAPTURAS;

const foto = async (p: Page, nome: string) => {
  await expect(p.locator("h1")).toBeAttached();
  await expect(p.getByText("Carregando…")).toHaveCount(0);
  await expect(p.locator(".formula[aria-busy]")).toHaveCount(0);
  expect(await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), nome).toBe(0);
  if (!pasta) return;
  await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(1300);
  await p.screenshot({ path: `${pasta}/${test.info().project.name}-${nome}.png`, fullPage: true });
};
const guardado = (p: Page, nome: string) => p.evaluate((n) => JSON.parse(localStorage.getItem(`estudo:${n}`) ?? "null"), nome);
const responder = async (p: Page, id: string, certo: boolean) => {
  await p.goto(`/questao/${id}`);
  const i = "ABCD".indexOf(gabarito.get(id)!);
  await p.getByRole("radio").nth(certo ? i : (i + 1) % 4).check({ force: true });
  await p.getByRole("button", { name: "Conferir" }).click();
  await expect(p.locator(".correcao")).toBeVisible();
};
/** Congela a data, mas deixa a página funcionando. */
const dia = (p: Page, iso: string) => p.clock.setFixedTime(new Date(`${iso}T10:00:00`));

test.beforeEach(({ page }) => { page.on("pageerror", (e) => { throw e; }); });

test("um erro vira cartão e reaparece na data certa, no baralho e no caderno", async ({ page }) => {
  await dia(page, "2027-01-04");
  await responder(page, Q1, false);
  await page.getByText("Errei a conta").click();
  await page.getByRole("button", { name: "Criar cartão" }).click();
  await expect(page.getByRole("button", { name: "Cartão criado" })).toBeDisabled();
  await foto(page, "questao-unica");

  await page.goto("/erros");
  await expect(page.getByRole("heading", { name: "Errei a conta 1" })).toBeVisible();
  await expect(page.getByText("Volta em 05/01/2027")).toBeVisible();
  await page.goto("/inicio");
  await page.getByRole("link", { name: "Revisar 1 cartão" }).click();
  await expect(page.getByRole("button", { name: "Mostrar resposta" })).toBeVisible();
  // Aprendizado: volta ainda na mesma revisão e depois passa para dias.
  await page.keyboard.press("Space");
  await foto(page, "cartao-questao");
  await page.keyboard.press("3");
  await expect(page.getByRole("button", { name: "Mostrar resposta" })).toBeVisible();
  await page.keyboard.press("Space");
  await page.keyboard.press("3");
  await expect(page.getByRole("heading", { name: "Revisão terminada" })).toBeVisible();
  const { proxima } = (await guardado(page, "revisoes"))[`q-${Q1}`], volta = new Date(proxima);
  expect(proxima - +new Date("2027-01-04T10:00:00")).toBeGreaterThan(86_400_000);

  await page.clock.setFixedTime(new Date(+volta - 60_000));
  await page.goto("/cartoes");
  await expect(page.getByText("Nenhum cartão para agora")).toBeVisible();
  await page.clock.setFixedTime(new Date(+volta + 60_000));
  await page.goto("/cartoes");
  await expect(page.getByRole("link", { name: "Revisar 1 cartão" })).toBeVisible();

  // Caderno: 1 dia, 7 dias e fora depois do segundo acerto seguido.
  await dia(page, "2027-01-05");
  await page.goto("/erros");
  await page.getByRole("button", { name: "Revisar 1 erro" }).click();
  await expect(page.getByRole("radio")).toHaveCount(4);
  await page.keyboard.press("a");
  await responder(page, Q1, true);
  await page.goto("/erros");
  await expect(page.getByText("Volta em 12/01/2027")).toBeVisible();
  await dia(page, "2027-01-12");
  await responder(page, Q1, true);
  await page.goto("/erros");
  await expect(page.getByText("Nenhum erro para revisar.")).toBeVisible();
});

test("trilha: lê a aula, pratica o tema e o domínio aparece", async ({ page }) => {
  await page.goto("/estudar");
  await foto(page, "estudar");
  await page.getByRole("link", { name: /^Contabilidade Geral/ }).click();
  await foto(page, "trilha");
  await page.getByRole("link", { name: /^Estoques/ }).click();
  await expect(page.getByText("Texto gerado por IA")).toBeVisible();
  await foto(page, "tema");
  await page.getByRole("button", { name: "Marcar aula como lida" }).click();
  await expect(page.getByRole("combobox", { name: /^Estado de/ })).toHaveValue("estudando");
  await page.getByLabel("Anotações").fill("PEPS sai o mais antigo");
  await page.getByRole("button", { name: /^Praticar/ }).click();
  await expect(page.getByRole("radio")).toHaveCount(4);
  await page.keyboard.press("a");
  await page.getByRole("button", { name: "Conferir" }).click();
  await page.goBack();
  await expect(page.getByText(/% de 1$/)).toBeVisible();
  await expect(page.getByLabel("Anotações")).toHaveValue("PEPS sai o mais antigo");
  await page.goto("/estudar");
  await page.getByRole("searchbox").fill("mais antigo");
  await expect(page.getByText("1 tema", { exact: true })).toBeVisible();
});

test("edital: o estado escolhido fica e muda o percentual", async ({ page }) => {
  await page.goto("/edital");
  await expect(page.locator(".contagem b")).toHaveText("0%");
  await page.locator("summary").first().click();
  await foto(page, "edital");
  for (const i of [0, 1]) await page.getByRole("combobox").nth(i).selectOption("dominado");
  await page.reload();
  await expect(page.locator(".contagem b")).toHaveText("1%");
  await page.locator("summary").first().click();
  await expect(page.getByRole("combobox").first()).toHaveValue("dominado");
});

test("plano: monta, marca feito, não muda no mesmo dia e se ajusta ao dia perdido", async ({ page }) => {
  await dia(page, "2027-01-04");
  await page.goto("/plano");
  await expect(page.getByLabel("Data da prova")).toHaveValue("2027-03-14");
  await foto(page, "plano-vazio");
  // O tempo é igual todo dia, até a pessoa abrir o ajuste e marcar uma folga.
  await page.getByRole("radio", { name: "2 h" }).check({ force: true });
  await page.getByText("Ajustar cada dia").click();
  await expect(page.getByLabel("Quarta")).toHaveValue("120");
  await page.getByRole("radio", { name: "1 h" }).check({ force: true });
  await page.getByLabel("Domingo").selectOption("0");
  await expect(page.getByRole("status").filter({ hasText: "por semana" })).toHaveText("6 h por semana.");
  await expect(page.getByRole("radio", { name: "1 h" })).not.toBeChecked();
  await page.getByRole("button", { name: "Montar plano" }).click();
  const hoje = page.locator(".tarefa .registro b");
  await expect(hoje.first()).toBeVisible();
  await foto(page, "plano");
  const nomes = await hoje.allTextContents();
  await page.locator(".tarefa input").last().check();
  await page.reload();
  await expect(page.locator(".tarefa input").last()).toBeChecked();
  expect(await hoje.allTextContents()).toEqual(nomes);
  // Nada mais foi feito na segunda nem na terça: na quarta, os temas delas estão na frente da fila.
  const pendentes = [...nomes.slice(0, -1), ...await page.locator(".agenda").first().locator("li").first().getByRole("link").allTextContents()].filter((t) => t !== "Revisão");
  await dia(page, "2027-01-06");
  await page.reload();
  await expect(hoje.first()).toBeVisible();
  const quarta = await hoje.allTextContents();
  expect(quarta.some((t) => pendentes.includes(t)), `${quarta} / ${pendentes}`).toBe(true);
  await page.goto("/inicio");
  await expect(page.getByRole("heading", { name: "Hoje no seu plano" })).toBeVisible();
  await foto(page, "inicio-plano");
  // Reta final com simulado e revisão, e prova que já passou pede outra data.
  await dia(page, "2027-03-12");
  await page.goto("/plano");
  await expect(page.locator(".semana")).toContainText("Revisão");
  await dia(page, "2027-03-15");
  await page.goto("/plano");
  await expect(page.getByText("A data da sua prova já passou")).toBeVisible();
});

test("cartões: revisa um baralho pronto, cria lançamento, exporta e importa", async ({ page }) => {
  await page.goto("/cartoes");
  await foto(page, "cartoes");
  await page.getByRole("link", { name: /^Contabilidade de Custos/ }).click();
  await foto(page, "baralho");
  await page.getByRole("link", { name: /^Revisar/ }).click();
  await page.getByRole("button", { name: "Mostrar resposta" }).click();
  await foto(page, "cartao");
  await expect(page.getByRole("group", { name: "Como foi?" }).getByRole("button")).toHaveCount(4);
  await page.getByRole("button", { name: /^Fácil/ }).click();
  await expect(page.getByText("1 de 10 feitos")).toBeVisible();

  await page.goto("/cartoes");
  await page.getByRole("button", { name: "Criar cartão" }).click();
  await page.getByLabel("Tipo").selectOption("lancamento");
  await page.getByLabel("Fato").fill('Compra de estoque; "a prazo"');
  await page.getByLabel("Débito").fill("Estoques");
  await page.getByLabel("Crédito").fill("Fornecedores 1.000,00");
  await page.getByRole("dialog").getByRole("button", { name: "Criar cartão" }).click();
  await expect(page.getByRole("alert")).toContainText("escreva a conta e o valor");
  await page.getByLabel("Débito").fill("Estoques 1.000,00");
  await page.getByRole("dialog").getByRole("button", { name: "Criar cartão" }).click();
  const baixa = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exportar CSV" }).click();
  const csv = readFileSync(await (await baixa).path(), "utf8");
  expect(csv).toContain('"Compra de estoque; ""a prazo"""');
  // O mesmo arquivo não duplica; um novo entra.
  const mandar = (t: string) => page.getByLabel("Arquivo CSV").setInputFiles({ name: "a.csv", mimeType: "text/csv", buffer: Buffer.from(t) });
  await mandar(csv);
  await expect(page.getByText("0 cartões importados. 1 já existia.")).toBeVisible();
  await mandar("Frente nova;Verso novo;Do Anki\n");
  await expect(page.getByText("1 cartão importado.")).toBeVisible();
  await mandar("sem colunas");
  await expect(page.getByText("Não achei cartões nesse arquivo")).toBeVisible();
  await page.getByRole("link", { name: /^Meus cartões/ }).click();
  await page.getByRole("link", { name: /^Revisar/ }).click();
  await page.getByRole("button", { name: "Mostrar resposta" }).click();
  await expect(page.getByRole("table", { name: "Débito e crédito" })).toContainText("Fornecedores 1.000,00");
  await foto(page, "cartao-lancamento");
});

test("link compartilhado: outra pessoa recebe a mesma prova, na mesma ordem", async ({ page, browser, isMobile }) => {
  await page.goto("/simulados/novo");
  await page.getByRole("button", { name: "5 questões", exact: true }).click();
  const ler = async (p: Page) => {
    const telas: string[] = [];
    for (let i = 0; i < 5; i++) {
      await expect(p.getByRole("heading", { level: 1 })).toContainText(`${i + 1} de 5`);
      await expect(p.locator(".formula[aria-busy]")).toHaveCount(0);
      telas.push(await p.locator(".alternativas").innerText());
      if (i < 4) await p.keyboard.press("ArrowRight");
    }
    return telas;
  };
  const minha = await ler(page);
  await page.getByRole("button", { name: isMobile ? "Mapa" : "Finalizar e corrigir", exact: true }).last().click();
  if (isMobile) await page.getByRole("button", { name: "Finalizar e corrigir" }).last().click();
  await page.getByRole("dialog", { name: "Finalizar e corrigir?" }).getByRole("button", { name: "Finalizar e corrigir" }).click();
  await page.getByText("Mais opções").click();
  await page.getByRole("button", { name: "Compartilhar simulado" }).click();
  const link = await page.getByLabel("Link do simulado").inputValue();
  await foto(page, "resultado-link");
  const outro = await browser.newPage();
  await outro.goto(link);
  await outro.getByRole("button", { name: "Começar" }).click();
  expect(await ler(outro)).toEqual(minha);
  await outro.goto("/simulados/novo?q=nada&s=a&m=10");
  await expect(outro.getByRole("heading", { name: "Este link não funciona" })).toBeVisible();
  await outro.close();
});

test("busca, favoritas e grifo", async ({ page }) => {
  await responder(page, Q1, true);
  await page.getByRole("button", { name: "Favoritar" }).click();
  await page.goto("/questoes?so=favoritas");
  await expect(page.getByText("1 questão.", { exact: true })).toBeVisible();
  await page.goto("/questoes");
  await foto(page, "questoes");
  await page.getByRole("searchbox").fill("ponto de equilibrio");
  await expect(page.locator(".contador")).toHaveText(/^\d+ questões\.$/);
  expect(Number((await page.locator(".contador").innerText()).split(" ")[0])).toBeLessThan(200);
  await page.getByRole("listitem").first().getByRole("link").click();
  await expect(page.getByRole("button", { name: "Conferir" })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("searchbox")).toHaveValue("ponto de equilibrio");

  await page.goto(`/questao/${Q1}`);
  const selecionar = () => page.locator(".enunciado p").first().evaluate((p) => {
    const r = document.createRange(); r.setStart(p.firstChild!, 0); r.setEnd(p.firstChild!, 12);
    getSelection()!.removeAllRanges(); getSelection()!.addRange(r);
  });
  const pintados = () => page.evaluate(() => (CSS.highlights.get("grifo") as Highlight | undefined)?.size ?? 0);
  await selecionar();
  await page.getByRole("button", { name: "Grifar" }).click();
  await expect.poll(pintados).toBe(1);
  await page.reload();
  await expect.poll(pintados).toBe(1);
  await foto(page, "grifo");
  await selecionar();
  await page.getByRole("button", { name: "Tirar grifo" }).click();
  await expect.poll(pintados).toBe(0);
});

test("calculadora financeira acha a parcela", async ({ page }) => {
  await page.goto("/simulados/novo");
  await page.getByText("Adaptativo", { exact: false }).first().click();
  await page.getByRole("button", { name: "10 questões adaptativas" }).click();
  await page.getByRole("button", { name: "Calculadora e rascunho" }).or(page.locator(".painel")).first().click();
  const area = page.getByText("Financeira", { exact: true }).last();
  await area.click();
  await page.getByLabel("Períodos (n)", { exact: true }).last().fill("12");
  await page.getByLabel("Taxa por período, em % (i)", { exact: true }).last().fill("1");
  await page.getByLabel("Valor presente (PV)", { exact: true }).last().fill("1.000,00");
  await page.getByRole("button", { name: /^Calcular Parcela/ }).last().click();
  await expect(page.getByLabel(/^Parcela/).last()).toHaveValue("−88,85");
  await foto(page, "financeira");
});

test("desempenho, biblioteca e cópia de segurança", async ({ page }) => {
  await page.goto("/desempenho");
  await expect(page.getByText("Seu desempenho aparece aqui")).toBeVisible();
  // Histórico montado com questões reais: 6 provas com notas conhecidas.
  await page.evaluate(({ ids, gab }) => {
    [18, 22, 21, 26, 29, 33].forEach((nota, k) => {
      const em = Date.now() - (6 - k) * 6 * 86_400_000, id = `t${k}`;
      const minhas = ids.map((q) => q.replace("2026.2", ["2024.1", "2024.2", "2025.1", "2025.2", "2026.1", "2026.2"][k]));
      localStorage.setItem(`sessao:${id}`, JSON.stringify({
        id, modo: "cfc", titulo: `Simulado ${k + 1}`, real: true, avisos: [], ids: minhas, riscadas: {}, marcadas: [], conferidas: [], atual: 0, rascunho: "",
        respostas: Object.fromEntries(minhas.map((q, i) => [q, { letra: "A", em, segundos: 120 + i }])), cronometro: { limite: 1, iniciadoEm: em, pausado: 0, pausadoEm: null, permitePausa: false }, finalizadaEm: em,
        resultado: { nota, total: 50, minimo: 25, saldo: nota - 25, aprovado: nota >= 25, segundos: 7000, chutes: 0, acertosPorChute: 0, porDisciplina: {}, situacao: Object.fromEntries(minhas.map((q, i) => [q, (i * 7) % 50 < nota ? "certa" : "errada"])) },
      }));
    });
    void gab;
  }, { ids: questoes.map((q) => q.id), gab: 0 });
  await page.reload();
  await expect(page.getByRole("heading", { name: /^De \d+ a \d+ pontos/ })).toBeVisible();
  await expect(page.getByText("Estimativa, não garantia.")).toBeVisible();
  await expect(page.locator(".ponto")).toHaveCount(6);
  await page.locator(".ponto").nth(2).focus();
  await foto(page, "desempenho");
  const numero = (n: string) => page.locator(".numeros > div").filter({ hasText: n }).locator("dd");
  await expect(numero("Respondidas")).toHaveText("50");
  await page.getByText("30 dias", { exact: true }).click();
  await expect(numero("Respondidas")).toHaveText("200");
  await page.getByText("Tudo", { exact: true }).click();
  await expect(numero("Respondidas")).toHaveText("300");
  await expect(numero("Acerto")).toHaveText("50%");
  await page.getByText("Ver em tabela").click();
  await expect(page.locator(".evolucao tbody tr")).toHaveCount(6);
  await page.getByRole("button", { name: "Trocar tema" }).click();
  await foto(page, "desempenho-escuro");

  await page.goto("/conta");
  await foto(page, "conta");
  const baixa = page.waitForEvent("download");
  await page.getByRole("button", { name: "Baixar cópia" }).click();
  const copia = readFileSync(await (await baixa).path(), "utf8");
  await page.getByRole("button", { name: "Apagar meus dados" }).click();
  await page.getByRole("button", { name: "Apagar tudo", exact: true }).click();
  await expect(page).toHaveURL(/inicio$/);
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => /^(sessao|estudo):/.test(k)).length)).toBe(0);
  await page.goto("/conta");
  const mandar = (t: string) => page.getByLabel("Arquivo da cópia").setInputFiles({ name: "c.json", mimeType: "application/json", buffer: Buffer.from(t) });
  await mandar('{"formato":"outro"}');
  await page.getByRole("button", { name: "Restaurar", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("não é uma cópia deste site");
  await mandar(copia);
  await page.getByRole("button", { name: "Restaurar", exact: true }).click();
  await expect(page).toHaveURL(/inicio$/);
  await page.goto("/desempenho");
  await expect(page.locator(".ponto")).toHaveCount(6);

  await page.goto("/biblioteca");
  await page.getByRole("searchbox").fill("margem de contribuicao");
  await expect(page.locator(".verbetes > div").first()).toBeVisible();
  await foto(page, "biblioteca");
  await page.getByText("Normas", { exact: true }).click();
  await page.getByRole("searchbox").fill("estoques");
  await expect(page.getByRole("link", { name: /NBC TG 16/ })).toHaveAttribute("href", /cfc\.org\.br/);
});

test("todas as telas cabem no celular, também no tema escuro", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("tema", "escuro"));
  for (const [nome, url] of Object.entries({ inicio: "/inicio", desafios: "/desafios", estudar: "/estudar", tema: "/estudar/custos", edital: "/edital", plano: "/plano", erros: "/erros", cartoes: "/cartoes", questoes: "/questoes", biblioteca: "/biblioteca", conta: "/conta", novo: "/simulados/novo" })) {
    await page.goto(url);
    await foto(page, `escuro-${nome}`);
  }
});

// Toda aula cabe na largura da tela. Em partes, para rodarem ao mesmo tempo.
for (const parte of [0, 1, 2]) test(`toda aula cabe na tela, parte ${parte + 1}`, async ({ page }) => {
  await page.goto("/estudar");
  await expect(page.locator("h1")).toBeVisible();
  const temas: { slug: string; disciplina: string; aula: boolean }[] = await page.evaluate(async () => (await (await fetch("/conteudo/indice.json")).json()).temas);
  for (const t of temas.filter((x) => x.aula).filter((_, i) => i % 3 === parte)) {
    await page.evaluate((u) => { history.pushState({}, "", u); dispatchEvent(new PopStateEvent("popstate")); }, `/estudar/${t.disciplina}/${t.slug}`);
    await expect(page.locator("article.aula")).toBeVisible();
    await expect(page.locator(".formula[aria-busy]")).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), t.slug).toBe(0);
  }
});

test("correções da auditoria: filtro dos erros, dia da prova, aviso de IA e tela que não carregou", async ({ page }) => {
  await responder(page, Q1, false);
  await page.goto("/simulados/novo");
  await page.getByText("Do seu jeito").click();
  await page.getByText("Mais filtros").click();
  await page.getByLabel("Quais questões").selectOption("erradas");
  await expect(page.locator(".contador")).toHaveText(/^1 questão disponível/);
  await page.getByRole("button", { name: "Começar com 1 questão" }).click();
  await expect(page.getByRole("radio")).toHaveCount(4);
  const pedido = await page.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => k.startsWith("sessao:"))!)!).pedido);
  expect(pedido.somente ?? pedido.evitar).toBeUndefined();
  await page.goto("/cartoes/revisar?baralho=custos");
  await expect(page.getByText("Texto gerado por IA")).toBeVisible();
  await dia(page, "2027-01-04");
  await page.goto("/plano");
  await page.getByRole("button", { name: "Montar plano" }).click();
  await expect(page.locator(".tarefa").first()).toBeVisible();
  await dia(page, "2027-03-14");
  await page.goto("/plano");
  await expect(page.getByText("Sua prova é hoje.")).toBeVisible();
  // A rede cai ao abrir uma tela ainda não baixada; ao voltar, "Tentar de novo" resolve.
  await page.route(/assets\/Desempenho/, (r) => r.abort());
  await page.getByRole("link", { name: "Desempenho" }).click();
  await expect(page.getByRole("button", { name: "Tentar de novo" })).toBeVisible();
  await page.unroute(/assets\/Desempenho/);
  await page.getByRole("button", { name: "Tentar de novo" }).click();
  await expect(page.getByRole("heading", { name: "Desempenho", level: 1 })).toBeVisible();
});

test("primeira visita: da questão ao plano em três respostas, com nivelamento", async ({ page, isMobile }) => {
  await dia(page, "2027-01-04");
  await page.goto("/");
  await page.getByRole("radio").first().check({ force: true });
  await page.getByRole("button", { name: "Conferir" }).click();
  await page.getByRole("link", { name: "Montar meu plano" }).click();
  await expect(page.getByLabel("Quando é sua prova?")).toHaveValue("2027-03-14");
  await foto(page, "comecar");
  await page.getByText("2 h", { exact: true }).click();
  await page.getByText("Revisando", { exact: true }).click();
  await page.getByRole("button", { name: "Montar meu plano" }).click();
  await expect(page.getByRole("heading", { name: "Seu plano está pronto" })).toBeVisible();
  await foto(page, "comecar-pronto");
  expect((await guardado(page, "plano")).atual).toMatchObject({ prova: "2027-03-14", minutos: Array(7).fill(120), hoje: null });
  await page.getByRole("button", { name: "Fazer o nivelamento" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("1 de 10");
  await page.goto("/inicio");
  await expect(page.getByRole("heading", { name: "Nivelamento" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Hoje no seu plano" })).toBeVisible();
  await page.getByRole("link", { name: "Continuar simulado" }).click();
  if (isMobile) await page.getByRole("button", { name: "Mapa", exact: true }).click();
  await page.getByRole("button", { name: "Finalizar e corrigir" }).last().click();
  await page.getByRole("dialog", { name: "Finalizar e corrigir?" }).getByRole("button", { name: "Finalizar e corrigir" }).click();
  await expect(page.getByText("Este é o seu ponto de partida")).toBeVisible();
  await expect(page.getByText("Abaixo do mínimo")).toHaveCount(0);
  await foto(page, "nivelamento");
  await page.getByRole("link", { name: "Ver o que estudar hoje" }).click();
  await expect(page).toHaveURL(/inicio$/);
});

test("primeira visita: pular leva ao Início e o questionário não insiste", async ({ page }) => {
  await page.goto("/inicio");
  await foto(page, "inicio-novo");
  await page.getByRole("link", { name: "Montar meu plano" }).click();
  await page.getByRole("button", { name: "Pular" }).click();
  await expect(page).toHaveURL(/inicio$/);
  await expect(page.getByRole("link", { name: "Montar simulado" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Montar meu plano" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Montar plano de estudos" })).toBeVisible();
  await foto(page, "inicio-pulou");
});

test("depois do erro, treina outras questões do mesmo tema", async ({ page, isMobile }) => {
  const { questoes: banco } = JSON.parse(readFileSync("public/conteudo/indice.json", "utf8")) as { questoes: { id: string; tema: string }[] };
  const tema = new Map(banco.map((q) => [q.id, q.tema]));
  await responder(page, Q1, true);
  await expect(page.getByRole("heading", { name: "Treine com questões parecidas" })).toHaveCount(0);
  await responder(page, Q1, false);
  await foto(page, "parecidas-questao");
  await page.getByRole("button", { name: "Treinar 5 parecidas" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("1 de 5");
  const { ids } = await page.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => k.startsWith("sessao:"))!)!)) as { ids: string[] };
  expect(ids).not.toContain(Q1);
  expect(new Set(ids.map((id) => tema.get(id)))).toEqual(new Set([tema.get(Q1)]));
  // No meio do treino não há convite para sair dele; no resultado, sim.
  await page.getByRole("radio").first().check({ force: true });
  await page.getByRole("button", { name: "Conferir" }).click();
  await expect(page.locator(".correcao")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Treinar/ })).toHaveCount(0);
  if (isMobile) await page.getByRole("button", { name: "Mapa", exact: true }).click();
  await page.getByRole("button", { name: "Finalizar e corrigir" }).last().click();
  await page.getByRole("dialog", { name: "Finalizar e corrigir?" }).getByRole("button", { name: "Finalizar e corrigir" }).click();
  await expect(page.getByRole("button", { name: /^Treinar \d+ parecidas?$/ })).toBeVisible();
  await foto(page, "parecidas-resultado");
  await page.goto("/erros");
  await page.getByRole("button", { name: /^Treinar \d+ parecidas?$/ }).click();
  await expect(page.getByRole("radio")).toHaveCount(4);
});

test("desafio da semana: cria, pratica, conta e conclui", async ({ page }) => {
  await dia(page, "2027-01-06");
  await page.goto("/estudar");
  await page.getByRole("link", { name: /^Desafios da semana/ }).click();
  await page.getByLabel("Disciplina").selectOption("setor-publico");
  await expect(page.getByRole("radio")).toHaveCount(1);
  await page.getByLabel("Disciplina").selectOption("custos");
  await page.getByText("20", { exact: true }).click();
  await page.getByRole("button", { name: "Criar desafio" }).click();
  const desafio = page.getByRole("region", { name: "Contabilidade de Custos" });
  await expect(desafio).toContainText("0 de 20");
  await expect(desafio).toContainText("Você tem hoje e mais 4 dias.");
  await foto(page, "desafios");
  await desafio.getByRole("button", { name: "Praticar 10" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("1 de 10");
  const { custos } = await page.evaluate(async () => {
    const i = await (await fetch("/conteudo/indice.json")).json();
    return { custos: i.questoes.filter((q: { disciplina: string }) => q.disciplina === "custos").map((q: { id: string }) => q.id) };
  });
  // Faltava uma nesta semana e havia outra na passada.
  const quando = +new Date("2027-01-05T10:00:00");
  await page.evaluate(([ids, t]) => localStorage.setItem("estudo:avulsas", JSON.stringify({ lista: [...(ids as string[]).slice(0, 19).map((id) => ({ id, em: t, certa: true })), { id: (ids as string[])[30], em: (t as number) - 5 * 86_400_000, certa: true }] })), [custos, quando] as const);
  await page.goto("/inicio");
  await expect(page.getByRole("link", { name: /Contabilidade de Custos/ })).toContainText("19 de 20");
  await foto(page, "inicio-desafio");
  await page.evaluate(([id, t]) => { const a = JSON.parse(localStorage.getItem("estudo:avulsas")!); a.lista.push({ id, em: t, certa: false }); localStorage.setItem("estudo:avulsas", JSON.stringify(a)); }, [custos[40], quando] as const);
  await page.goto("/desafios");
  await expect(desafio).toContainText("Desafio concluído");
  await dia(page, "2027-01-11");
  await page.goto("/desafios");
  await expect(page.getByRole("heading", { name: "Crie o desafio desta semana" })).toBeVisible();
  await expect(page.getByText("Semana de 04/01/2027. Concluído")).toBeVisible();
  await foto(page, "desafios-antigos");
});
