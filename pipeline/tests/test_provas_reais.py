"""Relê as provas oficiais do cache (`python pipeline/importar.py baixar`) e compara com o banco versionado."""

import pytest

from provas import bancas, banco, classificar, digital, extrair, fontes
from provas.caminhos import CACHE_PDF

EDICOES = [e for e in fontes.carregar() if (CACHE_PDF / f"{e.id}-prova.pdf").exists()]


@pytest.mark.parametrize("edicao", EDICOES, ids=lambda e: e.id)
def test_reimportar_da_o_mesmo_resultado(edicao):
    def sem_sugestao():
        raise AssertionError("questão sem etiqueta")

    lida = banco.ler_edicao(edicao.id, com_recortes=False)
    assert lida.falhas == []
    assert {q["id"]: q["avisos"] for q in lida.questoes if q["avisos"]} == {}
    assert banco.completar(lida, edicao, classificar.carregar(), sem_sugestao) == banco.carregar(edicao.id)


@pytest.mark.skipif(not (CACHE_PDF / "2020.1-prova.pdf").exists(), reason="prova fora do cache")
def test_recorte_da_prova_digital_nao_mostra_a_resposta():
    paginas, _ = extrair.ler_pdf(CACHE_PDF / "2020.1-prova.pdf")
    questoes, _ = digital.separar_digital(paginas, bancas.DIGITAL, "2020.1")
    for q in questoes:
        visivel = " ".join(i.texto for i in digital.sem_opcoes(q.regiao) if isinstance(i, extrair.Linha))
        assert "Resposta correta" not in visivel and "Opções de resposta" not in visivel, q.numero
        assert len(digital.sem_opcoes(q.regiao)) < len(q.regiao)
