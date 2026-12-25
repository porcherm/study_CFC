"""Download: cache, checagem de PDF e alternativas quando o arquivo oficial sai do ar. Sem rede."""

import pymupdf
import pytest

from provas import baixar, rede


def pdf(texto="prova"):
    with pymupdf.open() as doc:
        doc.new_page().insert_text((72, 72), texto)
        return doc.tobytes()


@pytest.fixture
def pasta(tmp_path, monkeypatch):
    monkeypatch.setattr(baixar, "CACHE_PDF", tmp_path)
    return tmp_path


def servidor(monkeypatch, respostas, arquivadas=None):
    pedidos = []

    def obter(url, tentativas=3):
        pedidos.append(url)
        r = respostas.get(url, rede.ForaDoAr("não existe mais no site oficial"))
        if isinstance(r, Exception):
            raise r
        return r

    monkeypatch.setattr(rede, "obter", obter)
    monkeypatch.setattr(rede, "copia_arquivada", lambda url: (arquivadas or {}).get(url))
    return pedidos


def test_recusa_html_disfarcado_de_pdf():
    with pytest.raises(rede.FalhaRede, match="não é um PDF"):
        rede.conferir_pdf(b"<html>servico indisponivel</html>")
    assert rede.conferir_pdf(pdf()) == 1


def test_recusa_endereco_fora_da_lista():
    with pytest.raises(rede.FalhaRede, match="fora da lista"):
        rede.obter("https://exemplo.com/prova.pdf")


def test_usa_copia_arquivada_do_mesmo_endereco_antes_do_gabarito_pior(pasta, monkeypatch):
    servidor(monkeypatch, {"arq/definitivo": pdf("definitivo"), "of/preliminar": pdf("preliminar")},
             {"of/definitivo": "arq/definitivo"})
    falhas = []
    item = baixar._baixar_um("2013.2", "gabarito", [("of/definitivo", "oficial", "definitivo"),
                                                    ("of/preliminar", "oficial", "preliminar")], None, falhas)
    assert (item["origem"], item["status"], item["url_oficial"]) == ("arquivo", "definitivo", "of/definitivo")
    assert len(falhas) == 1


def test_espelho_so_entra_quando_o_oficial_falha(pasta, monkeypatch):
    pedidos = servidor(monkeypatch, {"of": pdf(), "esp": pdf()})
    candidatos = [("of", "oficial", None), ("esp", "espelho", None)]
    assert baixar._baixar_um("x", "prova", candidatos, None, [])["origem"] == "oficial"
    assert pedidos == ["of"]
    servidor(monkeypatch, {"esp": pdf()})
    assert baixar._baixar_um("y", "prova", candidatos, None, [])["origem"] == "espelho"


def test_arquivo_ja_baixado_nao_gera_novo_pedido(pasta, monkeypatch):
    pedidos = servidor(monkeypatch, {"of": pdf()})
    item = baixar._baixar_um("x", "prova", [("of", "oficial", None)], None, [])
    assert baixar._baixar_um("x", "prova", [("of", "oficial", None)], item, []) == item
    assert pedidos == ["of"]
    (pasta / "x-prova.pdf").write_bytes(b"corrompido")
    baixar._baixar_um("x", "prova", [("of", "oficial", None)], item, [])
    assert pedidos == ["of", "of"]
