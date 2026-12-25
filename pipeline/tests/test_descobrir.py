"""Escolha dos arquivos nas páginas oficiais."""

import pytest

from provas import descobrir, fontes
from provas.descobrir import Link, classificar

BASE = "https://cfc.org.br/pagina/"


def links(*itens):
    html = "".join(f"<p>{antes}<a href='{href}'>{texto}</a>{depois}</p>" for antes, href, texto, depois in itens)
    return descobrir.links_pdf(html, BASE)


@pytest.mark.parametrize("arquivo, texto", [
    ("Lista_aprovados_Exame_14_Bacharel_retificado.pdf", "Clique aqui"),
    ("cfc-resultado-preliminar-da-prova-objetiva_0.pdf", "Resultado Preliminar da Prova Objetiva"),
    ("Enderecos_Locais_de_Prova_Exame_2_2017.pdf", "aqui"),
    ("End_provas_Exame_1_2014.pdf", "lista completa dos locais de prova"),
    ("cfc-2026.3-preliminar_isencao_deferida.pdf", "Resultado preliminar da análise dos pedidos"),
    ("24_1695690.pdf", "DECISÃO DE RECURSOS - GABARITO PRELIMINAR"),
    ("cfc-comunicado-prorrogacao-recurso-contra-o-gabarito.pdf", "COMUNICADO"),
    ("26_2220481.pdf", "RESULTADO FINAL DE APROVADOS"),
])
def test_nunca_baixa_listas_de_candidatos_nem_avisos(arquivo, texto):
    assert classificar(Link(url=BASE + arquivo, arquivo=arquivo, texto=texto, paragrafo=texto)).tipo == "outro"


def test_ignora_prova_de_tecnico_mas_aceita_gabarito_conjunto():
    itens = links(("", "Prova_Tecnico_Exame_2_2011_.pdf", "Técnico em Contabilidade", ""),
                  ("", "Gab_Suf_2_2011_Bacharel_e_Tecnico.pdf", "Bacharel e Técnico", ""),
                  ("", "Prova_Bacharel_Exame_2_2011_.pdf", "Bacharel em Ciências Contábeis", ""))
    assert [x.tipo for x in itens] == ["tecnico", "gabarito", "prova"]


def test_escolhe_o_tipo_1_e_o_gabarito_definitivo():
    itens = links(("", "g1.pdf", "Gabarito Oficial Preliminar", ""), ("", "t2.pdf", "Tipo 02 - Verde", ""),
                  ("", "g2.pdf", "Gabarito Pós-Recursos", ""), ("", "t1.pdf", "Tipo 01 - Branca", ""))
    assert [x.arquivo for x in descobrir.provas_em_ordem(itens)] == ["t1.pdf"]
    assert [(x.arquivo, x.status) for x in descobrir.gabaritos_em_ordem(itens)] == [
        ("g2.pdf", "definitivo"), ("g1.pdf", "preliminar")]


def test_link_clique_aqui_usa_o_texto_do_paragrafo():
    prova, gabarito = links(("Para acessar a prova, clique ", "a.pdf", "aqui", "."),
                            ("", "28_444055.pdf", "Clique aqui", " para acessar o gabarito oficial."))
    assert prova.tipo == "prova"
    assert (gabarito.tipo, gabarito.status) == ("gabarito", "definitivo")


def test_prova_no_google_drive_e_servidor_novo_da_consulplan():
    drive, antigo = links(
        ("", "https://drive.google.com/file/d/1h41wiWg-vT-MnMPzC4eeX-zJm5sRAe1G/view?usp=sharing", "Exame - Tipo 01 - Branca", ""),
        ("", "https://d3du0p87blxrg0.cloudfront.net/concursos/1757 / 19_174562.pdf", "Gabarito pós recurso", ""))
    assert drive.url == "https://drive.google.com/uc?export=download&id=1h41wiWg-vT-MnMPzC4eeX-zJm5sRAe1G"
    assert (drive.tipo, drive.caderno) == ("prova", 1)
    assert antigo.url == "https://cdnsite.consulplan.net/concursos/1757%20/%2019_174562.pdf"


def test_fontes_tem_as_34_edicoes_com_bases_expandidas():
    edicoes = fontes.carregar()
    assert len(edicoes) == 34 and len({e.id for e in edicoes}) == 34
    assert all("{" not in (u or "") for e in edicoes for u in (e.pagina, e.prova, e.gabarito, e.espelho_prova))
    assert all(e.pagina for e in edicoes)
