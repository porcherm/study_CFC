"""Correções manuais: só entram quando o trecho original bate exatamente."""

import pytest

from provas import correcoes, fontes
from provas.montar import Montada
from provas.separar import Figura


def montada():
    return Montada(enunciado_md="Veja {{tabela:1}} e {{figura:1}}, depois {{tabela:2}}.", alternativas=dict.fromkeys("ABCD", "opção"),
                   tabelas=[{"linhas": [["um"]]}, {"linhas": [["dois"]]}], figuras=[Figura(3, 0, 0, 50, 50)])


def test_troca_de_trecho_renumera_e_descarta_o_que_sobrou():
    m = montada()
    correcoes.aplicar(m, {"trocas": [{"campo": "enunciado", "de": "Veja {{tabela:1}} e ", "para": "Veja "}, {"campo": "B", "de": None, "para": "nova"}]})
    assert m.enunciado_md == "Veja {{figura:1}}, depois {{tabela:1}}."
    assert m.tabelas == [{"linhas": [["dois"]]}] and m.alternativas["B"] == "nova"


def test_figura_vira_tabela_transcrita():
    m = montada()
    correcoes.aplicar(m, {"trocas": [{"campo": "enunciado", "de": "{{figura:1}}", "para": "{{tabela:3}}"}], "tabelas": {"3": {"linhas": [["três"]]}}})
    assert m.enunciado_md == "Veja {{tabela:1}} e {{tabela:2}}, depois {{tabela:3}}."
    assert [t["linhas"][0][0] for t in m.tabelas] == ["um", "três", "dois"] and m.figuras == []


def test_trecho_que_nao_bate_e_erro():
    with pytest.raises(ValueError, match="aparece 0 vezes"):
        correcoes.aplicar(montada(), {"trocas": [{"campo": "enunciado", "de": "não existe", "para": "x"}]})


def test_figura_recebe_descricao_e_caixa():
    m = montada()
    correcoes.aplicar(m, {"figuras": {"1": {"caixa": [4, 1, 2, 3, 4], "alt": "Gráfico."}}})
    f = m.figuras[0]
    assert (f.pagina, f.x0, f.y0, f.x1, f.y1, f.alt) == (4, 1, 2, 3, 4, "Gráfico.")


def test_arquivo_de_correcoes_tem_motivo_e_edicoes_validas():
    dados = correcoes.carregar()
    assert set(dados) <= {e.id for e in fontes.carregar()}
    for questoes in dados.values():
        for numero, c in questoes.items():
            assert 1 <= int(numero) <= 50 and c["motivo"]
            assert set(c) <= {"motivo", "trocas", "tabelas", "figuras"}
            for t in c.get("tabelas", {}).values():
                assert len({len(li) for li in t["linhas"]}) == 1, f"tabela torta na questão {numero}"
