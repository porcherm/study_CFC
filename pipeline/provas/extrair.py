"""Lê um PDF como linhas de palavras, com posição e estilo, já sem cabeçalho e rodapé."""

from __future__ import annotations

import contextlib
import json
import os
import re
from collections import Counter
from concurrent.futures import ProcessPoolExecutor
from dataclasses import asdict, dataclass, field
from pathlib import Path

import pymupdf

from . import glifos, rede
from .caminhos import CACHE
from .palavra import Palavra

_FLAGS = (pymupdf.TEXTFLAGS_RAWDICT & ~pymupdf.TEXT_PRESERVE_IMAGES & ~pymupdf.TEXT_PRESERVE_LIGATURES
          | pymupdf.TEXT_COLLECT_STYLES)
_NEGRITO, _ITALICO, _SOBRESCRITO, _SUBLINHADO = 16, 2, 1, 2

TESSDATA = CACHE / "tessdata"
TESSDATA_URL = "https://github.com/tesseract-ocr/tessdata_best/raw/4.1.0/por.traineddata"
TESSDATA_SHA256 = "711de9dbb8052067bd42f16b9119967f30bada80d57e2ef24f65d09f531adb04"
CACHE_OCR = CACHE / "ocr"
OCR_DPI = 300


@dataclass(slots=True)
class Linha:
    pagina: int
    palavras: list[Palavra]

    @property
    def x0(self) -> float:
        return min(p.x0 for p in self.palavras)

    @property
    def x1(self) -> float:
        return max(p.x1 for p in self.palavras)

    @property
    def y0(self) -> float:
        return min(p.y0 for p in self.palavras)

    @property
    def y1(self) -> float:
        return max(p.y1 for p in self.palavras)

    @property
    def tam(self) -> float:
        return Counter({t: sum(len(p.texto) for p in self.palavras if p.tam == t)
                        for t in {p.tam for p in self.palavras}}).most_common(1)[0][0]

    @property
    def base(self) -> float:
        tam = self.tam
        return next(p.base for p in self.palavras if p.tam == tam)

    @property
    def negrito(self) -> bool:
        return all(p.negrito for p in self.palavras)

    @property
    def texto(self) -> str:
        return juntar(self.palavras)


def juntar(palavras: list[Palavra]) -> str:
    return "".join(("" if p.colada or i == 0 else " ") + p.texto for i, p in enumerate(palavras))


@dataclass(slots=True)
class Pagina:
    numero: int
    largura: float
    altura: float
    linhas: list[Linha]
    topo: float = 0.0
    fundo: float = 0.0
    horizontais: list[tuple] = field(default_factory=list)  # (y, x0, x1, pontos de quebra)
    verticais: list[tuple] = field(default_factory=list)    # (x, y0, y1)
    imagens: list[tuple] = field(default_factory=list)
    desenhos: list[tuple] = field(default_factory=list)     # curvas e diagonais: gráficos, não tabelas


# --- texto -----------------------------------------------------------------------------------

_TROCAS = {"\u00a0": " ", "\u2002": " ", "\u2003": " ", "\u2009": " ", "\u200b": "", "\ufeff": "", "\u00ad": "",
           "\u2010": "-", "\u2011": "-", "\uf0b7": "•", "\uf0fc": "•", "\uf0a7": "•", "\uf0d8": "•", "\uf0e0": "→",
           "\uf02d": "-", "\u25cf": "•", "\u25aa": "•", "\u2713": "•", "\u2714": "•"}


def _caractere(c: str, fonte: str) -> str:
    if ord(c) < 32 and c not in "\t\n\r" and "math" not in fonte.lower():
        # Nas provas da FBC, o marcador de lista vem como caractere de controle.
        return "•"
    return _TROCAS.get(c, c)


def _palavras(pagina: pymupdf.Page, textpage=None) -> list[Palavra]:
    saida: list[Palavra] = []
    for bloco in pagina.get_text("rawdict", flags=_FLAGS, textpage=textpage)["blocks"]:
        for linha in bloco.get("lines", ()):
            if abs(linha["dir"][1]) > 0.05:
                continue
            espaco, atual = True, None
            for trecho in linha["spans"]:
                fonte = trecho["font"].split("+")[-1]
                negrito = bool(trecho["flags"] & _NEGRITO) or "bold" in fonte.lower()
                italico = bool(trecho["flags"] & _ITALICO)
                sublinhado = bool(trecho.get("char_flags", 0) & _SUBLINHADO)
                tam = round(trecho["size"], 1)
                atual = None if atual and (atual.negrito, atual.italico, atual.sublinhado, atual.tam) != (
                    negrito, italico, sublinhado, tam) else atual
                for ch in trecho["chars"]:
                    c = _caractere(ch["c"], fonte)
                    if not c or c.isspace():
                        espaco, atual = espaco or bool(c), None if c else atual
                        continue
                    x0, y0, x1, y1 = ch["bbox"]
                    base = ch["origin"][1]
                    # Algumas fontes declaram caixas enormes, que invadem a linha vizinha.
                    y0, y1 = max(y0, base - 1.1 * tam), min(y1, base + 0.35 * tam)
                    if atual is None:
                        atual = Palavra(c, x0, y0, x1, y1, base, tam, negrito, italico, sublinhado, not espaco, fonte)
                        saida.append(atual)
                    else:
                        atual.texto += c
                        atual.x0, atual.y0 = min(atual.x0, x0), min(atual.y0, y0)
                        atual.x1, atual.y1 = max(atual.x1, x1), max(atual.y1, y1)
                    espaco = False
    return saida


def em_linhas(palavras: list[Palavra], pagina: int) -> list[Linha]:
    """Agrupa palavras pela linha de base; sobrescritos entram na linha em que estão."""
    grupos: list[Linha] = []
    for p in sorted(palavras, key=lambda p: (-p.tam if p.tam >= 9 else 0, p.base, p.x0)):
        melhor, nota = None, 0.55
        for g in grupos:
            ref = g.palavras[0]
            if abs(p.base - ref.base) <= 2.2:
                melhor = g
                break
            sobra = (min(p.y1, ref.y1) - max(p.y0, ref.y0)) / max(p.y1 - p.y0, 0.1)
            if sobra > nota:
                melhor, nota = g, sobra
        if melhor:
            melhor.palavras.append(p)
        else:
            grupos.append(Linha(pagina, [p]))
    for g in grupos:
        g.palavras.sort(key=lambda p: (p.x0, p.x1))
        g.palavras[0].colada = False
    return sorted(grupos, key=lambda g: (g.palavras[0].base, g.x0))


# --- traços ----------------------------------------------------------------------------------

def _branco(cor) -> bool:
    return cor is not None and min(cor) > 0.97


def _tracos(pagina: pymupdf.Page):
    hs, vs, desenhos = [], [], []
    for d in pagina.get_drawings():
        contorno = d["type"] in ("s", "fs") and not _branco(d.get("color"))
        cheio = d["type"] in ("f", "fs") and not _branco(d.get("fill"))
        if not contorno and not cheio:
            continue
        for item in d["items"]:
            if item[0] == "l":
                a, b = item[1], item[2]
                if abs(a.y - b.y) < 1:
                    hs.append(((a.y + b.y) / 2, min(a.x, b.x), max(a.x, b.x)))
                elif abs(a.x - b.x) < 1:
                    vs.append(((a.x + b.x) / 2, min(a.y, b.y), max(a.y, b.y)))
                else:
                    desenhos.append((min(a.x, b.x), min(a.y, b.y), max(a.x, b.x), max(a.y, b.y)))
            elif item[0] in ("re", "qu"):
                r = item[1] if item[0] == "re" else item[1].rect
                if r.height <= 2.6 and r.width > 0.3:
                    hs.append(((r.y0 + r.y1) / 2, r.x0, r.x1))
                elif r.width <= 2.6:
                    vs.append(((r.x0 + r.x1) / 2, r.y0, r.y1))
                elif contorno:
                    hs += [(r.y0, r.x0, r.x1), (r.y1, r.x0, r.x1)]
                    vs += [(r.x0, r.y0, r.y1), (r.x1, r.y0, r.y1)]
            elif item[0] == "c":
                xs, ys = [p.x for p in item[1:]], [p.y for p in item[1:]]
                desenhos.append((min(xs), min(ys), max(xs), max(ys)))
    return _emendar(hs, 6), [v[:3] for v in _emendar(vs, 4)], desenhos


def _emendar(tracos: list[tuple], minimo: float) -> list[tuple]:
    """Une pedaços alinhados e guarda onde eles se encontravam: são os limites das colunas."""
    faixas: list[list] = []
    for pos, a, b in sorted(tracos):
        if faixas and pos - faixas[-1][0] <= 1.5:
            faixas[-1][1].append((a, b))
        else:
            faixas.append([pos, [(a, b)]])
    saida = []
    for pos, partes in faixas:
        partes.sort()
        ini, fim, quebras = partes[0][0], partes[0][1], [partes[0][0], partes[0][1]]
        for a, b in partes[1:]:
            if a <= fim + 2.6:
                quebras += [a, b]
                fim = max(fim, b)
            else:
                saida.append((pos, ini, fim, tuple(quebras)))
                ini, fim, quebras = a, b, [a, b]
        saida.append((pos, ini, fim, tuple(quebras)))
    return [s for s in saida if s[2] - s[1] >= minimo]


# --- páginas ---------------------------------------------------------------------------------

def _molde(texto: str) -> str:
    return re.sub(r"\d+", "#", re.sub(r"\s+", " ", texto)).strip().lower()


def _achar_margens(paginas: list[Pagina]) -> None:
    """Cabeçalho e rodapé são o que se repete, na mesma altura, em boa parte das páginas."""
    cheias = [p for p in paginas if len(p.linhas) >= 4]
    minimo = max(3, 0.4 * len(cheias))
    textos, regua, figuras, folhas = Counter(), Counter(), Counter(), Counter()
    for p in paginas:
        # Régua logo abaixo de um número sozinho é o título da questão, não o cabeçalho.
        numeros = [li for li in p.linhas if re.fullmatch(r"\d{1,2}", li.texto) and li.base < 0.16 * p.altura]
        p.horizontais = [h for h in p.horizontais if not any(-2 < h[0] - li.y1 < 6 and h[1] <= li.x0 for li in numeros)]
    for p in cheias:
        # Número sozinho no topo é a primeira questão da página, não cabeçalho.
        textos.update({(_molde(li.texto), round(li.base / 4)) for li in p.linhas
                       if (li.base < 0.16 * p.altura or li.base > 0.84 * p.altura) and re.search("[a-z]", _molde(li.texto))})
        figuras.update({tuple(round(v / 4) for v in i) for i in p.imagens})
        # Número de página: acompanha a contagem das folhas, sempre na mesma altura.
        folhas.update({(int(li.texto) - p.numero, round(li.base / 4)) for li in p.linhas if re.fullmatch(r"\d{1,2}", li.texto)})
        regua.update({(round(h[0] / 3), h[0] > p.altura / 2) for h in p.horizontais if h[2] - h[1] > 0.45 * p.largura
                      and (h[0] < 0.14 * p.altura or h[0] > 0.86 * p.altura)})
    for p in paginas:
        topo, fundo = 0.0, p.altura
        for li in p.linhas:
            embaixo = li.base > p.altura / 2
            so_numero = embaixo and li.base > 0.88 * p.altura and re.fullmatch(r"-? ?\d{1,3} ?-?", li.texto)
            if embaixo and re.fullmatch(r"\d{1,2}", li.texto) and sum(
                    folhas[(int(li.texto) - p.numero, round(li.base / 4) + k)] for k in (-1, 0, 1)) >= minimo:
                fundo = min(fundo, li.y0)
                continue
            vezes = sum(textos[(_molde(li.texto), round(li.base / 4) + k)] for k in (-1, 0, 1))
            if (li.base < 0.16 * p.altura or li.base > 0.84 * p.altura) and (vezes >= minimo or so_numero):
                topo, fundo = (topo, min(fundo, li.y0)) if embaixo else (max(topo, li.y1), fundo)
        for h in p.horizontais:
            embaixo = h[0] > p.altura / 2
            if h[2] - h[1] > 0.45 * p.largura and any(
                    regua[(round(h[0] / 3) + k, embaixo)] >= minimo for k in (-1, 0, 1)):
                if embaixo and h[0] > 0.86 * p.altura:
                    fundo = min(fundo, h[0])
                elif not embaixo and h[0] < 0.14 * p.altura:
                    topo = max(topo, h[0])
        p.topo, p.fundo = topo, fundo
        p.linhas = [li for li in p.linhas if li.y1 > topo + 2 and li.base > topo and li.y0 < fundo - 2]
        p.horizontais = [h for h in p.horizontais if topo + 1.5 < h[0] < fundo - 1.5]
        p.verticais = [v for v in p.verticais if v[2] > topo + 1.5 and v[1] < fundo - 1.5]
        p.imagens = [i for i in p.imagens if figuras[tuple(round(v / 4) for v in i)] < minimo and i[3] > topo + 4 and i[1] < fundo - 4 and i[2] - i[0] > 6 and i[3] - i[1] > 6
                     and (i[2] - i[0]) * (i[3] - i[1]) < 0.7 * p.largura * p.altura]
        p.desenhos = [d for d in p.desenhos if d[3] > topo + 1.5 and d[1] < fundo - 1.5]


def _imagens_visiveis(doc: pymupdf.Document, pagina: pymupdf.Page) -> list[tuple]:
    """Caixas das imagens da página, sem as que têm máscara totalmente transparente."""
    caixas = []
    for info in pagina.get_image_info(xrefs=True):
        if info["xref"] and info.get("has-mask"):
            mascara = doc.extract_image(info["xref"]).get("smask")
            if mascara and not any(pymupdf.Pixmap(doc, mascara).samples):
                continue
        caixas.append(tuple(info["bbox"]))
    return caixas


def precisa_ocr(doc: pymupdf.Document) -> bool:
    """Sem texto, ou com letras sem correspondência no alfabeto (fontes Type3 sem mapa)."""
    amostra = "".join(p.get_text() for p in list(doc)[3:14])
    letras = sum(c.isalpha() for c in amostra)
    ruins = sum(ord(c) < 32 and c not in "\n\r\t" for c in amostra)
    comuns = len(re.findall(r"\b(?:de|da|do|que|em|uma|para|com)\b", amostra))
    return letras < 2000 or ruins > 300 or comuns < 100


def preparar_ocr() -> Path:
    destino = TESSDATA / "por.traineddata"
    if not destino.exists():
        rede.HOSTS.update({"github.com", "raw.githubusercontent.com"})
        conteudo = rede.obter(TESSDATA_URL)
        if rede.sha256(conteudo) != TESSDATA_SHA256:
            raise rede.FalhaRede("o modelo de OCR baixado não confere com o hash esperado")
        TESSDATA.mkdir(parents=True, exist_ok=True)
        destino.write_bytes(conteudo)
    return TESSDATA


def _ocr_pagina(tarefa: tuple[str, int]) -> list[dict]:
    caminho, numero = tarefa
    # O Tesseract não abre caminho com acento no Windows, daí a pasta relativa.
    with pymupdf.open(caminho) as doc, contextlib.chdir(TESSDATA.parent):
        pagina = doc[numero]
        if pagina.get_pixmap(dpi=36, colorspace=pymupdf.csGRAY).is_unicolor:
            return []
        try:
            tp = pagina.get_textpage_ocr(flags=0, language="por", dpi=OCR_DPI, full=True, tessdata=TESSDATA.name)
        except Exception as erro:
            # O erro original não atravessa a fronteira entre processos.
            raise RuntimeError(f"OCR da página {numero + 1} falhou: {erro}") from None
        return [asdict(p) for p in _palavras(pagina, tp)]


def _ocr(caminho: Path, total: int) -> list[list[Palavra]]:
    """OCR com cache em disco. Usa poucos processos, para não travar a máquina."""
    guardado = CACHE_OCR / f"{caminho.stem}-{rede.sha256(caminho.read_bytes())[:12]}.json"
    if guardado.exists():
        paginas = json.loads(guardado.read_text(encoding="utf-8"))
    else:
        preparar_ocr()
        with ProcessPoolExecutor(min(3, max(1, (os.cpu_count() or 2) // 2))) as grupo:
            paginas = list(grupo.map(_ocr_pagina, [(str(caminho), n) for n in range(total)]))
        guardado.parent.mkdir(parents=True, exist_ok=True)
        guardado.write_text(json.dumps(paginas, ensure_ascii=False), encoding="utf-8")
    return [[Palavra(**p) for p in pagina] for pagina in paginas]


def _tracos_em_imagens(pagina: pymupdf.Page) -> tuple[list, list]:
    """Na 2014.2, até os traços das tabelas são imagens: fileiras de pontinhos."""
    hs, vs = [], []
    for x0, y0, x1, y1 in (i["bbox"] for i in pagina.get_image_info()):
        if y1 - y0 <= 1.5 and x1 - x0 <= 4:
            hs.append(((y0 + y1) / 2, x0, x1))
        if x1 - x0 <= 1.5 and y1 - y0 <= 4:
            vs.append(((x0 + x1) / 2, y0, y1))
    return _emendar(hs, 20), [v[:3] for v in _emendar(vs, 6)]


def ler_pdf(caminho: Path) -> tuple[list[Pagina], str]:
    """Devolve as páginas e de onde veio o texto: "texto", "glifos" ou "ocr"."""
    with pymupdf.open(caminho) as doc:
        tabela = glifos.tabela(caminho.stem.removesuffix("-prova"))
        origem = "glifos" if tabela else "ocr" if precisa_ocr(doc) else "texto"
        if tabela:
            palavras = glifos.ler(doc, tabela)
        else:
            palavras = _ocr(caminho, doc.page_count) if origem == "ocr" else [_palavras(p) for p in doc]
        paginas = []
        for n, pagina in enumerate(doc):
            hs, vs, desenhos = _tracos(pagina)
            if tabela:
                mais_hs, mais_vs = _tracos_em_imagens(pagina)
                hs, vs = hs + mais_hs, vs + mais_vs
            paginas.append(Pagina(
                numero=n, largura=pagina.rect.width, altura=pagina.rect.height,
                linhas=em_linhas(palavras[n], n), horizontais=hs, verticais=vs, desenhos=desenhos,
                imagens=_imagens_visiveis(doc, pagina) if origem == "texto" else []))
    _achar_margens(paginas)
    return paginas, origem
