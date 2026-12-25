"""Provas em que o PDF só guarda o desenho das letras."""

import json

import pytest

from provas import glifos


@pytest.mark.parametrize("lido, certo", [
    ("lmposto", "Imposto"), ("Iucro", "lucro"), ("Ihe", "lhe"), ("llícito", "Ilícito"), ("vaIor", "valor"), ("lCMS", "ICMS"),
    ("lII.", "III."), ("PlS/Pasep", "PIS/Pasep"), ("(l.", "(l."), ("TotaI", "Total"), ("lnciso", "Inciso"), ("PASSlVO", "PASSIVO"),
])
def test_contexto_decide_entre_i_e_l(lido, certo):
    assert glifos._resolver_i_l(lido) == certo


@pytest.mark.parametrize("edicao", ["2014.2", "2015.1"])
def test_tabela_de_desenhos_completa(edicao):
    t = json.loads(glifos.tabela(edicao).read_text(encoding="utf-8"))
    assert len(t["letras"]) > 500
    assert all(letra and letra.isprintable() for letra in t["letras"].values())
    assert set(t["negrito"]) | set(t["italico"]) <= t["letras"].keys()
    assert set("0123456789ABCDEFGHILMNOPQRSTUVXabcdefghijlmnopqrstuvxzáàâãéêíóôõúç,.()$%") <= set("".join(t["letras"].values()))
