"""Duas provas não guardam letras no PDF, só o desenho de cada uma (2014.2 e 2015.1).

O mesmo desenho sempre representa a mesma letra, então basta uma tabela desenho → letra, em
`dados/glifos/<edição>.json`. Ela foi montada por votação com o OCR e conferida a olho, letra por letra.
O texto resultante é exato, o que o OCR sozinho não garante em números e tabelas.
"""

from __future__ import annotations

import hashlib
import json
import re
import statistics
from dataclasses import dataclass
from pathlib import Path

import numpy as np
import pymupdf

from .caminhos import DADOS
from .palavra import Palavra


TABELAS = DADOS / "glifos"


@dataclass(slots=True)
class Glifo:
    chave: str
    x0: float
    y0: float
    x1: float
    y1: float
    trecho: float  # referência da linha: igual (ou quase) para letras desenhadas juntas
    bits: np.ndarray | None = None


def _resumo(dados: bytes) -> str:
    return hashlib.sha1(dados).hexdigest()[:12]


# --- fontes Type3 (2015.1) -----------------------------------------------------------------------

_FORMA = re.compile(rb"[-\d.]+ [-\d.]+ [-\d.]+ [-\d.]+ [-\d.]+ [-\d.]+ d1\s+([\d.]+) 0 0 ([\d.]+) ([-\d.]+) ([-\d.]+) cm\s+BI")


def _formas_type3(doc: pymupdf.Document) -> dict[tuple[str, int], tuple[str, float, float, float, float]]:
    """(fonte, código) → (chave, largura, altura, x, y) em pixels da fonte."""
    formas = {}
    for xref in {f[0] for p in doc for f in p.get_fonts() if f[2] == "Type3"}:
        for codigo, r in re.findall(r"/a(\d+)\s+(\d+) 0 R", doc.xref_object(xref)):
            dados = doc.xref_stream(int(r))
            if m := _FORMA.match(dados):
                formas[(f"Type3 ({xref} 0 R)", int(codigo))] = (_resumo(dados), *(float(v) for v in m.groups()))
    return formas


def de_type3(doc: pymupdf.Document) -> list[list[Glifo]]:
    formas, paginas = _formas_type3(doc), []
    for p in doc:
        glifos = []
        for bloco in p.get_text("rawdict")["blocks"]:
            for linha in bloco.get("lines", ()):
                for s in linha["spans"]:
                    for ch in s["chars"]:
                        forma = formas.get((s["font"], ord(ch["c"])))
                        if not forma:
                            continue
                        chave, larg, alt, x, y = forma
                        e = s["size"]  # pontos por pixel
                        ox, oy = ch["origin"]  # nesta fonte o eixo vertical aponta para baixo
                        glifos.append(Glifo(chave, ox + x * e, oy + y * e, ox + (x + larg) * e, oy + (y + alt) * e, oy))
        paginas.append(glifos)
    return paginas


# --- texto em imagens de 1 bit (2014.2) ------------------------------------------------------------

def _bits(doc: pymupdf.Document, xref: int) -> np.ndarray:
    objeto = doc.xref_object(xref)
    largura, altura = (int(re.search(rf"/{c} (\d+)", objeto)[1]) for c in ("Width", "Height"))
    passo = (largura + 7) // 8
    dados = np.frombuffer(doc.xref_stream(xref), np.uint8)[:passo * altura].reshape(altura, passo)
    return np.unpackbits(dados, axis=1)[:, :largura] == 0


def _pedacos(tinta: np.ndarray) -> list[tuple[str, int, int, int, int, np.ndarray]]:
    """Corta a imagem nas colunas sem tinta: cada pedaço é uma letra (às vezes duas encostadas)."""
    com_tinta = np.flatnonzero(np.diff(np.concatenate(([0], tinta.any(0).astype(np.int8), [0]))))
    saida = []
    for a, b in zip(com_tinta[::2], com_tinta[1::2]):
        linhas = np.flatnonzero(tinta[:, a:b].any(1))
        g = tinta[linhas[0]:linhas[-1] + 1, a:b]
        chave = _resumo(f"{g.shape}".encode() + np.packbits(g).tobytes())
        saida.append((chave, int(a), int(b), int(linhas[0]), int(linhas[-1]) + 1, g))
    return saida


def de_imagens(doc: pymupdf.Document) -> list[list[Glifo]]:
    vistos: dict[int, tuple] = {}
    paginas = []
    for p in doc:
        glifos = []
        for n, im in enumerate(p.get_image_info(xrefs=True)):
            if im["bpc"] != 1 or im["height"] < 12 or im["width"] < 4:
                continue
            if im["xref"] not in vistos:
                tinta = _bits(doc, im["xref"])
                vistos[im["xref"]] = (tinta.shape, _pedacos(tinta))
            (alt, larg), pedacos = vistos[im["xref"]]
            x0, y0, x1, y1 = im["bbox"]
            ex, ey = (x1 - x0) / larg, (y1 - y0) / alt
            glifos += [Glifo(c, x0 + a * ex, y0 + t * ey, x0 + b * ex, y0 + f * ey, n, g) for c, a, b, t, f, g in pedacos]
        paginas.append(glifos)
    return paginas


# --- letras e palavras -----------------------------------------------------------------------------

_HELVETICA = pymupdf.Font("helv")  # mesmas medidas da Arial, a fonte das duas provas
_SEM_BASE = set("gjpqyçQ,;()[]/|$@“”‘’'\"ºª•–-*^~=+<>")  # letras cujo pé não fica na linha de base


def tabela(edicao: str) -> Path | None:
    caminho = TABELAS / f"{edicao}.json"
    return caminho if caminho.exists() else None


def _medidas(letra: str) -> tuple[float, float, float, float]:
    """Folga à esquerda, folga à direita, pé e topo da letra, em partes do corpo da fonte."""
    caixa = _HELVETICA.glyph_bbox(ord(letra))
    return caixa.x0, _HELVETICA.glyph_advance(ord(letra)) - caixa.x1, caixa.y0, caixa.y1


def _corpo(glifos: list[Glifo], letras: dict[str, str]) -> float | None:
    """Tamanho da fonte, medido pela altura das letras."""
    tamanhos = []
    for g in glifos:
        texto = letras[g.chave]
        if len(texto) == 1 and texto.isalnum() and texto not in "ºª":
            _, _, pe, topo = _medidas(texto)
            tamanhos.append((g.y1 - g.y0) / (topo - pe))
    return statistics.median(tamanhos) if tamanhos else None


def _base(glifos: list[Glifo], letras: dict[str, str]) -> float | None:
    pes = [g.y1 for g in glifos if not set(letras[g.chave]) & _SEM_BASE]
    return statistics.median(pes) if pes else None


def _linhas(glifos: list[Glifo], letras: dict[str, str]) -> list[list[Glifo]]:
    """Junta as letras de mesma linha de base. Sinais soltos entram na linha que os contém."""
    trechos: list[list[Glifo]] = []
    for g in sorted(glifos, key=lambda g: g.trecho):
        if trechos and g.trecho - trechos[-1][-1].trecho <= 0.3:
            trechos[-1].append(g)
        else:
            trechos.append([g])
    linhas: list[tuple[float, list[Glifo]]] = []
    soltos = []
    for trecho in trechos:
        base = _base(trecho, letras)
        if base is None:
            soltos.append(trecho)
            continue
        linha = next((li for b, li in linhas if abs(b - base) <= 1.2), None)
        if linha is None:
            linhas.append((base, linha := []))
        linha += trecho
    for trecho in soltos:
        meio = (min(g.y0 for g in trecho) + max(g.y1 for g in trecho)) / 2
        perto = [(abs(b - 3 - meio), li) for b, li in linhas if -3 <= b - meio <= 10]
        if perto:
            min(perto, key=lambda p: p[0])[1].extend(trecho)
        else:
            linhas.append((meio, trecho))
    return [li for _, li in linhas]


def _resolver_i_l(palavra: str) -> str:
    """Na Arial, "I" e "l" têm o mesmo desenho. O contexto decide, trecho por trecho de letras."""
    if re.match(r"^\(?l\.(\d|$)", palavra) and palavra.startswith("("):
        return palavra  # "(l. 8-9)" cita linhas do texto

    def trecho(m: re.Match) -> str:
        parte = m[0]
        outras = [c for c in parte if c not in "Il"]
        if not any(c.islower() for c in outras):  # siglas e algarismos romanos
            return parte.replace("l", "I")
        # No começo, só "I" vem antes de consoante ("Imposto"); antes de vogal ou h é "l" ("lucro", "lhe").
        inicial = "I" if parte[1:2] in tuple("Ilbcdfgjmnprstvz") else "l"
        return (inicial if parte[0] in "Il" else parte[0]) + parte[1:].replace("I", "l")

    return re.sub(r"[^\W\d_]+", trecho, palavra).replace("ludícibus", "Iudícibus")


def _palavras_da_linha(glifos: list[Glifo], t: dict, corpo_padrao: float) -> list[Palavra]:
    letras, negrito, italico = t["letras"], t["negrito"], t["italico"]
    glifos.sort(key=lambda g: g.x0)
    corpo = _corpo(glifos, letras) or corpo_padrao
    base = _base(glifos, letras) or max(g.y1 for g in glifos)
    # Folga entre letras, já descontado o respiro normal de cada uma. O espaço entre palavras se destaca.
    folgas = [(b.x0 - a.x1) / corpo - _medidas(letras[a.chave][-1])[1] - _medidas(letras[b.chave][0])[0]
              for a, b in zip(glifos, glifos[1:])]
    comum = statistics.median(folgas) if len(folgas) >= 12 else -0.03
    grupos: list[list[Glifo]] = [[glifos[0]]]
    for folga, a, b in zip(folgas, glifos, glifos[1:]):
        espaco = folga > 0.1 or (folga > 0.07 and folga - comum > 0.125)
        if not espaco and "•" not in (letras[a.chave], letras[b.chave]):
            grupos[-1].append(b)
        else:
            grupos.append([b])
    saida = []
    for grupo in grupos:
        texto = _resolver_i_l("".join(letras[g.chave] for g in grupo))
        for antes, depois in (("‘‘", "“"), ("’’", "”"), ("''", '"')):
            texto = texto.replace(antes, depois)
        pesos = [g.chave in negrito for g in grupo if letras[g.chave][0].isalnum()]
        saida.append(Palavra(
            texto, min(g.x0 for g in grupo), base - 0.9 * corpo, max(g.x1 for g in grupo), base + 0.22 * corpo, base,
            round(corpo * 2) / 2, sum(pesos) * 2 > len(pesos), sum(g.chave in italico for g in grupo) * 2 > len(grupo)))
    return saida


def _colar_expoentes(palavras: list[Palavra]) -> None:
    """O 2 de "m²" é desenhado à parte: marca como colado à palavra anterior."""
    for p in palavras:
        vizinha = next((q for q in palavras if q.tam * 0.8 > p.tam and 0 < q.base - p.base < q.tam
                        and -0.5 <= p.x0 - q.x1 <= 0.15 * q.tam), None)
        if vizinha:
            p.colada = True


def _marcadores(pagina: pymupdf.Page) -> list[Palavra]:
    """Os marcadores de lista da 2015.1 são texto comum, na fonte Wingdings."""
    spans = [s for b in pagina.get_text("dict")["blocks"] for li in b.get("lines", ()) for s in li["spans"]]
    return [Palavra("•", *s["bbox"], s["origin"][1], round(s["size"], 1)) for s in spans if "Wingdings" in s["font"]]


def ler(doc: pymupdf.Document, caminho: Path) -> list[list[Palavra]]:
    t = json.loads(caminho.read_text(encoding="utf-8"))
    t = {"letras": t["letras"], "negrito": set(t["negrito"]), "italico": set(t["italico"])}
    tem_type3 = any(f[2] == "Type3" for f in doc[min(5, doc.page_count - 1)].get_fonts())
    paginas = de_type3(doc) if tem_type3 else de_imagens(doc)
    saida = []
    for pagina, glifos in zip(doc, paginas):
        faltam = {g.chave for g in glifos} - t["letras"].keys()
        if faltam:
            raise ValueError(f"{len(faltam)} desenhos sem letra em {caminho.name}")
        corpo = _corpo(glifos, t["letras"]) or 10.0
        palavras = [p for linha in _linhas(glifos, t["letras"]) for p in _palavras_da_linha(linha, t, corpo)]
        _colar_expoentes(palavras)
        saida.append(palavras + _marcadores(pagina))
    return saida
