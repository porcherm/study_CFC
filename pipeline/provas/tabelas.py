"""Reconstrói tabelas em linhas e colunas, a partir dos traços desenhados ou do alinhamento do texto."""

from __future__ import annotations

import re
from dataclasses import dataclass, field

from .extrair import Linha, Pagina, Palavra, em_linhas, juntar

_NUMERO = re.compile(r"^\(?-?(?:R\$|US\$)?\s*-?\(?\d[\d.,]*\)?\s*%?\)?[;.]?$|^[-–—]$")
_ROTULO = re.compile(r"^[A-ZÀ-Ú][^:]{2,40}: ")
_PONTILHADO = re.compile(r"^(?P<rotulo>.*?\S)\s*(?:\.\s?){4,}\s*(?P<valor>\S.*)$")


@dataclass
class Tabela:
    pagina: int
    x0: float
    y0: float
    x1: float
    y1: float
    linhas: list[list[str]]
    cabecalho: int = 0
    mesclas: list[list[int]] = field(default_factory=list)  # [linha, coluna, nº de linhas, nº de colunas]
    origem: str = "tracos"
    palavras: list[Palavra] = field(default_factory=list)
    faixas: list[tuple[float, float]] = field(default_factory=list)  # altura de cada linha na página

    def recorte(self, ini: int, fim: int) -> Tabela:
        """As linhas de ini até fim, como uma tabela separada."""
        y0, y1 = self.faixas[ini][0], self.faixas[fim - 1][1]
        return Tabela(self.pagina, self.x0, y0, self.x1, y1, self.linhas[ini:fim], 0,
                      [[m[0] - ini, *m[1:]] for m in self.mesclas if ini <= m[0] and m[0] + m[2] <= fim], self.origem,
                      [p for p in self.palavras if y0 - 1 <= p.ym <= y1 + 1], self.faixas[ini:fim])

    def como_dict(self) -> dict:
        d = {"cabecalho": self.cabecalho, "linhas": self.linhas}
        if self.mesclas:
            d["mesclas"] = self.mesclas
        return d


def eh_numero(texto: str) -> bool:
    return bool(_NUMERO.match(texto.strip()))


def _agrupar(valores: list[float], folga: float) -> list[float]:
    grupos: list[list[float]] = []
    for v in sorted(valores):
        if grupos and v - grupos[-1][-1] <= folga:
            grupos[-1].append(v)
        else:
            grupos.append([v])
    return [sum(g) / len(g) for g in grupos]


# --- tabelas com traços ------------------------------------------------------------------------

def _componentes(hs: list[tuple], vs: list[tuple]) -> list[tuple[list[tuple], list[tuple]]]:
    """Junta os traços que se tocam. Sem traço vertical, junta os horizontais de mesma largura e próximos."""
    nos = [("h", h) for h in hs] + [("v", v) for v in vs]
    pai = list(range(len(nos)))

    def raiz(i):
        while pai[i] != i:
            pai[i] = pai[pai[i]]
            i = pai[i]
        return i

    com_vertical = set()
    for i, h in enumerate(hs):
        for j, v in enumerate(vs, len(hs)):
            if h[1] - 3 <= v[0] <= h[2] + 3 and v[1] - 3 <= h[0] <= v[2] + 3:
                pai[raiz(i)] = raiz(j)
                com_vertical.add(i)
    soltos = [i for i in range(len(hs)) if i not in com_vertical]
    for k, i in enumerate(soltos):
        for j in soltos[k + 1:]:
            a, b = hs[i], hs[j]
            if abs(a[1] - b[1]) < 5 and abs(a[2] - b[2]) < 5 and abs(a[0] - b[0]) < 75:
                pai[raiz(i)] = raiz(j)
    grupos: dict[int, tuple[list, list]] = {}
    for i, (t, n) in enumerate(nos):
        grupos.setdefault(raiz(i), ([], []))[0 if t == "h" else 1].append(n)
    return list(grupos.values())


def _texto_celula(palavras: list[Palavra], x1: float) -> str:
    """Junta as linhas da célula; mantém a quebra quando ela não foi causada pela largura."""
    linhas = em_linhas(palavras, 0)
    partes = [linhas[0].texto] if linhas else []
    for antes, li in zip(linhas, linhas[1:]):
        primeira = li.palavras[0]
        cabia = antes.x1 + (primeira.x1 - primeira.x0) + 8 < x1
        quebra = cabia and re.match(r"[A-ZÀ-Ú0-9(•-]", li.texto) and not re.search(r"[-–(/]$|\b(?:de|da|do|e|a|o)$", antes.texto)
        numeros = eh_numero(antes.texto) and eh_numero(li.texto)
        rotulos = _ROTULO.match(antes.texto) and _ROTULO.match(li.texto)
        partes.append(("\n" if quebra or numeros or rotulos else " ") + li.texto)
    return "".join(partes)


def _todas_alinhadas(celulas: list[list[Palavra]]) -> bool:
    """Todas as colunas têm o mesmo número de linhas, nas mesmas alturas: são várias linhas da tabela."""
    porcol = [[li.base for li in em_linhas(c, 0)] for c in celulas if c]
    return len(porcol) >= 2 and len(porcol[0]) >= 2 and all(
        len(c) == len(porcol[0]) and all(abs(a - b) <= 3 for a, b in zip(c, porcol[0])) for c in porcol)


def _separar_linhas_sem_traco(celulas: list[list[Palavra]]) -> list[list[list[Palavra]]] | None:
    """Faixa alta, sem traço entre as linhas do corpo: cada valor numérico abre uma linha."""
    porcol = [em_linhas(c, 0) for c in celulas]
    numericas = [ls for ls in porcol if len(ls) >= 2 and sum(eh_numero(li.texto) for li in ls) >= 0.7 * len(ls)]
    if not numericas or sum(len(ls) >= 2 for ls in porcol) < 2:
        return None
    bases = _agrupar([li.base for ls in numericas for li in ls], 4)
    if len(bases) < 2:
        return None
    saida = [[[] for _ in celulas] for _ in bases]
    for c, ls in enumerate(porcol):
        for li in ls:
            # Rótulo quebrado em duas linhas pertence ao valor da mesma altura ou ao seguinte.
            alvo = next((i for i, b in enumerate(bases) if li.base <= b + 4), len(bases) - 1)
            saida[alvo][c] += li.palavras
    return saida


def _montar(pagina: Pagina, hs, vs, palavras: list[Palavra]) -> Tabela | None:
    esquerda, direita = min(h[1] for h in hs), max(h[2] for h in hs)
    ys = _agrupar([h[0] for h in hs], 3)
    if vs:
        ys = _agrupar(ys + [min(v[1] for v in vs), max(v[2] for v in vs)], 3)
    if len(ys) < 2:
        return None
    internas = [v for v in vs if esquerda + 6 < v[0] < direita - 6]
    if internas:
        xs = _agrupar([v[0] for v in vs] + [esquerda, direita], 4)
    else:
        xs = _agrupar([q for h in hs for q in h[3]] + [esquerda, direita], 4)
    dentro = [p for p in palavras if xs[0] - 2 <= p.xm <= xs[-1] + 2 and ys[0] - 1 <= p.ym <= ys[-1] + 1]
    if len(xs) < 3 and dentro:
        xs = _colunas_pelo_texto(em_linhas(dentro, 0), xs[0], xs[-1])
    if len(xs) < 3 or not dentro:
        return None

    ncol = len(xs) - 1
    faixas = [(ys[i], ys[i + 1]) for i in range(len(ys) - 1)]
    grade: list[list[list[Palavra]]] = [[[] for _ in range(ncol)] for _ in faixas]
    atravessa = [set() for _ in faixas]
    for p in dentro:
        li = next((i for i, (a, b) in enumerate(faixas) if a - 1 <= p.ym <= b + 1), None)
        co = next((i for i in range(ncol) if p.xm <= xs[i + 1]), ncol - 1)
        if li is None:
            continue
        grade[li][co].append(p)
        for k in range(1, ncol):
            if p.x0 < xs[k] - 3 and p.x1 > xs[k] + 3:
                atravessa[li].add(k)

    # Uma faixa sem traço interno pode guardar várias linhas de valores.
    alturas = [len(em_linhas([p for c in linha for p in c], 0)) for linha in grade]
    novas, novas_faixas, novas_atr, posicoes = [], [], [], []
    for i, linha in enumerate(grade):
        separavel = alturas[i] >= 2 and (len(faixas) <= 4 or _todas_alinhadas(linha))
        partes = _separar_linhas_sem_traco(linha) if separavel else None
        for parte in partes or [linha]:
            novas.append(parte)
            novas_faixas.append(faixas[i] if not partes else None)
            novas_atr.append(atravessa[i])
            ps = [p for c in parte for p in c]
            posicoes.append((min(p.y0 for p in ps), max(p.y1 for p in ps)) if partes and ps else faixas[i])
    grade, faixas, atravessa = novas, novas_faixas, novas_atr

    mesclas: list[list[int]] = []
    dono: dict[tuple[int, int], tuple[int, int]] = {}
    for i, faixa in enumerate(faixas):
        c = 0
        while c < ncol:
            fim = c + 1
            while fim < ncol and (fim in atravessa[i] or (
                    internas and faixa and not _coberto(vs, xs[fim], (faixa[0] + faixa[1]) / 2))):
                fim += 1
            if fim - c > 1:
                mesclas.append([i, c, 1, fim - c])
                for k in range(c + 1, fim):
                    grade[i][c] += grade[i][k]
                    grade[i][k] = []
            c = fim
    if internas:
        for c in range(ncol):
            i = 0
            while i < len(faixas):
                fim = i + 1
                while fim < len(faixas) and faixas[i] and faixas[fim] and not _coberto(
                        hs, faixas[fim][0], (xs[c] + xs[c + 1]) / 2):
                    fim += 1
                if fim - i > 1 and not any(m[0] in range(i, fim) and m[1] <= c < m[1] + m[3] for m in mesclas):
                    mesclas.append([i, c, fim - i, 1])
                    for k in range(i + 1, fim):
                        grade[i][c] += grade[k][c]
                        grade[k][c] = []
                i = fim

    textos = [[_texto_celula(c, xs[k + 1]) if c else "" for k, c in enumerate(linha)] for linha in grade]
    negritos = [all(p.negrito for c in linha for p in c) and any(linha) for linha in grade]
    vazias = [i for i, linha in enumerate(textos) if not any(linha)]
    textos, negritos, mesclas = _sem_linhas(textos, negritos, mesclas, vazias)
    posicoes = [p for i, p in enumerate(posicoes) if i not in vazias]
    if len(textos) < 2 or sum(any(li[c] for li in textos) for c in range(ncol)) < 2:
        return None
    return Tabela(pagina.numero, xs[0], ys[0], xs[-1], ys[-1], textos, _cabecalho(textos, negritos, mesclas), sorted(mesclas),
                  palavras=dentro, faixas=posicoes)


def _coberto(tracos: list[tuple], pos: float, meio: float) -> bool:
    return any(abs(t[0] - pos) <= 3.5 and t[1] - 1 <= meio <= t[2] + 1 for t in tracos)


def _sem_linhas(textos, negritos, mesclas, fora):
    if not fora:
        return textos, negritos, mesclas
    novo = {i: k for k, i in enumerate(i for i in range(len(textos)) if i not in fora)}
    mesclas = [[novo[m[0]], m[1], sum(k in novo for k in range(m[0], m[0] + m[2])), m[3]] for m in mesclas if m[0] in novo]
    return ([t for i, t in enumerate(textos) if i in novo], [n for i, n in enumerate(negritos) if i in novo],
            [m for m in mesclas if m[2] > 1 or m[3] > 1])


def _cabecalho(textos: list[list[str]], negritos: list[bool], mesclas=()) -> int:
    titulo = any(m[0] == 0 and m[3] == len(textos[0]) for m in mesclas)
    if sum(map(bool, textos[0])) < 2 and not titulo:
        return 0  # só a primeira célula preenchida: é um rótulo de grupo
    n = 0
    while n < len(textos) - 1 and negritos[n]:
        n += 1
    if n and n < len(textos):
        return n if not all(negritos) else 1
    primeira = [c for c in textos[0] if c]
    segunda = [c for c in textos[1] if c]
    return int(len(primeira) > 1 and not any(eh_numero(c) for c in primeira) and any(eh_numero(c) for c in segunda))


# --- tabelas sem traços ------------------------------------------------------------------------

def _colunas_pelo_texto(linhas: list[Linha], esquerda: float, direita: float, vao: float = 9) -> list[float]:
    """Limites de coluna: faixas verticais em que nenhuma linha tem texto."""
    ocupado = sorted((p.x0, p.x1) for li in linhas for p in li.palavras)
    if not ocupado:
        return [esquerda, direita]
    limites, fim = [esquerda], ocupado[0][1]
    for a, b in ocupado[1:]:
        if a - fim >= vao:
            limites.append((a + fim) / 2)
        fim = max(fim, b)
    return limites + [direita]


def _pedacos(linha: Linha, vao: float = 14) -> list[list[Palavra]]:
    partes = [[linha.palavras[0]]]
    for p in linha.palavras[1:]:
        if p.x0 - partes[-1][-1].x1 >= vao:
            partes.append([p])
        else:
            partes[-1].append(p)
    return partes


def lista_pontilhada(linhas: list[Linha]) -> Tabela | None:
    """"Caixa ........ R$ 20.000,00" em linhas seguidas vira uma tabela de duas colunas."""
    dados, pendente = [], ""
    for li in linhas:
        m = _PONTILHADO.match(li.texto)
        if not m:
            pendente = f"{pendente} {li.texto}".strip()
            continue
        rotulo = f"{pendente} {m['rotulo']}".strip()
        dados.append([re.sub(r"\s*[:.]$", "", rotulo), re.sub(r"[;.]$", "", m["valor"].strip())])
        pendente = ""
    if len(dados) < 2 or pendente:
        return None
    return Tabela(linhas[0].pagina, min(li.x0 for li in linhas), linhas[0].y0, max(li.x1 for li in linhas), linhas[-1].y1,
                  dados, 0, origem="pontilhado", palavras=[p for li in linhas for p in li.palavras])


def tem_pontilhado(linha: Linha) -> bool:
    return bool(_PONTILHADO.match(linha.texto))


def lista_alinhada(linhas: list[Linha]) -> Tabela | None:
    """Linhas seguidas com colunas alinhadas por espaço, sem nenhum traço."""
    esquerda, direita = min(li.x0 for li in linhas), max(li.x1 for li in linhas)
    xs = _colunas_pelo_texto(linhas, esquerda, direita)
    if len(xs) < 3:
        return None
    textos = [["" for _ in xs[1:]] for _ in linhas]
    for i, li in enumerate(linhas):
        for c in range(len(xs) - 1):
            textos[i][c] = juntar([p for p in li.palavras if xs[c] <= p.xm < xs[c + 1] or (c == len(xs) - 2 and p.xm >= xs[c])])
    negritos = [li.negrito for li in linhas]
    return Tabela(linhas[0].pagina, esquerda, linhas[0].y0, direita, linhas[-1].y1, textos, _cabecalho(textos, negritos),
                  origem="alinhamento", palavras=[p for li in linhas for p in li.palavras])


def tem_colunas(linha: Linha) -> bool:
    partes = _pedacos(linha)
    return len(partes) >= 2 and any(eh_numero(juntar(p)) for p in partes[1:])


# --- página ------------------------------------------------------------------------------------

def achar(pagina: Pagina) -> list[Tabela]:
    """Tabelas com traços da página. As palavras usadas saem das linhas de texto."""
    palavras = [p for li in pagina.linhas for p in li.palavras]
    tabelas = []
    for hs, vs in _componentes(pagina.horizontais, pagina.verticais):
        if len(hs) >= 2 or (hs and vs):
            t = _montar(pagina, hs or [], vs, palavras) if hs else None
            if t:
                tabelas.append(t)
    usadas = {id(p) for t in tabelas for p in t.palavras}
    if usadas:
        pagina.linhas = em_linhas([p for p in palavras if id(p) not in usadas], pagina.numero)
    return sorted(tabelas, key=lambda t: t.y0)
