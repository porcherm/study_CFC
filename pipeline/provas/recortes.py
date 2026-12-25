"""Recorta da prova a imagem de cada questão, para o botão "Ver original"."""

from __future__ import annotations

from pathlib import Path

import pymupdf
from PIL import Image

from .extrair import Linha
from .separar import Item

DPI = 150      # largura final perto de 1.150 px: legível no celular com zoom
_MARGEM = 7    # pontos em volta do texto
_ENTRE = 10    # pixels entre pedaços de páginas ou colunas diferentes


def _caixa(i: Item) -> tuple[float, float, float, float]:
    if isinstance(i, Linha):
        # A caixa da fonte invade a linha de cima; a altura real vem da linha de base.
        return i.x0, min(p.base - 0.95 * p.tam for p in i.palavras), i.x1, max(p.base + 0.28 * p.tam for p in i.palavras)
    return i.x0, i.y0, i.x1, i.y1


def faixas(itens: list[Item]) -> list[tuple[int, pymupdf.Rect]]:
    """Um retângulo por página, na ordem de leitura, com largura igual para todos."""
    if not itens:
        return []
    caixas = [(i.pagina, _caixa(i)) for i in itens]
    x0, x1 = min(c[0] for _, c in caixas) - _MARGEM, max(c[2] for _, c in caixas) + _MARGEM
    saida = []
    for pagina in dict.fromkeys(p for p, _ in caixas):
        da_pagina = [c for p, c in caixas if p == pagina]
        saida.append((pagina, pymupdf.Rect(x0, min(c[1] for c in da_pagina) - 3, x1, max(c[3] for c in da_pagina) + 3)))
    return saida


def imagem(doc: pymupdf.Document, grupos: list[list[Item]], dpi: int = DPI) -> Image.Image:
    """Empilha os recortes de cada grupo: texto de apoio e questão, por exemplo."""
    partes = []
    for itens in grupos:
        for pagina, ret in faixas(itens):
            m = doc[pagina].get_pixmap(clip=ret, dpi=dpi, colorspace=pymupdf.csRGB, alpha=False)
            partes.append(Image.frombytes("RGB", (m.width, m.height), m.samples))
    largura = max(p.width for p in partes)
    tela = Image.new("RGB", (largura, sum(p.height for p in partes) + _ENTRE * (len(partes) - 1)), "white")
    y = 0
    for p in partes:
        tela.paste(p, (0, y))
        y += p.height + _ENTRE
    return tela


def salvar(img: Image.Image, destino: Path) -> None:
    destino.parent.mkdir(parents=True, exist_ok=True)
    img.save(destino, "WEBP", quality=60, method=4)
