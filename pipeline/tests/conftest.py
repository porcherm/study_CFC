"""Importa o pacote antes dos testes: ele registra a pasta da DLL usada pelo PyMuPDF no Windows."""

import provas  # noqa: F401  (precisa vir antes do pymupdf)
import pymupdf
import pytest

from provas import extrair


@pytest.fixture
def prova_falsa(tmp_path, monkeypatch):
    """Monta um PDF pequeno. Cada página é uma lista de textos (x, y, texto, negrito) e traços (x0, y0, x1, y1)."""
    monkeypatch.setattr(extrair, "precisa_ocr", lambda doc: False)

    def montar(*paginas):
        doc = pymupdf.open()
        fontes = {False: pymupdf.Font("helv"), True: pymupdf.Font("hebo")}
        for itens in paginas:
            p = doc.new_page(width=595, height=842)
            escrita = pymupdf.TextWriter(p.rect)
            for item in itens:
                if isinstance(item[2], str):
                    x, y, texto, *negrito = item
                    escrita.append((x, y), texto, font=fontes[bool(negrito and negrito[0])], fontsize=10)
                else:
                    p.draw_line(item[:2], item[2:], width=0.8)
            escrita.write_text(p)
        caminho = tmp_path / "falsa-prova.pdf"
        doc.save(caminho)
        return extrair.ler_pdf(caminho)[0]

    return montar
