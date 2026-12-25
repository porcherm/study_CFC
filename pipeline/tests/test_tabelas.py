"""Tabelas reconstruídas em linhas e colunas."""

from provas import tabelas


def grade(xs, ys):
    return [(xs[0], y, xs[-1], y) for y in ys] + [(x, ys[0], x, ys[-1]) for x in xs]


def test_tabela_com_tracos(prova_falsa):
    pagina = prova_falsa([(60, 113, "Conta", True), (310, 113, "Saldo", True), (60, 133, "Caixa"), (310, 133, "R$ 1.000,00"),
                          (60, 153, "Bancos"), (310, 153, "R$ 2.500,00"), (43, 60, "Texto de fora.")] + grade((50, 300, 420), (100, 120, 140, 160)))[0]
    (t,) = tabelas.achar(pagina)
    assert t.como_dict() == {"cabecalho": 1, "linhas": [["Conta", "Saldo"], ["Caixa", "R$ 1.000,00"], ["Bancos", "R$ 2.500,00"]]}
    assert [li.texto for li in pagina.linhas] == ["Texto de fora."]


def test_celula_mesclada_no_titulo(prova_falsa):
    tracos = [(50, y, 420, y) for y in (100, 120, 140, 160)] + [(50, 100, 50, 160), (420, 100, 420, 160), (300, 120, 300, 160)]
    pagina = prova_falsa([(150, 113, "BALANÇO PATRIMONIAL", True), (60, 133, "Caixa"), (310, 133, "10,00"), (60, 153, "Bancos"),
                          (310, 153, "20,00")] + tracos)[0]
    (t,) = tabelas.achar(pagina)
    assert t.linhas[0] == ["BALANÇO PATRIMONIAL", ""]
    assert t.mesclas == [[0, 0, 1, 2]]


def test_valores_empilhados_viram_linhas(prova_falsa):
    """Corpo da tabela sem traço entre as linhas: cada valor numérico abre uma linha."""
    pagina = prova_falsa([(60, 113, "Conta", True), (310, 113, "Saldo", True), (60, 133, "Caixa"), (310, 133, "10,00"), (60, 147, "Bancos"),
                          (310, 147, "20,00"), (60, 161, "Estoques"), (310, 161, "30,00")] + grade((50, 300, 420), (100, 120, 170)))[0]
    (t,) = tabelas.achar(pagina)
    assert t.linhas == [["Conta", "Saldo"], ["Caixa", "10,00"], ["Bancos", "20,00"], ["Estoques", "30,00"]]


def test_lista_pontilhada_vira_tabela(prova_falsa):
    pagina = prova_falsa([(60, 113, "Caixa ............................ R$ 20.000,00"), (60, 126, "Contas a receber de clientes no"),
                          (60, 139, "país .............................. R$ 5.000,00;")])[0]
    t = tabelas.lista_pontilhada(pagina.linhas)
    assert t.linhas == [["Caixa", "R$ 20.000,00"], ["Contas a receber de clientes no país", "R$ 5.000,00"]]
