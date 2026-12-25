"""Confere as provas oficiais. Só roda para os PDFs que já estão no cache (`python pipeline/importar.py baixar`)."""

import pytest

from provas import bancas, digital, extrair, fontes, separar
from provas.caminhos import CACHE_PDF

EDICOES = [e for e in fontes.carregar() if (CACHE_PDF / f"{e.id}-prova.pdf").exists()]


@pytest.mark.parametrize("edicao", EDICOES, ids=lambda e: e.id)
def test_cinquenta_questoes_com_quatro_alternativas(edicao):
    paginas, _ = extrair.ler_pdf(CACHE_PDF / f"{edicao.id}-prova.pdf")
    layout = bancas.layout_da_edicao(edicao.ano, edicao.numero)
    if layout is bancas.DIGITAL:
        questoes, avisos = digital.separar_digital(paginas, layout, edicao.id)
    else:
        questoes, avisos = separar.separar(paginas, layout)
    assert not avisos
    assert [q.numero for q in questoes] == list(range(1, 51))
    assert {q.numero: q.avisos for q in questoes if q.avisos} == {}
    assert all(list(q.alternativas) == list("ABCD") and q.enunciado for q in questoes)
