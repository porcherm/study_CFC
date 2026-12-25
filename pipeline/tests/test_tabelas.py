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


def test_titulo_centralizado_vira_linha_propria(prova_falsa):
    """O título e os nomes das colunas dividem a mesma faixa, sem traço entre eles."""
    pagina = prova_falsa([(180, 113, "Balanço em 31/12/2025", True), (60, 133, "Conta", True), (310, 133, "Saldo", True), (60, 153, "Caixa"),
                          (310, 153, "10,00"), (60, 173, "Bancos"), (310, 173, "20,00")] + [(50, y, 420, y) for y in (100, 140, 160, 180)])[0]
    (t,) = tabelas.achar(pagina)
    assert t.linhas == [["Balanço em 31/12/2025", ""], ["Conta", "Saldo"], ["Caixa", "10,00"], ["Bancos", "20,00"]]
    assert t.cabecalho == 2 and t.mesclas == [[0, 0, 1, 2]]


def test_coluna_so_com_a_moeda_se_junta_ao_valor(prova_falsa):
    pagina = prova_falsa([(60, 113, "Caixa"), (305, 113, "R$"), (350, 113, "10,00"), (60, 133, "Bancos"), (305, 133, "R$"), (350, 133, "20,00")]
                         + grade((50, 300, 330, 420), (100, 120, 140)))[0]
    (t,) = tabelas.achar(pagina)
    assert t.linhas == [["Caixa", "R$ 10,00"], ["Bancos", "R$ 20,00"]]


def test_duas_tabelas_com_texto_entre_elas_nao_se_juntam(prova_falsa):
    itens = []
    for topo, titulo in ((100, "Ativo"), (200, "Passivo")):
        itens += [(60, topo + 13, titulo, True), (310, topo + 13, "Saldo", True), (60, topo + 33, f"Conta de {titulo}"), (310, topo + 33, "10,00")]
        itens += grade((50, 300, 420), (topo, topo + 20, topo + 40))
    pagina = prova_falsa(itens + [(43, 170, "Em seguida, foi apresentado o passivo da empresa no mesmo período:")])[0]
    assert [t.linhas[0][0] for t in tabelas.achar(pagina)] == ["Ativo", "Passivo"]


def test_regua_da_tabela_nao_e_sublinhado(prova_falsa):
    pagina = prova_falsa([(60, 118, "Conta", True), (310, 118, "Saldo", True), (60, 138, "Caixa"), (310, 138, "10,00")]
                         + [(50, y, 420, y) for y in (100, 120, 140)])[0]
    (t,) = tabelas.achar(pagina)
    assert t.linhas == [["Conta", "Saldo"], ["Caixa", "10,00"]]
    assert not any(p.sublinhado for li in pagina.linhas for p in li.palavras)
