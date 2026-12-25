"""Imagem da questão para o botão "Ver original"."""

import pymupdf
from PIL import Image

from provas import bancas, recortes, separar


def test_recorte_mostra_a_questao_inteira_e_nada_da_vizinha(prova_falsa, tmp_path):
    itens = []
    for n, y in ((1, 60), (2, 300)):
        itens += [(28, y, str(n), True), (28, y + 16, f"Enunciado da questão {n}.")]
        itens += [(28, y + 40 + 14 * k, f"{c}) opção {c}{n}") for k, c in enumerate("ABCD")]
    qs, _ = separar.separar(prova_falsa(itens), bancas.CONSULPLAN, total=2)
    ((pagina, caixa),) = recortes.faixas(qs[1].regiao)
    assert pagina == 0
    doc = pymupdf.open(tmp_path / "falsa-prova.pdf")
    dentro = doc[0].get_text(clip=caixa)
    assert "opção D2" in dentro and "Enunciado da questão 2" in dentro and "opção D1" not in dentro
    destino = tmp_path / "2099.1" / "q02.webp"
    recortes.salvar(recortes.imagem(doc, [qs[1].regiao]), destino)
    with Image.open(destino) as img:
        assert img.format == "WEBP" and abs(img.width - caixa.width * recortes.DPI / 72) <= 2
