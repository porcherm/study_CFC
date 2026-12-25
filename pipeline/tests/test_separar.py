"""Separação em questões e alternativas, com PDFs pequenos que repetem as armadilhas das provas reais."""

import pytest

from provas import bancas, digital, separar
from provas.extrair import Linha
from provas.tabelas import Tabela


ASSUNTOS = "estoque receita passivo caixa ágio lucro frete salário imposto capital".split()


def questao(n, y, x=43, letras="(A) (B) (C) (D)"):
    """O texto muda de uma questão para outra: linha igual em todas as páginas seria cabeçalho."""
    itens = [(x, y, str(n), True), (x, y + 16, f"Enunciado sobre {ASSUNTOS[n]}, com texto comum.")]
    return itens + [(x, y + 32 + 13 * k, f"{letra} opção {k + 1} de {ASSUNTOS[n]}.") for k, letra in enumerate(letras.split())]


def texto(itens):
    return " ".join(i.texto if isinstance(i, Linha) else " ".join(c for li in i.linhas for c in li) for i in itens)


def cabecalho(pagina):
    return [(43, 42, "CONSELHO FEDERAL DE CONTABILIDADE"), (500, 801, f"PÁGINA {pagina}")]


def test_regua_sob_o_numero_nao_e_cabecalho(prova_falsa):
    """Prova 2025.2: a primeira questão de cada página sumia junto com o cabeçalho."""
    paginas = [cabecalho(p) + questao(2 * p - 1, 66) + [(41, 71, 554, 71)] + questao(2 * p, 215) + [(41, 220, 554, 220)]
               for p in range(1, 5)]
    qs, avisos = separar.separar(prova_falsa(*paginas), bancas.FGV, total=8)
    assert [q.numero for q in qs] == list(range(1, 9))
    assert not avisos and not any(q.avisos for q in qs)
    assert "CONSELHO" not in " ".join(texto(q.itens) for q in qs)


def test_letra_centralizada_fica_com_a_propria_tabela(prova_falsa):
    """Prova 2018.1: a letra vem no meio da altura da tabela, e a tabela da B ia parar na A."""
    itens = questao(1, 66, 28, letras="A) B) C) D)") + [(28, 220, "2", True), (28, 236, "Assinale o lançamento correto:")]
    for k, letra in enumerate("ABCD"):
        y = 250 + 60 * k
        itens += [(28, y + 24, f"{letra})"), (50, y + 13, f"Débito: conta {letra}"), (300, y + 13, f"R$ {k}1,00"),
                  (50, y + 33, "Crédito: caixa"), (300, y + 33, f"R$ {k}2,00")]
        itens += [(44, y + d, 400, y + d) for d in (0, 20, 40)] + [(c, y, c, y + 40) for c in (44, 280, 400)]
    qs, _ = separar.separar(prova_falsa(itens), bancas.CONSULPLAN, total=2)
    assert not qs[1].avisos
    for k, letra in enumerate("ABCD"):
        (tabela,) = qs[1].alternativas[letra]
        assert isinstance(tabela, Tabela)
        assert tabela.linhas == [[f"Débito: conta {letra}", f"R$ {k}1,00"], ["Crédito: caixa", f"R$ {k}2,00"]]


def test_alternativa_d_com_varios_lancamentos_e_texto_de_apoio(prova_falsa):
    itens = [(28, 60, "1", True), (28, 74, "Assinale os lançamentos corretos.")]
    y = 90
    for letra in "ABCD":
        for k, linha in enumerate(("DÉBITO Caixa", "CRÉDITO Receita", None, "DÉBITO Custo", f"CRÉDITO Estoque {letra}")):
            if linha:
                itens.append((34 if k == 0 else 51, y, f"{letra}) {linha}" if k == 0 else linha))
            y += 13
        y += 13
    itens += [(28, y + 10, "Texto para responder às questões 2 e 3."), (28, y + 24, "Era uma vez um balancete.")]
    itens += questao(2, y + 45, 28, letras="A) B) C) D)") + questao(3, y + 150, 28, letras="A) B) C) D)")
    qs, _ = separar.separar(prova_falsa(itens), bancas.CONSULPLAN, total=3)
    assert texto(qs[0].alternativas["D"]) == "DÉBITO Caixa CRÉDITO Receita DÉBITO Custo CRÉDITO Estoque D"
    assert not qs[0].apoio and "balancete" in texto(qs[1].apoio) and "balancete" in texto(qs[2].apoio)
    assert not any(q.avisos for q in qs)


@pytest.mark.parametrize("frase, proxima, esperado", [
    ("Texto para responder às questões 49 e 50. Leia-o atentamente.", 49, [49, 50]),
    ("A NBC TG Estrutura Conceitual contextualiza as questões 33, 34 e 35.", 33, [33, 34, 35]),
    ("Leia o texto a seguir para responder às próximas perguntas.", 48, [48, 49, 50]),
    ("A questão de número 50 refere-se a ele.", 50, [50]),
    ("As questões de número 48 a 50 referem-se a ele.", 48, [48, 49, 50]),
    ("De acordo com as questões 1 e 2 do contrato", 30, []),
])
def test_texto_de_apoio_diz_a_que_questoes_serve(frase, proxima, esperado, prova_falsa):
    linhas = prova_falsa([(28, 100, frase)])[0].linhas
    assert separar._questoes_do_apoio(linhas, proxima, 50) == esperado


def test_titulo_de_disciplina_nao_entra_na_alternativa(prova_falsa):
    itens = questao(1, 66) + [(43, 180, "CONTABILIDADE DE CUSTOS", True)] + questao(2, 215)
    qs, _ = separar.separar(prova_falsa(itens), bancas.FGV, total=2)
    assert qs[0].disciplina is None and qs[1].disciplina == "custos"
    assert texto(qs[0].alternativas["D"]) == "opção 4 de receita."


def test_prova_digital_sorteia_as_letras_sempre_do_mesmo_jeito(prova_falsa):
    itens = []
    for n in range(1, 7):
        y = 60 + 110 * n
        itens += [(28, y, f"{n:02d} Questão: Qual é o valor?", True), (28, y + 14, "Opções de respostas:", True)]
        itens += [(28, y + 28 + 14 * k, f"\u2022 {'Resposta correta: ' if k == 3 else ''}R$ {n}{k},00") for k in range(4)]
    paginas = prova_falsa(itens)
    qs, avisos = digital.separar_digital(paginas, bancas.DIGITAL, "2020.1", total=6)
    assert not avisos and not any(q.avisos for q in qs)
    for q in qs:
        assert texto(q.alternativas[q.correta]) == f"R$ {q.numero}3,00"
    assert len({q.correta for q in qs}) > 1, "a resposta não pode ficar sempre na mesma letra"
    de_novo, _ = digital.separar_digital(paginas, bancas.DIGITAL, "2020.1", total=6)
    assert [q.correta for q in de_novo] == [q.correta for q in qs]
