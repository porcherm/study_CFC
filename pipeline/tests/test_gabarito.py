"""Leitura dos gabaritos de cada banca."""

import pytest

from provas import gabarito
from provas.gabarito import ANULADA, GabaritoInvalido, ler_respostas, ler_status

LETRAS = "ABCD" * 13
NUM = [str(n) for n in range(1, 51)]


def pares(formato="{}", trocas=None):
    trocas = trocas or {}
    return " ".join(f"{formato.format(n)} {trocas.get(n, LETRAS[n - 1])}" for n in range(1, 51))


def em_linhas(trocas=None):
    """Tabela da FGV: uma linha de números e, embaixo, uma linha de respostas."""
    trocas = trocas or {}
    blocos = [range(1, 21), range(21, 41), range(41, 51)]
    return " ".join(" ".join(map(str, b)) + " " + " ".join(trocas.get(n, LETRAS[n - 1]) for n in b) for b in blocos)


@pytest.mark.parametrize("texto, anuladas", [
    ("Provas aplicadas no dia 30/06/2024 Página 1 de 1 PROVA TIPO 1 " + em_linhas() + " PROVA TIPO 2 1 2 3 D D D", []),
    ("CONTADOR - TIPO 1 " + em_linhas({37: "*"}) + " CONTADOR - TIPO 2 1 A", [37]),
    ("Exame de Suficiência 02/2026 - 1 - Turno Manhã " + pares(trocas={13: "*"})
     + " * Questão anulada Conselho Federal - Exame de Suficiência 02/2026 - 2 - Turno Manhã 1 D 2 D", [13]),
    ("*Arquivo atualizado, diante da anulação da Questão 44 da Prova Tipo 01 - BRANCA. As questões com # foram anuladas; "
     "CURSO: BACHARELADO EM CIÊNCIAS CONTÁBEIS (TIPO 01 – BRANCA) " + pares("{:02d}", {44: "#"}), [44]),
    ("REALIZAÇÃO: 22 DE MARÇO DE 2015 CATEGORIA: BACHAREL EM CIÊNCIAS CONTÁBEIS Questão Resposta Questão Resposta "
     + pares(trocas={29: "ANULADA*"}) + " *Disponibilizado em 23/04/2015 TÉCNICO EM CONTABILIDADE 1 D", [29]),
])
def test_le_cada_formato(texto, anuladas):
    r = ler_respostas(texto)
    assert list(r) == list(range(1, 51))
    assert [n for n, v in r.items() if v == ANULADA] == anuladas
    assert all(v == LETRAS[n - 1] for n, v in r.items() if v != ANULADA)


def test_recusa_gabarito_incompleto_ou_estranho():
    with pytest.raises(GabaritoInvalido):
        ler_respostas("PROVA TIPO 1 1 A 2 B 3 C")
    with pytest.raises(GabaritoInvalido, match="inesperada"):
        ler_respostas("PROVA TIPO 1 " + pares(trocas={7: "E"}))
    with pytest.raises(GabaritoInvalido, match="Tipo 1"):
        ler_respostas("qualquer outro documento")


def test_o_que_o_pdf_declara_vence_a_pagina():
    assert ler_status("GABARITO PÓS‐RECURSOS", "preliminar") == "definitivo"
    assert ler_status("Gabaritos Preliminares", "definitivo") == "preliminar"


def test_data_revela_gabarito_preliminar_publicado_como_oficial():
    """Caso real de 2015.1: a página dizia "após análise de recursos", mas o PDF saiu 3 dias depois da prova."""
    base = "REALIZAÇÃO: 22 DE MARÇO DE 2015 CATEGORIA: BACHAREL *Disponibilizado em "
    assert ler_status(base + "25/03/2015", "definitivo") == "preliminar"
    assert ler_status(base + "23/04/2015", "indefinido") == "definitivo"


def test_arquivo_de_anulacoes_divulgado_cedo_continua_definitivo():
    texto = "REALIZAÇÃO: 27 DE MARÇO DE 2011 Disponibilizado em 4 de abril de 2011"
    assert ler_status(texto, "definitivo", tem_anulada=True) == "definitivo"
    assert gabarito.ler_data_prova(texto).isoformat() == "2011-03-27"
