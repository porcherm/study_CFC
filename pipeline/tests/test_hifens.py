"""Hífen no fim da linha: some quando só divide a palavra e fica quando a palavra é composta."""

import pytest

from provas import hifens


@pytest.mark.parametrize("antes, depois, esperado", [
    ("demons-", "trações", "demonstrações"),
    ("patri-", "mônio", "patrimônio"),
    ("mão-de-", "obra", "mão-de-obra"),
    ("custo-", "padrão", "custo-padrão"),
    ("matéria-", "prima", "matéria-prima"),
    ("refere-", "se", "refere-se"),
    ("sub-", "conta", "subconta"),
])
def test_hifen_de_fim_de_linha(antes, depois, esperado):
    assert hifens.unir(antes, depois) == esperado
