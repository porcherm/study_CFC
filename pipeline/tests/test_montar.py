"""Texto final das questões: parágrafos, estilos e as estruturas que a prova alinha só com espaços."""

import pymupdf
import pytest

from provas import bancas, montar, separar
from provas.montar import Texto, _Trecho, _uniformizar, markdown

NADA = (False, False, False, "")
NEGRITO, ITALICO, SUBLINHADO = (True, False, False, ""), (False, True, False, ""), (False, False, True, "")
ELEVADO = (False, False, True, "sup")


@pytest.fixture
def questao(prova_falsa):
    """Monta uma questão a partir das linhas do enunciado; a margem direita fica em x = 540."""
    def fazer(itens, alternativas=None):
        fim = max(i[1] for i in itens) + 30
        quatro = alternativas or [(28, fim + 14 * k, f"{letra}) opção {letra}.") for k, letra in enumerate("ABCD")]
        paginas = prova_falsa([(28, 60, "1", True), *itens, *quatro])
        (q,), avisos = separar.separar(paginas, bancas.CONSULPLAN, total=1)
        assert not avisos and not q.avisos
        m = montar.montar(q, Texto(540, False))
        assert not m.avisos
        return m
    return fazer


def linhas(textos, x=28, y=80, passo=13):
    return [(x, y + passo * k, t) for k, t in enumerate(textos)]


# --- estilos ---------------------------------------------------------------------------------------

@pytest.mark.parametrize("trechos, esperado", [
    ([("Lei", False, NADA), ("n", False, NADA), ("o", True, ELEVADO), ("6.404/76", False, NADA)], "Lei nº 6.404/76"),
    ([("1", False, NADA), ("o", True, ELEVADO), ("de", False, NADA), ("maio", False, NADA)], "1º de maio"),
    ([("m", False, NADA), ("2", True, (False, False, False, "sup"))], "m<sup>2</sup>"),
    ([("o", False, NADA), ("g", False, NADA), ("oodwill", True, ITALICO)], "o *goodwill*"),
    ([("Passivo", False, SUBLINHADO), ("Circulant", False, SUBLINHADO), ("e", True, NADA)], "<u>Passivo Circulante</u>"),
    ([("Valor", False, NEGRITO), ("(R", False, NEGRITO), ("$)", True, NEGRITO), (":", True, NEGRITO), ("dez", False, NADA)],
     "**Valor (R$)**: dez"),
    ([("Futura", False, NEGRITO), ("(", False, NEGRITO), ("goodwill", True, (True, True, False, "")), (")", True, NEGRITO), ("é", False, NEGRITO)],
     "**Futura (*goodwill*) é**"),
    ([("(texto)", False, NEGRITO), ("fim", False, NADA)], "(**texto**) fim"),
    ([("•", False, NEGRITO), ("item", False, NEGRITO)], "- **item**"),
    ([("1.", False, NADA), ("item", False, NADA)], "1\\. item"),
    ([("2*3", False, NADA), ("<b>", False, NADA)], "2\\*3 \\<b\\>"),
])
def test_estilo_vale_para_a_palavra_inteira(trechos, esperado):
    assert markdown(_uniformizar([_Trecho(*t) for t in trechos]), sem_negrito=False) == esperado


def test_enunciado_todo_em_negrito_perde_o_negrito(questao):
    m = questao([(28, 80, "Assinale a opção correta sobre estoques:", True)])
    assert m.enunciado_md == "Assinale a opção correta sobre estoques:"


# --- parágrafos ------------------------------------------------------------------------------------

def test_linhas_viram_paragrafos_e_o_hifen_do_fim_da_linha_some(questao):
    m = questao(linhas([
        "Uma sociedade empresária adquiriu, em janeiro, mercadorias para revenda no valor total de cem mil reais, pagando demons-",
        "trações e fretes à vista.",
        "Considerando as informações acima, assinale a opção correta."]))
    assert m.enunciado_md == ("Uma sociedade empresária adquiriu, em janeiro, mercadorias para revenda no valor total de cem mil reais, pagando "
                              "demonstrações e fretes à vista.\n\nConsiderando as informações acima, assinale a opção correta.")


def test_itens_com_marcador_ficam_na_mesma_lista(questao):
    m = questao(linhas(["Sabe-se que:", "\u2022 não havia estoque inicial;", "\u2022 as vendas foram à vista."]))
    assert m.enunciado_md == "Sabe-se que:\n\n- não havia estoque inicial;\n- as vendas foram à vista."


# --- estruturas alinhadas com espaços ----------------------------------------------------------------

def test_lista_pontilhada_vira_tabela(questao):
    """Os pontos somem, os valores ficam na coluna deles e o rótulo quebrado volta a ser um só."""
    itens = [(28, 80, "Dados do balanço:")]
    for k, (rotulo, valor) in enumerate((("Caixa", "R$ 20.000,00"), ("Contas a receber de clientes no", ""), ("país", "R$ 5.000,00"),
                                         ("Estoques", "R$ 9.000,00"))):
        x = 60 + pymupdf.Font("helv").text_length(rotulo, 10) + 3
        itens.append((60, 100 + 13 * k, rotulo))
        if valor:
            itens += [(x, 100 + 13 * k, "." * int((300 - x) / 2.78)), (365 - pymupdf.Font("helv").text_length(valor, 10), 100 + 13 * k, valor)]
    m = questao(itens + [(28, 170, "Assinale o total do ativo.")])
    assert m.enunciado_md == "Dados do balanço:\n\n{{tabela:1}}\n\nAssinale o total do ativo."
    assert m.tabelas == [{"cabecalho": 0, "linhas": [["Caixa", "R$ 20.000,00"], ["Contas a receber de clientes no país", "R$ 5.000,00"],
                                                     ["Estoques", "R$ 9.000,00"]]}]


def test_valores_em_colunas_viram_tabela_com_cabecalho(questao):
    itens = [(28, 80, "Saldos em reais:"), (80, 100, "Conta", True), (300, 100, "2024", True), (400, 100, "2025", True)]
    for k, (conta, a, b) in enumerate((("Caixa", "10.000,00", "12.000,00"), ("Bancos", "20.000,00", "25.000,00"), ("Estoques", "30.000,00", "35.000,00"))):
        itens += [(80, 113 + 13 * k, conta), (300, 113 + 13 * k, a), (400, 113 + 13 * k, b)]
    m = questao(itens + [(28, 165, "Assinale a variação do ativo.")])
    assert m.tabelas == [{"cabecalho": 1, "linhas": [["Conta", "2024", "2025"], ["Caixa", "10.000,00", "12.000,00"],
                                                     ["Bancos", "20.000,00", "25.000,00"], ["Estoques", "30.000,00", "35.000,00"]]}]


def test_colunas_de_associacao_viram_duas_listas(questao):
    """Lidas linha a linha, as duas colunas ficariam misturadas."""
    esquerda = ["(1) Ativo", "(2) Passivo", "(3) Receita"]
    direita = ["(  ) Obrigação presente da", "entidade.", "(  ) Aumento do patrimônio.", "(  ) Recurso controlado."]
    itens = [(28, 80, "Relacione as colunas:")]
    itens += [(28, 100 + 13 * k, t) for k, t in enumerate(esquerda)] + [(200, 100 + 13 * k, t) for k, t in enumerate(direita)]
    m = questao(itens)
    assert m.enunciado_md == ("Relacione as colunas:\n\n(1) Ativo\n\n(2) Passivo\n\n(3) Receita\n\n( ) Obrigação presente da entidade.\n\n"
                              "( ) Aumento do patrimônio.\n\n( ) Recurso controlado.")


def test_eventos_com_letra_viram_tabela(questao):
    itens = [(28, 80, "Eventos do mês:"), (60, 100, "Evento", True), (140, 100, "Descrição", True)]
    for k, texto in enumerate(("Compra de mercadorias a prazo", "Pagamento de fornecedores", "Venda à vista")):
        itens += [(70, 113 + 13 * k, "ABC"[k]), (140, 113 + 13 * k, texto)]
    m = questao(itens)
    assert m.tabelas == [{"cabecalho": 1, "linhas": [["Evento", "Descrição"], ["A", "Compra de mercadorias a prazo"],
                                                     ["B", "Pagamento de fornecedores"], ["C", "Venda à vista"]]}]


def test_texto_com_linhas_numeradas_guarda_as_linhas(questao):
    """A questão pergunta sobre "a linha 3": a quebra original precisa continuar."""
    itens = [(28, 80, "Leia o texto:")]
    for k in range(6):
        itens += [(28, 100 + 13 * k, str(k + 1)), (60, 100 + 13 * k, f"frase número {'abcdef'[k]} da crônica")]
    m = questao(itens)
    assert m.tabelas == [{"tipo": "texto_numerado", "linhas": [[str(k + 1), f"frase número {'abcdef'[k]} da crônica"] for k in range(6)]}]


def test_titulos_acima_da_moldura_entram_na_tabela(questao):
    tracos = [(50, y, 420, y) for y in (100, 120, 140)] + [(x, 100, x, 140) for x in (50, 300, 420)]
    m = questao([(28, 70, "Observe:"), (60, 95, "Conta"), (310, 95, "Saldo"), (60, 113, "Caixa"), (310, 113, "10,00"), (60, 133, "Bancos"),
                 (310, 133, "20,00"), *tracos])
    assert m.enunciado_md == "Observe:\n\n{{tabela:1}}"
    assert m.tabelas == [{"cabecalho": 1, "linhas": [["Conta", "Saldo"], ["Caixa", "10,00"], ["Bancos", "20,00"]]}]


def test_letras_perdidas_na_montagem_geram_aviso(prova_falsa, monkeypatch):
    itens = [(28, 60, "1", True), (28, 80, "Assinale a opção correta.")] + [(28, 100 + 14 * k, f"{c}) opção {c}.") for k, c in enumerate("ABCD")]
    (q,), _ = separar.separar(prova_falsa(itens), bancas.CONSULPLAN, total=1)
    monkeypatch.setattr(montar.Montador, "campo", lambda self, itens: "Assinale a opção.")
    assert "falta" in montar.montar(q, Texto(540, False)).avisos[0]
