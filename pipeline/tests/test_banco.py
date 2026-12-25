"""O banco versionado em `dados/questoes/` e as regras que decidem o que chega ao estudante."""

import collections
import copy
from datetime import date

import pytest

from provas import banco, classificar, fontes, normas, relatorio, vigencia
from provas.disciplinas import DISCIPLINAS, FOLHAS

EDICOES = {e.id: banco.carregar(e.id) for e in fontes.carregar()}
GABARITO_2026_3 = "CABBDDCABA CCAABBADDA DADABAACAC DDDACAAACA CDDCCCCADB".replace(" ", "")


def test_gabarito_2026_3_tipo_1():
    d = EDICOES["2026.3"]
    if d["prova"]["gabarito_status"] != "preliminar":
        pytest.skip("o definitivo já saiu; a sequência do edital é a do preliminar")
    assert "".join(q["gabarito"] for q in d["questoes"]) == GABARITO_2026_3


@pytest.mark.parametrize("ed", EDICOES)
def test_edicao_completa(ed):
    qs = EDICOES[ed]["questoes"]
    assert [q["numero"] for q in qs] == list(range(1, 51))
    for q in qs:
        assert q["tema"] in FOLHAS and q["disciplina"] == FOLHAS[q["tema"]].disciplina
        assert q["tema_relacionado"] is None or q["tema_relacionado"] in FOLHAS
        assert q["dificuldade"] in (1, 2, 3) and 0 <= q["confianca_classificacao"] <= 1
        assert q["status"] == ("revisar" if q["motivos"] else "valida")
        assert (q["vigencia"] == "vigente") == (q["vigencia_motivo"] is None)


def test_cada_defeito_manda_a_questao_para_revisao():
    boa = copy.deepcopy(EDICOES["2026.3"]["questoes"][1]) | {"avisos": []}
    assert banco.problemas(boa) == []

    def com(**troca):
        return banco.problemas(boa | troca)

    alt = boa["alternativas"]
    assert com(enunciado_md=" ") and com(gabarito=None) and com(gabarito="A", anulada=True)
    assert com(alternativas={k: alt[k] for k in "ABC"}) and com(alternativas=alt | {"D": ""})
    assert com(alternativas=alt | {"D": alt["A"]}) and com(avisos=["leitura duvidosa"])
    assert com(enunciado_md=boa["enunciado_md"] + "\n\n{{tabela:9}}")
    assert com(figuras=[{"alt": "", "url": "x"}], enunciado_md=boa["enunciado_md"] + "\n\n{{figura:1}}")


def test_sorteio_deixa_de_fora_o_que_a_especificacao_manda():
    base = {"status": "valida", "anulada": False, "vigencia": "vigente", "confianca_classificacao": 0.95}
    assert relatorio.no_sorteio(base)
    for troca in ({"status": "revisar"}, {"anulada": True}, {"vigencia": "revisar"}, {"vigencia": "desatualizada"},
                  {"confianca_classificacao": 0.79}):
        assert not relatorio.no_sorteio(base | troca)


def test_pesos_iniciais_e_calculados_somam_50():
    assert sum(p for _, p in DISCIPLINAS.values()) == 50
    assert sum(banco.pesos(collections.Counter({"custos": 1, "etica": 1, "teoria": 1})).values()) == 50


@pytest.mark.parametrize("texto,esperado", [
    ("Segundo a NBC TG 26 (R5) e a NBC TG ESTRUTURA CONCEITUAL", ["NBC TG 26", "NBC TG Estrutura Conceitual"]),
    ("De acordo com o CPC 02 (R2) e a Lei nº 6.404/76", ["NBC TG 02", "Lei 6.404/1976"]),
    ("a Resolução CFC n.º 750/93 e a NBC T 16.8", ["Resolução CFC 750/1993", "NBC T 16.8"]),
    ("Código de Processo Civil (CPC/2015); aplicação de R$ 6.404,00", ["Código de Processo Civil"]),
    ("Um investidor aplicou 101 reais", []),
])
def test_normas_citadas(texto, esperado):
    assert normas.citadas(texto) == esperado


@pytest.mark.parametrize("texto,tema,ano,esperado", [
    ("Receita de serviços", "receitas", 2017, "revisar"), ("Receita de serviços", "receitas", 2018, "vigente"),
    ("perdas com créditos de liquidação duvidosa", "clientes", 2017, "revisar"),
    ("Arrendamento", "arrendamentos", 2018, "revisar"), ("Arrendamento", "arrendamentos", 2020, "vigente"),
    ("Sigilo", "codigo-etica", 2018, "revisar"), ("Sigilo", "codigo-etica", 2020, "vigente"),
    ("Relevância", "ec-caracteristicas", 2019, "revisar"), ("Relevância", "ec-caracteristicas", 2020, "vigente"),
    ("Lucro bruto", "dre", 2026, "revisar"), ("Compra com ICMS de 18%", "mercadorias", 2025, "revisar"),
    ("O IBS e a CBS substituem o ICMS", "dir-tributos", 2026, "vigente"),
    ("Inventário", "sp-estoques", 2024, "revisar"), ("Inventário", "sp-estoques", 2025, "vigente"),
    ("Empresa EIRELI", "dir-sociedades", 2015, "desatualizada"),
])
def test_vigencia(texto, tema, ano, esperado):
    situacao, motivo = vigencia.avaliar(texto, tema, FOLHAS[tema].disciplina, normas.citadas(texto), date(ano, 7, 1))
    assert situacao == esperado and (motivo is None) == (esperado == "vigente")


def test_prova_nova_recebe_sugestao_com_confianca():
    recentes = [e for e in list(EDICOES)[:9]]
    nova, resto = recentes[0], recentes[1:]
    s = classificar.Sugestor([(banco.texto_da_questao(q), q["numero"], q["tema"], q["dificuldade"], ed)
                              for ed in resto for q in EDICOES[ed]["questoes"]])
    certas = [FOLHAS[c.tema].disciplina == q["disciplina"] for q in EDICOES[nova]["questoes"]
              if (c := s.sugerir(banco.texto_da_questao(q), q["numero"])) and 0 <= c.confianca <= 1]
    assert len(certas) == 50 and sum(certas) >= 38
