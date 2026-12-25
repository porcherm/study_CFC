"""Reconstrói em linhas e colunas as tabelas desenhadas com traços."""

from __future__ import annotations

import re
from dataclasses import dataclass, field

from . import hifens
from .extrair import Linha, Pagina, Palavra, em_linhas

_NUMERO = re.compile(r"^\(?-?(?:R\$|US\$)?\s*-?\(?\d[\d.,]*\)?\s*%?\)?[;.]?$|^[-–—]$")
DATA = re.compile(r"^(?:\d{1,2}[ºo°]?[./]\d{1,2}[./][\dX]{2,4}|[12]\d{3}|20X\d|\d{1,2}[./]\d{4}|[A-ZÀ-Ú]?[a-zç]+[/ ]\d{2,4})$")
_ROTULO = re.compile(r"^[A-ZÀ-Ú][^:]{2,40}: ")
# Palavra que nunca encerra frase nem rótulo: a linha seguinte é continuação.
LIGACAO = re.compile(r"(?:^|\s)(?:d[eoa]s?|e|[ao]s?|em|n[oa]s?|com|para|por|pel[oa]s?|que|ou|sobre|entre|até|aos?|às?|uma?|sem|sob)$")
LANCAMENTO = re.compile(r"^(?:D|C|D[ÉE]BITO|CR[ÉE]DITO|D[ée]bito|Cr[ée]dito)\b\s?[:–-]?(?=\s)")
_ITEM = re.compile(r"(?:[a-z]|[IVX]{1,4}|\d{1,2})[.)]\s")
_MINUSCULA = re.compile(r"[a-zà-ú]|\((?![-–−+=])")
_MOEDA = re.compile(r"\(?(?:R|US|ES)?\$|")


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
    xs: list[float] = field(default_factory=list)                    # limites das colunas

    def recorte(self, ini: int, fim: int) -> Tabela:
        """As linhas de ini até fim, como uma tabela separada."""
        y0, y1 = self.faixas[ini][0], self.faixas[fim - 1][1]
        return Tabela(self.pagina, self.x0, y0, self.x1, y1, self.linhas[ini:fim], 0,
                      [[m[0] - ini, *m[1:]] for m in self.mesclas if ini <= m[0] and m[0] + m[2] <= fim], self.origem,
                      [p for p in self.palavras if y0 - 1 <= p.ym <= y1 + 1], self.faixas[ini:fim], self.xs)

    def como_dict(self) -> dict:
        # Marcador de lista é enfeite dentro da tabela: as linhas já separam os itens.
        d = {"cabecalho": self.cabecalho, "linhas": [[re.sub(r"^[•·]\s*", "", c) if c.count("•") < 2 else c for c in li] for li in self.linhas]}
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


# --- rótulos -----------------------------------------------------------------------------------

def emendar(a: str, b: str) -> str:
    """Junta duas linhas da mesma célula, resolvendo o hífen de fim de linha."""
    ultima, primeira = a.split(" ")[-1], b.split(" ")[0]
    if re.search(r"[^\W\d_]-$", ultima) and re.match(r"\w", primeira):
        return a[:len(a) - len(ultima)] + hifens.unir(ultima, primeira) + b[len(primeira):]
    return f"{a} {b}".strip()


def rotulo_cheio(li: Linha, limite: float) -> bool:
    """O rótulo vai até perto dos valores ou termina no meio da frase: continua na linha de baixo."""
    return li.x1 > limite - 45 or bool(LIGACAO.search(li.texto))


def rotulo_continua(a: Linha, b: Linha, limite: float) -> bool:
    """A linha b continua o rótulo começado em a, que ficou sem valor? O limite é onde começam os valores."""
    if LANCAMENTO.match(b.texto) or b.texto.startswith("•") or a.x0 > b.x0 + 20:
        return False  # outro lançamento, outro item ou título centralizado
    if all(p.sublinhado for p in a.palavras) and not all(p.sublinhado for p in b.palavras):
        return False
    cheio = rotulo_cheio(a, limite)
    if re.match(r"a [A-ZÀ-Ú]", b.texto) and not cheio:
        return False  # "a Bancos": conta creditada, na forma antiga do lançamento
    return cheio or bool(_MINUSCULA.match(b.texto))


def unir_valor_centralizado(linhas: list[Linha]) -> list[Linha]:
    """Rótulo em duas linhas com o valor no meio da altura: o valor sobe para a primeira."""
    saida: list[Linha] = []
    for i, li in enumerate(linhas):
        a, b = saida[-1] if saida else None, linhas[i + 1] if i + 1 < len(linhas) else None
        if (a and b and a.pagina == li.pagina == b.pagina and li.base - a.base < 0.85 * li.tam and b.base - li.base < 0.85 * li.tam
                and _cabem_no_vao(li, a, b)):
            a.palavras = sorted([*a.palavras, *li.palavras], key=lambda p: p.x0)
        else:
            saida.append(Linha(li.pagina, list(li.palavras)))
    return saida


def _cabem_no_vao(li: Linha, a: Linha, b: Linha) -> bool:
    """As linhas a e b ficam entre duas palavras de li, ou antes da primeira."""
    x0, x1 = min(a.x0, b.x0), max(a.x1, b.x1)
    antes, depois = [p for p in li.palavras if p.x1 < x0 - 4], [p for p in li.palavras if p.x0 > x1 + 4]
    return bool(depois) and len(antes) + len(depois) == len(li.palavras) and any(re.search(r"\d", p.texto) for p in depois)


# --- tabelas com traços ------------------------------------------------------------------------

def _mesma_tabela(a: tuple, b: tuple, linhas: list[Linha], com_moldura: bool) -> bool:
    """Dois traços horizontais soltos são da mesma tabela? Texto corrido no meio ou colunas diferentes dizem que não.

    Com um deles já preso a traços verticais, as colunas precisam coincidir, ou haver só um título entre os dois.
    """
    if abs(a[2] - b[2]) >= 5:
        return False
    curto, longo = sorted((a, b), key=lambda t: t[2] - t[1])
    alto, baixo, esquerda, direita = min(a[0], b[0]), max(a[0], b[0]), longo[1], max(a[2], b[2])
    dentro = [_agrupar([q for q in t[3] if esquerda + 6 < q < direita - 6], 4) for t in (a, b)]
    # O traço de cima pode pular a primeira coluna, que não tem título.
    if curto[1] - esquerda >= 5 and not (curto[0] == alto and baixo - alto < 40 and any(
            abs(curto[1] - q) < 5 for q in _agrupar(list(longo[3]), 4))):
        return False
    entre = [li for li in linhas if alto < li.base < baixo]
    if any(li.x0 < esquerda - 8 or li.x1 > direita + 8 for li in entre):
        return False
    comuns = sum(any(abs(q - r) <= 5 for r in dentro[1]) for q in dentro[0])
    iguais = all(dentro) and comuns >= 0.6 * min(map(len, dentro))
    if baixo - alto >= 75:
        return iguais and not any(_corrida(li) for li in entre)
    if not all(dentro):
        # Uma linha curta entre o risco e a moldura é o título da tabela.
        titulo = len(entre) == 1 and entre[0].x1 - entre[0].x0 < 0.75 * (direita - esquerda)
        return not com_moldura or titulo and baixo - alto < 24
    return iguais


def _corrida(li: Linha) -> bool:
    """Linha de texto comum: várias palavras sem nenhum espaço de coluna."""
    return len(li.palavras) >= 9 and all(b.x0 - a.x1 < 1.2 * b.tam for a, b in zip(li.palavras, li.palavras[1:]))


def _componentes(hs: list[tuple], vs: list[tuple], linhas: list[Linha]) -> list[tuple[list[tuple], list[tuple]]]:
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
    for i in soltos:
        for j in range(len(hs)):
            if i != j and _mesma_tabela(hs[i], hs[j], linhas, j in com_vertical):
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
        item = _ITEM.match(li.texto) and (cabia or re.search(r"[.;:]$", antes.texto))
        quebra = item or cabia and re.match(r"[A-ZÀ-Ú0-9(•-]", li.texto) and not re.search(r"[-–(/]$|\b(?:de|da|do|e|a|o)$", antes.texto)
        numeros = eh_numero(antes.texto) and eh_numero(li.texto)
        rotulos = _ROTULO.match(antes.texto) and _ROTULO.match(li.texto)
        if quebra or numeros or rotulos:
            partes.append(li.texto)
        else:
            partes[-1] = emendar(partes[-1], li.texto)
    return "\n".join(partes)


def _todas_alinhadas(celulas: list[list[Palavra]]) -> bool:
    """Todas as colunas têm o mesmo número de linhas, nas mesmas alturas: são várias linhas da tabela."""
    porcol = [[li.base for li in em_linhas(c, 0)] for c in celulas if c]
    return len(porcol) >= 2 and len(porcol[0]) >= 2 and all(
        len(c) == len(porcol[0]) and all(abs(a - b) <= 3 for a, b in zip(c, porcol[0])) for c in porcol)


def _separar_linhas_sem_traco(celulas: list[list[Palavra]], limite: float, aberta: bool) -> list[list[list[Palavra]]] | None:
    """Faixa alta, sem traço entre as linhas do corpo: cada valor numérico abre uma linha.

    Tabela aberta não tem traço vertical: foi digitada linha a linha, e o nome sem valor é título de grupo.
    """
    porcol = [em_linhas(c, 0) for c in celulas]
    numericas = [ls for ls in porcol if len(ls) >= 2 and sum(eh_numero(li.texto) for li in ls) >= 0.7 * len(ls)]
    if aberta and not numericas:
        com_titulo = [ls for ls in porcol if len(ls) >= 2 and not eh_numero(ls[0].texto) and all(eh_numero(li.texto) for li in ls[1:])]
        um_valor = [ls for ls in porcol[1:] if len(ls) == 1 and eh_numero(ls[0].texto)]
        numericas = com_titulo if len(com_titulo) >= 2 else um_valor
        if numericas is um_valor and (len(porcol[0]) < 2 or any(rotulo_continua(a, b, limite) for a, b in zip(porcol[0], porcol[0][1:]))):
            return None
    elif sum(len(ls) >= 2 for ls in porcol) < 2:
        return None
    if not numericas:
        return None
    bases = _agrupar([li.base for ls in numericas for li in ls], 4)
    if len(bases) < 2 and not aberta:
        return None
    # Rótulo sem valor na mesma altura: continua na linha de baixo, continua a de cima ou é um título.
    rotulos = porcol[0] if porcol[0] not in numericas else []
    altura = [next((b for b in bases if abs(b - li.base) <= 4), None) for li in rotulos]
    com_valor = [b is not None for b in altura]
    for k in reversed(range(len(rotulos))):
        if altura[k] is None:
            if k and com_valor[k - 1] and _MINUSCULA.match(rotulos[k].texto) and rotulos[k].base - rotulos[k - 1].base < 1.5 * rotulos[k].tam:
                altura[k] = altura[k - 1]
            elif k + 1 < len(rotulos) and rotulo_continua(rotulos[k], rotulos[k + 1], limite) or k + 1 == len(rotulos) and rotulos[k].base < bases[-1]:
                altura[k] = altura[k + 1] if k + 1 < len(rotulos) else next(b for b in bases if b >= rotulos[k].base)
            else:
                altura[k] = rotulos[k].base
    bases = sorted({*bases, *altura})
    saida = [[[] for _ in celulas] for _ in bases]
    for li, b in zip(rotulos, altura):
        saida[bases.index(b)][0] += li.palavras
    for c, ls in enumerate(porcol):
        for li in ls if c or not rotulos else []:
            alvo = next((i for i, b in enumerate(bases) if li.base <= b + 4), len(bases) - 1)
            saida[alvo][c] += li.palavras
    return saida


def _colunas_de_numeros(dentro: list[Palavra], xs: list[float]) -> list[float]:
    """Os traços marcam só parte das colunas: divide a que tem dois valores lado a lado em quase toda linha."""
    novos = list(xs)
    for esquerda, direita in zip(xs, xs[1:]):
        linhas = em_linhas([p for p in dentro if esquerda < p.xm <= direita], 0)
        limites = _colunas_pelo_texto(linhas, esquerda, direita, 3)[1:-1]
        for x in limites:
            lados = [([p for p in li.palavras if p.xm < x], [p for p in li.palavras if p.xm > x]) for li in linhas]
            duplas = sum(bool(a and b) and eh_numero(a[-1].texto) and eh_numero(b[0].texto) for a, b in lados)
            if duplas >= 2 and duplas >= 0.5 * len(linhas):
                novos.append(x)
    return sorted(novos)


def _separar_titulos(faixas: list[tuple[float, float]], dentro: list[Palavra], hs, xs: list[float]):
    """Título centralizado sobre várias colunas vira uma faixa própria. Devolve também as colunas que ele ocupa."""
    novas, titulos = [], {}
    for topo, fundo in faixas:
        linhas = em_linhas([p for p in dentro if topo - 1 <= p.ym <= fundo + 1], 0)
        riscos = [(h[1], h[2]) for h in hs if abs(h[0] - topo) < 4 or abs(h[0] - fundo) < 4] + [(xs[0], xs[-1])]
        for k, li in enumerate(linhas):
            inteira = all(b.x0 - a.x1 < 0.9 * b.tam for a, b in zip(li.palavras, li.palavras[1:]))
            risco = next((r for r in riscos if abs(li.x0 + li.x1 - r[0] - r[1]) < 12), None)
            if not inteira or not risco or sum(eh_numero(p.texto) for p in li.palavras) >= 2:
                break
            c0 = min(range(len(xs) - 1), key=lambda c: abs(xs[c] - risco[0]))
            c1 = min(range(1, len(xs)), key=lambda c: abs(xs[c] - risco[1]))
            if c1 - c0 < 2 or any(xs[c] - 2 <= li.x0 and li.x1 <= xs[c + 1] + 2 and k + 1 < len(linhas) and any(
                    xs[c] - 2 <= p.x0 and p.x1 <= xs[c + 1] + 2 and abs(p.xm - li.x0 / 2 - li.x1 / 2) < 25 for p in linhas[k + 1].palavras)
                    for c in range(len(xs) - 1)):
                break  # é só o título de uma coluna que fica no meio da tabela
            corte = (li.base + linhas[k + 1].base - 0.75 * linhas[k + 1].tam) / 2 if k + 1 < len(linhas) else fundo
            titulos[len(novas)] = (c0, c1)
            novas.append((topo, corte))
            topo = corte
        if topo < fundo:
            novas.append((topo, fundo))
    return novas, titulos


def _montar(pagina: Pagina, hs, vs, palavras: list[Palavra]) -> Tabela | None:
    esquerda, direita = min(h[1] for h in hs), max(h[2] for h in hs)
    ys = _agrupar([h[0] for h in hs], 3)
    if vs:
        ys = _agrupar(ys + [min(v[1] for v in vs), max(v[2] for v in vs)], 3)
    if len(ys) < 2:
        return None
    internas = [v for v in vs if esquerda + 6 < v[0] < direita - 6]
    if internas and max(sum(v[2] - v[1] for v in internas if abs(v[0] - w[0]) <= 4) for w in internas) < 0.4 * (ys[-1] - ys[0]):
        internas, vs = [], [v for v in vs if v not in internas]  # borda de um fundo colorido, não divisão de coluna
    if internas:
        xs = _agrupar([v[0] for v in vs] + [esquerda, direita], 4)
    else:
        xs = _agrupar([q for h in hs for q in h[3]] + [esquerda, direita], 4)
    dentro = [p for p in palavras if xs[0] - 2 <= p.xm <= xs[-1] + 2 and ys[0] - 1 <= p.ym <= ys[-1] + 1]
    if len(xs) < 3 and dentro:
        xs = _colunas_pelo_texto(em_linhas(dentro, 0), xs[0], xs[-1])
    if len(xs) < 3 or not dentro:
        return None
    if not internas:
        xs = _colunas_de_numeros(dentro, xs)

    ncol = len(xs) - 1
    faixas = [(ys[i], ys[i + 1]) for i in range(len(ys) - 1)]
    faixas, titulos = _separar_titulos(faixas, dentro, hs, xs) if not internas else (faixas, {})
    grade: list[list[list[Palavra]]] = [[[] for _ in range(ncol)] for _ in faixas]
    atravessa = [set() for _ in faixas]
    for p in dentro:
        li = next((i for i, (a, b) in enumerate(faixas) if a - 1 <= p.ym <= b + 1), None)
        if li is None:
            continue
        if li in titulos:
            grade[li][titulos[li][0]].append(p)
            atravessa[li].update(range(titulos[li][0] + 1, titulos[li][1]))
            continue
        co = next((i for i in range(ncol) if p.xm <= xs[i + 1]), ncol - 1)
        grade[li][co].append(p)
        for k in range(1, ncol):
            if p.x0 < xs[k] - 3 and p.x1 > xs[k] + 3:
                atravessa[li].add(k)

    # Uma faixa sem traço interno pode guardar várias linhas de valores.
    alturas = [len(em_linhas([p for c in linha for p in c], 0)) for linha in grade]
    novas, novas_faixas, novas_atr, posicoes = [], [], [], []
    for i, linha in enumerate(grade):
        separavel = alturas[i] >= 2 and (len(faixas) <= 4 or _todas_alinhadas(linha))
        partes = _separar_linhas_sem_traco(linha, xs[1], not internas) if separavel else None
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
    textos, mesclas, xs = _juntar_moeda(*_sem_colunas_vazias(textos, mesclas, xs))
    if len(textos) < 2 or len(textos[0]) < 2:
        return None
    return Tabela(pagina.numero, xs[0], ys[0], xs[-1], ys[-1], textos, _cabecalho(textos, negritos, mesclas), sorted(mesclas),
                  palavras=dentro, faixas=posicoes, xs=xs)


def _coberto(tracos: list[tuple], pos: float, meio: float) -> bool:
    return any(abs(t[0] - pos) <= 3.5 and t[1] - 1 <= meio <= t[2] + 1 for t in tracos)


def _sem_linhas(textos, negritos, mesclas, fora):
    if not fora:
        return textos, negritos, mesclas
    novo = {i: k for k, i in enumerate(i for i in range(len(textos)) if i not in fora)}
    mesclas = [[novo[m[0]], m[1], sum(k in novo for k in range(m[0], m[0] + m[2])), m[3]] for m in mesclas if m[0] in novo]
    return ([t for i, t in enumerate(textos) if i in novo], [n for i, n in enumerate(negritos) if i in novo],
            [m for m in mesclas if m[2] > 1 or m[3] > 1])


def _sem_colunas_vazias(textos, mesclas, xs):
    """Tira a coluna sem texto nenhum, que é só o espaço entre duas bordas."""
    for c in reversed(range(len(xs) - 1)):
        if len(xs) > 3 and not any(li[c] for li in textos):
            textos = [li[:c] + li[c + 1:] for li in textos]
            mesclas = [[m[0], m[1] - (m[1] > c), m[2], m[3] - (m[1] <= c < m[1] + m[3])] for m in mesclas]
            mesclas = [m for m in mesclas if m[3] and (m[2] > 1 or m[3] > 1)]
            xs = xs[:c + 1] + xs[c + 2:] if c else xs[:1] + xs[2:]
    return textos, mesclas, xs


def _juntar_moeda(textos, mesclas, xs):
    """Coluna que só tem "R$" faz parte do valor ao lado."""
    for c in reversed(range(len(xs) - 2)):
        coluna = [li[c] for li in textos if not any(m[1] <= c < m[1] + m[3] and textos[m[0]] is li for m in mesclas)]
        if len(xs) > 3 and any(coluna) and all(_MOEDA.fullmatch(x) for x in coluna):
            textos = [[*li[:c], f"{li[c]} {li[c + 1]}".strip(), *li[c + 2:]] for li in textos]
            mesclas = [[m[0], m[1] - (m[1] > c), m[2], m[3] - (m[1] <= c and m[1] + m[3] > c + 1)] for m in mesclas]
            mesclas = [m for m in mesclas if m[2] > 1 or m[3] > 1]
            xs = xs[:c + 1] + xs[c + 2:]
    return textos, mesclas, xs


def tem_valores(celulas: list[str]) -> bool:
    """A linha tem números que não são ano nem data: é linha de dados, não cabeçalho."""
    return any(eh_numero(c) and re.search(r"\d", c) and not DATA.match(c) for c in celulas[1:])


def _cabecalho(textos: list[list[str]], negritos: list[bool], mesclas=()) -> int:
    """Quantas linhas do topo são cabeçalho: títulos na largura toda e nomes de coluna."""
    inteiras = {m[0] for m in mesclas if m[3] == len(textos[0])}
    n, fim = 0, len(textos) - 1
    while n < fim and n in inteiras and not textos[n][0].endswith(":"):
        n += 1
    if n == fim or _so_o_rotulo(textos[n]):
        return n
    inicio = n
    # Célula que ocupa duas linhas no topo: os nomes de coluna têm dois andares.
    andares = max((m[2] for m in mesclas if m[0] == n), default=1)
    if 1 < andares <= fim - n and not tem_valores(textos[n]):
        return n + andares
    while n < fim and negritos[n] and not tem_valores(textos[n]) and n not in inteiras:
        menos = sum(map(bool, textos[n])) < sum(map(bool, textos[n - 1]))
        if n > inicio and textos[n][0] and menos:
            break  # nome de grupo, como "Ativo Circulante"
        n += 1
    if n > inicio:
        return n if not all(negritos) else inicio + 1
    linha, seguinte = textos[n], textos[n + 1]
    colunas = not tem_valores(linha) and (sum(map(bool, linha)) > 1 or not linha[0])
    return n + (colunas and (any(eh_numero(c) for c in seguinte) or _maiusculas(linha) and not _maiusculas(seguinte)))


def _maiusculas(celulas: list[str]) -> bool:
    return all(c == c.upper() for c in celulas) and any(re.search(r"[A-ZÀ-Ú]{4}", c) for c in celulas)


def _so_o_rotulo(celulas: list[str]) -> bool:
    """Só a primeira célula preenchida: é o nome de um grupo de linhas."""
    return bool(celulas[0]) and not any(celulas[1:])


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


# --- página ------------------------------------------------------------------------------------

def _regua_do_numero(h: tuple, linhas: list[Linha]) -> bool:
    """Risco de margem a margem logo abaixo do número da questão, nas provas da FGV."""
    return h[2] - h[1] > 400 and any(re.fullmatch(r"\d{1,2}", li.texto) and 0 < h[0] - li.base < 14 and li.x0 - h[1] < 12 for li in linhas)


def _tirar_sublinhado_falso(pagina: Pagina) -> None:
    """Risco bem mais largo que o texto é borda de tabela, não sublinhado."""
    for li in pagina.linhas:
        if any(p.sublinhado for p in li.palavras) and any(
                0 < h[0] - li.base < 0.4 * li.tam and h[1] <= li.x0 + 2 and h[2] >= li.x1 - 2 and h[2] - h[1] > li.x1 - li.x0 + 30
                for h in pagina.horizontais):
            for p in li.palavras:
                p.sublinhado = False


def achar(pagina: Pagina) -> list[Tabela]:
    """Tabelas com traços da página. As palavras usadas saem das linhas de texto."""
    _tirar_sublinhado_falso(pagina)
    palavras = [p for li in pagina.linhas for p in li.palavras]
    horizontais = [h for h in pagina.horizontais if not _regua_do_numero(h, pagina.linhas)]
    tabelas = []
    for hs, vs in _componentes(horizontais, pagina.verticais, pagina.linhas):
        if len(hs) >= 2 or (hs and vs):
            t = _montar(pagina, hs or [], vs, palavras) if hs else None
            if t:
                tabelas.append(t)
    usadas = {id(p) for t in tabelas for p in t.palavras}
    if usadas:
        pagina.linhas = em_linhas([p for p in palavras if id(p) not in usadas], pagina.numero)
    return sorted(tabelas, key=lambda t: t.y0)
