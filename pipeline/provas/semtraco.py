"""Estruturas que a prova alinha só com espaços: valores em colunas, colunas de associação e texto numerado."""

from __future__ import annotations

import re
from collections import Counter
from dataclasses import replace

from .extrair import Linha, juntar
from .palavra import Palavra
from .tabelas import DATA, LANCAMENTO, Tabela, eh_numero, emendar, rotulo_continua

_VALOR = re.compile(
    r"^[=]?\s*\(?[-–−+]?\s*\(?\s*(?:(?:R|US|ES)?\$|€)?\s*[-–]?\(?\d[\d.,/]*\)?"      # número, com moeda e sinal
    r"(?:\s?(?:%|[a-zçãéíº³²]+(?:/[a-z]+)?)){0,4}\)?[;.,]?$|^[-–—]$|^zero\s\w+$")   # unidade: "36.000 unidades"
_CONTA = re.compile(r"^((?:D|C|D[ÉE]BITO|CR[ÉE]DITO|D[ée]bito|Cr[ée]dito)(?::|(?=\s?[–-]\s)|(?=\s[A-ZÀ-Ú])))\s?[–-]?\s*(\S.*)$")
_PONTOS = re.compile(r"\.{4,}|…{2,}")


# --- pontilhado ------------------------------------------------------------------------------------

def _copia(p: Palavra, texto: str, x0: float, x1: float, colada: bool) -> Palavra:
    return replace(p, texto=texto, x0=x0, x1=x1, colada=colada)


def limpar_pontilhado(linha: Linha) -> Linha:
    """"Caixa ........ R$ 20,00" perde os pontos e fica com um espaço largo entre o nome e o valor."""
    if not _PONTOS.search(linha.texto) and not re.search(r"(?:\.\s){4,}", linha.texto):
        return linha
    novas: list[Palavra] = []
    for p in linha.palavras:
        if re.fullmatch(r"[.…]+", p.texto) and (len(p.texto) >= 4 or novas and p.x0 - novas[-1].x1 < 6 and len(linha.palavras) > 8):
            continue
        m = re.match(r"^(.*?)(?:\.{4,}|…{2,})(.*)$", p.texto)
        if not m:
            novas.append(p)
            continue
        largura = 0.5 * p.tam
        if m[1]:
            novas.append(_copia(p, m[1], p.x0, min(p.x0 + largura * len(m[1]), p.x1), p.colada))
        if m[2].strip("."):
            x0 = max(p.x1 - largura * len(m[2]), (novas[-1].x1 if novas else p.x0) + 14)
            novas.append(_copia(p, m[2].lstrip("."), x0, max(p.x1, x0 + 1), False))
    if not novas or not re.search(r"\w", juntar(novas)):
        return linha
    # O valor que vinha colado aos pontos agora é outra palavra.
    for a, b in zip(novas, novas[1:]):
        if b.x0 - a.x1 > 8:
            b.colada = False
    return Linha(linha.pagina, novas)


def limpar_pontilhados(linhas: list[Linha]) -> list[Linha]:
    """Limpa todas as linhas. Se um nome comprido invade a coluna dos valores, afasta os valores para a direita."""
    novas = [limpar_pontilhado(li) for li in linhas]
    com_pontos = [n is not li and len(n.palavras) > 1 for n, li in zip(novas, linhas)]
    i = 0
    while i < len(novas):
        fim = i
        while fim < len(novas) and com_pontos[fim]:
            fim += 1
        if fim - i >= 2:
            # O maior espaço da linha limpa é onde estavam os pontos.
            cortes = [max(range(1, len(li.palavras)), key=lambda k: li.palavras[k].x0 - li.palavras[k - 1].x1) for li in novas[i:fim]]
            nome = max(li.palavras[k - 1].x1 for li, k in zip(novas[i:fim], cortes))
            valor = min(li.palavras[k].x0 for li, k in zip(novas[i:fim], cortes))
            if valor - nome < 12:
                passo = nome - valor + 30
                for n, k in enumerate(cortes, i):
                    ps = novas[n].palavras
                    novas[n] = Linha(novas[n].pagina, [*ps[:k], *(replace(p, x0=p.x0 + passo, x1=p.x1 + passo) for p in ps[k:])])
        i = max(fim, i + 1)
    return novas


# --- pedaços da linha ------------------------------------------------------------------------------

def pedacos(linha: Linha, vao: float = 11) -> list[list[Palavra]]:
    """Divide a linha nos espaços largos. Em linha justificada, com todos os espaços largos, não divide."""
    ps = linha.palavras
    vaos = [b.x0 - a.x1 for a, b in zip(ps, ps[1:]) if not b.colada]
    if len(vaos) >= 3 and max(vaos) <= min(2.2 * min(vaos), 32):
        return [ps]
    partes = [[ps[0]]]
    for a, b in zip(ps, ps[1:]):
        if b.x0 - a.x1 >= vao and not b.colada and not (a.texto == "(" and b.texto.startswith(")")):
            partes.append([b])
        else:
            partes[-1].append(b)
    return [q for p in partes for q in _valores_vizinhos(p)]


def _valores_vizinhos(parte: list[Palavra]) -> list[list[Palavra]]:
    """"R$ 18.000,00 R$ 16.000,00" são dois valores, mesmo com pouco espaço entre eles."""
    for k in range(1, len(parte)):
        if parte[k].x0 - parte[k - 1].x1 >= 0.42 * parte[k].tam and eh_valor(juntar(parte[:k])) and all(
                eh_valor(juntar(q)) for q in _valores_vizinhos(parte[k:])):
            return [parte[:k], *_valores_vizinhos(parte[k:])]
    return [parte]


def eh_valor(texto: str) -> bool:
    return bool(_VALOR.match(texto.strip()))


def _perto(a: Linha, b: Linha, folga: float = 2.9) -> bool:
    return a.pagina == b.pagina and 0 < b.base - a.base <= folga * max(a.tam, b.tam)


# --- valores em colunas ------------------------------------------------------------------------------

def _x_dos_valores(partes: list[list[Palavra]]) -> float:
    """Onde começa a primeira das colunas finais que só têm valores."""
    x = partes[-1][0].x0
    for p in reversed(partes[1:]):
        if not eh_valor(juntar(p)):
            break
        x = p[0].x0
    return x


def _alinhada(linha: Linha, vizinha: list[list[Palavra]]) -> list[list[Palavra]] | None:
    """Rótulo comprido, quase encostado no valor: vale o alinhamento com os valores da linha vizinha."""
    ps, partes = linha.palavras, []
    for coluna in reversed([c for c in vizinha[1:] if eh_valor(juntar(c))]):
        for k in range(len(ps) - 1, 0, -1):
            cel = ps[k:]
            alinhada = (abs(cel[0].x0 - coluna[0].x0) <= 4 or abs(cel[-1].x1 - coluna[-1].x1) <= 4
                        or abs(cel[0].x0 + cel[-1].x1 - coluna[0].x0 - coluna[-1].x1) <= 6)
            if alinhada and ps[k].x0 - ps[k - 1].x1 >= 0.38 * ps[k].tam and eh_valor(juntar(cel)):
                partes.insert(0, cel)
                ps = ps[:k]
                break
    return [ps, *partes] if partes else None


def partes_das_linhas(linhas: list[Linha]) -> tuple[list[list[list[Palavra]]], list[bool]]:
    """Os pedaços de cada linha e quais linhas terminam em valor."""
    partes = [pedacos(li) for li in linhas]
    valor = [len(p) >= 2 and eh_valor(juntar(p[-1])) for p in partes]
    for ordem in (range(len(linhas)), reversed(range(len(linhas)))):
        for i in ordem:
            for v in (i - 1, i + 1):
                if not valor[i] and 0 <= v < len(linhas) and valor[v] and abs(linhas[v].base - linhas[i].base) < 3 * linhas[i].tam and (
                        linhas[v].pagina == linhas[i].pagina and (achadas := _alinhada(linhas[i], partes[v]))):
                    partes[i], valor[i] = achadas, True
    return partes, valor


def _valores(linhas: list[Linha]) -> list[tuple[int, int, int]]:
    """Trechos em que as linhas terminam com valores alinhados. O extra é o número de linhas de cabeçalho."""
    partes, valor = partes_das_linhas(linhas)
    lancamento = [bool(LANCAMENTO.match(li.texto)) for li in linhas]
    saida, i, n = [], 0, len(linhas)
    while i < n:
        if not valor[i]:
            i += 1
            continue
        ini = fim = i
        xv = _x_dos_valores(partes[i])
        j = i + 1
        while j < n and _perto(linhas[j - 1], linhas[j]) and j - fim <= 3:
            if valor[j]:
                fim, xv = j, min(xv, _x_dos_valores(partes[j]))
            elif linhas[j].x1 >= xv - 2 or linhas[j].texto.endswith(":"):
                break
            j += 1
        # O rótulo da última linha pode continuar abaixo do valor.
        while (fim + 1 < n and _perto(linhas[fim], linhas[fim + 1], 1.7) and linhas[fim + 1].x1 < xv - 2
               and (lancamento[fim + 1] or re.match(r"[a-zà-ú(]", linhas[fim + 1].texto) and not re.search(r"[.;:]$", juntar(partes[fim][0])))):
            fim += 1
        # Rótulo partido ou lançamento sem valor logo acima do primeiro valor.
        while ini > 0 and _perto(linhas[ini - 1], linhas[ini], 1.7) and linhas[ini - 1].x1 < xv + 4 and not linhas[ini - 1].texto.endswith(":") and (
                lancamento[ini - 1] and lancamento[ini]
                or linhas[ini - 1].texto.startswith("•") and not linhas[ini].texto.startswith("•")
                or re.match(r"[a-zà-ú]", linhas[ini].texto) and re.match(r"[•A-ZÀ-Ú(]", linhas[ini - 1].texto)):
            ini -= 1
        cabecalho = 0
        while cabecalho < 3 and ini > 0 and _perto(linhas[ini - 1], linhas[ini]) and _titulo_de_colunas(partes[ini - 1], linhas[ini - 1], xv):
            ini, cabecalho = ini - 1, cabecalho + 1
        if not cabecalho:
            # "Ativo" e "Circulante" entre o cabeçalho e o primeiro valor.
            k = ini
            while k > 0 and ini - k < 4 and _perto(linhas[k - 1], linhas[k]) and len(partes[k - 1]) == 1 and linhas[k - 1].x1 < xv - 2 and (
                    len(linhas[k - 1].palavras) <= 5 and not linhas[k - 1].texto.endswith((":", ".", ";"))):
                k -= 1
            if 0 < k < ini and _perto(linhas[k - 1], linhas[k]) and _titulo_de_colunas(partes[k - 1], linhas[k - 1], xv):
                ini, cabecalho = k - 1, 1
        quantos = sum(valor[ini:fim + 1])
        if quantos >= 2 or (quantos and fim > ini and all(lancamento[ini + cabecalho:fim + 1])):
            saida.append((ini, fim + 1, cabecalho))
        i = fim + 1
    return saida


def _titulo_de_colunas(partes: list[list[Palavra]], linha: Linha, xv: float) -> bool:
    """"Contas | Saldo Atual" ou "31.12.2011 | 31.12.2010" em cima das colunas de valores."""
    if linha.texto.endswith((":", ".", ";", ",")) or len(linha.palavras) > 14:
        return False
    if len(partes) >= 2:
        return all(len(p) <= 7 for p in partes) and linha.x1 > xv
    return linha.x0 > xv - 45


def _colunas(linhas: list[Linha], partes: list[list[list[Palavra]]]) -> list[float]:
    """Faixas verticais livres em todas as linhas, com espaço largo em boa parte delas."""
    ocupado = sorted((p.x0, p.x1) for li in linhas for p in li.palavras)
    livres, fim = [], ocupado[0][1]
    for a, b in ocupado[1:]:
        if a - fim >= 2.5:
            livres.append((fim, a))
        fim = max(fim, b)
    cortes = []
    for a, b in livres:
        dos_dois_lados = [(li, ps) for li, ps in zip(linhas, partes) if li.x0 < a + 1 and li.x1 > b - 1]
        largos = sum(any(p[-1].x1 <= a + 1 and q[0].x0 >= b - 1 for p, q in zip(ps, ps[1:])) for _, ps in dos_dois_lados)
        # Coluna colada à anterior, mas com começo sempre na mesma posição.
        inicios = Counter(round(min(p.x0 for p in li.palavras if p.x0 >= b - 1)) for li, _ in dos_dois_lados)
        alinhadas = max(inicios.values(), default=0) >= max(3, 0.6 * len(dos_dois_lados)) and b - a >= 4
        if dos_dois_lados and (largos >= max(1, 0.5 * len(dos_dois_lados)) or alinhadas):
            cortes.append((a + b) / 2)
    # Corte no meio de um texto só: nenhuma linha tem espaço largo ali, nem o que vem depois se alinha.
    k = 0
    while k < len(cortes):
        vizinhas = [(c[k][-1], c[k + 1][0], ps) for c, ps in ((_celulas(li, cortes), ps) for li, ps in zip(linhas, partes)) if c[k] and c[k + 1]]
        inicios = Counter(round(b.x0 / 2) for _, b, _ in vizinhas)
        alinhadas = len(vizinhas) >= max(2, 0.5 * len(linhas)) and max(inicios.values()) >= 0.6 * len(vizinhas)
        if vizinhas and not alinhadas and not any(any(p[-1] is a and q[0] is b for p, q in zip(ps, ps[1:])) for a, b, ps in vizinhas):
            del cortes[k]
        else:
            k += 1
    return cortes


def _celulas(linha: Linha, cortes: list[float]) -> list[list[Palavra]]:
    saida: list[list[Palavra]] = [[] for _ in range(len(cortes) + 1)]
    for p in linha.palavras:
        saida[sum(p.xm > c for c in cortes)].append(p)
    return saida


def _celulas_do_rotulo(linha: Linha, cortes: list[float], limite: float) -> list[list[Palavra]]:
    """Linha sem valor: o rótulo pode entrar no espaço dos valores sem mudar de coluna."""
    ultima = max(0, sum(c < limite for c in cortes) - 1)
    saida: list[list[Palavra]] = [[] for _ in range(len(cortes) + 1)]
    for parte in pedacos(linha):
        inicio = sum(parte[0].xm > c for c in cortes)
        for p in parte:
            saida[min(sum(p.xm > c for c in cortes), max(inicio, ultima))].append(p)
    return saida


def tabela_de_valores(linhas: list[Linha], cabecalho: int) -> Tabela:
    corpo = linhas[cabecalho:]
    partes, com_valor = (lista[cabecalho:] for lista in partes_das_linhas(linhas))
    cortes = _colunas([li for li, v in zip(corpo, com_valor) if v], [p for p, v in zip(partes, com_valor) if v])
    ncol = len(cortes) + 1
    marcador = any(li.texto.startswith("•") for li in corpo)
    esquerda = min(li.x0 for li in corpo)
    limite = min((_x_dos_valores(p) for p, v in zip(partes, com_valor) if v), default=9999)

    grade: list[list[str]] = []
    pendente: Linha | None = None   # última linha sem valor, à espera da continuação
    anterior_valor = False
    for li, tem in zip(corpo, com_valor):
        cel = [juntar(c) for c in (_celulas(li, cortes) if tem else _celulas_do_rotulo(li, cortes, limite))]
        item = li.texto.startswith("•")
        if pendente and not item and (rotulo_continua(pendente, li, limite) or marcador and not LANCAMENTO.match(li.texto)):
            grade[-1] = [emendar(a, b) for a, b in zip(grade[-1], cel)]
            pendente = None if tem else li
        elif not tem and anterior_valor and not item and not LANCAMENTO.match(li.texto) and (
                re.match(r"[a-zà-ú]|\((?![-–−+=])", li.texto) or li.x0 > esquerda + 6 and not marcador):
            grade[-1] = [emendar(a, b) for a, b in zip(grade[-1], cel)]
            continue
        else:
            grade.append(cel)
            pendente = None if tem else li
        anterior_valor = tem

    n_cab = 0
    if cabecalho:
        topo = [""] * ncol
        for li in linhas[:cabecalho]:
            for p in pedacos(li, 8):
                c = sum((p[0].x0 + p[-1].x1) / 2 > x for x in cortes)
                topo[c] = f"{topo[c]} {juntar(p)}".strip()
        grade.insert(0, topo)
        n_cab = 1
    grade = _enxugar(grade)
    if not n_cab:
        primeira = grade[0][1:]
        datas = any(primeira) and all(DATA.match(c) for c in primeira if c)
        negrito = corpo[0].negrito and not all(li.negrito for li in corpo)
        n_cab = int(datas or negrito and not any(re.search(r"\$|\d\.\d{3}", c) for c in primeira))
    return Tabela(linhas[0].pagina, min(li.x0 for li in linhas), linhas[0].y0, max(li.x1 for li in linhas), linhas[-1].y1,
                  grade, n_cab, origem="alinhamento", palavras=[p for li in linhas for p in li.palavras])


def _enxugar(grade: list[list[str]]) -> list[list[str]]:
    """Tira a coluna de marcadores e junta a coluna de sinais, "(-)" ou "(=)", ao rótulo."""
    colunas = [list(c) for c in zip(*grade)]
    colunas = [c for c in colunas if any(x and x != "•" for x in c)]
    if len(colunas) > 2 and all(re.fullmatch(r"\([-–−+=]\)|", x) for x in colunas[0]):
        colunas[1] = [f"{a} {b}".strip() for a, b in zip(colunas[0], colunas[1])]
        del colunas[0]
    for c in reversed(range(len(colunas) - 1)):
        if len(colunas) > 2 and all(re.fullmatch(r"\(?(?:R|US|ES)?\$|", x) for x in colunas[c]):
            colunas[c:c + 2] = [[f"{a} {b}".strip() for a, b in zip(colunas[c], colunas[c + 1])]]
    if len(colunas) == 2 and sum(bool(_CONTA.match(x)) for x in colunas[0]) >= max(2, 0.6 * len(colunas[0])):
        partes = [_CONTA.match(x) for x in colunas[0]]
        colunas[:1] = [[m[1] if m else "" for m in partes], [m[2] if m else x for m, x in zip(partes, colunas[0])]]
    colunas[0] = [re.sub(r"^•\s*", "", x) for x in colunas[0]]
    # Valores em sequência, como numa lista, costumam terminar com ponto e vírgula.
    colunas[-1] = [re.sub(r"(?<=\d)[;.]$", "", x) for x in colunas[-1]]
    return [list(li) for li in zip(*colunas)]


# --- colunas de associação -----------------------------------------------------------------------------

def _parenteses(linha: Linha) -> list[float]:
    """Posições de um "( )" vazio na linha."""
    ps = linha.palavras
    return [ps[k].x0 for k in range(len(ps)) if ps[k].texto == "()" or ps[k].texto == "(" and k + 1 < len(ps) and ps[k + 1].texto.startswith(")")]


def _lados(linha: Linha, x: float) -> tuple[list[Palavra], list[Palavra]] | None:
    """Palavras à esquerda e à direita de x, ou nada se alguma atravessa a divisa."""
    if any(p.x0 < x - 3 and p.x1 > x + 1 for p in linha.palavras):
        return None
    esquerda, direita = [p for p in linha.palavras if p.x1 <= x + 1], [p for p in linha.palavras if p.x1 > x + 1]
    if esquerda and direita and direita[0].x0 - esquerda[-1].x1 < 1:
        return None
    return esquerda, direita


def _titulo_das_colunas(lados: tuple[list[Palavra], list[Palavra]]) -> bool:
    e, d = lados
    return bool(e and d) and len(e) <= 5 and len(d) <= 5 and d[0].x0 - e[-1].x1 >= 8 and not re.search(r"[.,:;]$", juntar(d))


def _associacoes(linhas: list[Linha]) -> list[tuple[int, int, float]]:
    """Coluna de termos à esquerda e coluna de definições com "( )" à direita."""
    marcas = [(x, i) for i, li in enumerate(linhas) for x in _parenteses(li)[:1]]
    if len(marcas) < 2:
        return []
    meio = sorted(marcas)[len(marcas) // 2][0]
    marcas = [(x, i) for x, i in marcas if abs(x - meio) <= 12]
    x, ini, fim = min(m[0] for m in marcas), min(m[1] for m in marcas), max(m[1] for m in marcas)
    lados = [_lados(li, x) for li in linhas]
    if len(marcas) < 2 or None in lados[ini:fim + 1]:
        return []
    while ini > 0 and _perto(linhas[ini - 1], linhas[ini]) and (acima := lados[ini - 1]) and (
            not acima[0] or _titulo_das_colunas(acima) or not acima[1] and _ITEM.match(juntar(acima[0]))):
        ini -= 1
    while fim + 1 < len(linhas) and _perto(linhas[fim], linhas[fim + 1], 1.9) and (abaixo := lados[fim + 1]) and (
            abaixo[1] or _perto(linhas[fim], linhas[fim + 1], 1.45)):
        fim += 1
    termos = sum(bool(par[0] and _ITEM.match(juntar(par[0]) + " ")) for par in lados[ini:fim + 1])
    return [(ini, fim + 1, x)] if termos >= 2 else []


_ITEM = re.compile(r"^\(?\d{1,2}\)?\s?[.)–-]?(?=\s)|^\(?[IVX]{1,4}\)?\s?[.)–-]?(?=\s)|^\(?[A-Ea-e][.)]")


def associacao(linhas: list[Linha], x: float) -> list[list[list[Linha]]]:
    """Duas listas: os itens da coluna da esquerda e os da direita, cada item com as suas linhas."""
    lados = [_lados(li, x) for li in linhas]
    saida = []
    for lado, padrao in ((0, _ITEM), (1, re.compile(r"^\(\s*\)"))):
        itens: list[list[Linha]] = []
        for li, par in zip(linhas, lados):
            if not par[lado]:
                continue
            nova = Linha(li.pagina, list(par[lado]))
            nova.palavras[0].colada = False
            if not itens or padrao.match(nova.texto):
                itens.append([nova])
            else:
                itens[-1].append(nova)
        saida.append(itens)
    return saida


# --- itens identificados por letra ou número ------------------------------------------------------------------

def _identificados(linhas: list[Linha]) -> list[tuple[int, int, int]]:
    """"Evento | Descrição" e, embaixo, "A | Aquisição de mercadorias", "B | …". O extra diz se há cabeçalho."""
    partes = [pedacos(li) for li in linhas]
    inicio = [i for i, p in enumerate(partes) if len(p) >= 2 and re.fullmatch(r"[A-Z]|\d{1,2}", juntar(p[0]))]
    if len(inicio) < 3:
        return []
    nomes = [juntar(partes[i][0]) for i in inicio]
    seguidos = nomes == [chr(65 + k) for k in range(len(nomes))] or nomes == [str(k + 1) for k in range(len(nomes))]
    x = partes[inicio[0]][1][0].x0
    if not seguidos or any(abs(partes[i][1][0].x0 - x) > 2 for i in inicio):
        return []
    ini, fim = inicio[0], inicio[-1]
    if any(i not in inicio and linhas[i].x0 < x - 2 for i in range(ini, fim)):
        return []
    while fim + 1 < len(linhas) and _perto(linhas[fim], linhas[fim + 1], 1.5) and linhas[fim + 1].x0 >= x - 2:
        fim += 1
    acima = linhas[ini - 1].palavras if ini and _perto(linhas[ini - 1], linhas[ini]) else []
    titulo = len(acima) <= 6 and any(abs(b.x0 - x) <= 12 and a.x1 < x - 2 for a, b in zip(acima, acima[1:]))
    return [(ini - titulo, fim + 1, int(titulo))]


def tabela_de_itens(linhas: list[Linha], cabecalho: int) -> dict:
    inicio = pedacos(linhas[cabecalho])[1][0].x0
    grade: list[list[str]] = []
    for n, li in enumerate(linhas):
        x = inicio - (13 if n < cabecalho else 3)
        cel = [juntar([p for p in li.palavras if p.x0 < x]), juntar([p for p in li.palavras if p.x0 >= x])]
        if cel[0]:
            grade.append(cel)
        else:
            grade[-1][1] += " " + cel[1]
    return {"cabecalho": cabecalho, "linhas": grade}


# --- texto com linhas numeradas ---------------------------------------------------------------------------

def _numeradas(linhas: list[Linha]) -> list[tuple[int, int, None]]:
    """Texto de Português com o número da linha na margem, em toda linha ou de cinco em cinco."""
    numeros = {i: int(li.palavras[0].texto) for i, li in enumerate(linhas)
               if re.fullmatch(r"\d{1,3}", li.palavras[0].texto) and len(li.palavras) > 1}
    desvios = Counter(n - i for i, n in numeros.items())
    if not desvios:
        return []
    desvio, vezes = desvios.most_common(1)[0]
    certos = [i for i, n in numeros.items() if n - i == desvio]
    if vezes < 5:
        return []
    ini, fim = min(certos), max(certos)
    toda_linha = len(certos) >= 0.8 * (fim - ini + 1)
    if not toda_linha:
        recuo = min(linhas[i].palavras[1].x0 for i in certos)
        while fim + 1 < len(linhas) and linhas[fim + 1].x0 >= recuo - 4 and _continua_o_texto(linhas[fim], linhas[fim + 1]):
            fim += 1
    return [(ini, fim + 1, None)]


def _continua_o_texto(a: Linha, b: Linha) -> bool:
    return b.pagina != a.pagina or b.base - a.base <= 1.45 * a.tam


def texto_numerado(linhas: list[Linha]) -> dict:
    saida = []
    for li in linhas:
        ps = li.palavras
        if re.fullmatch(r"\d{1,3}", ps[0].texto) and len(ps) > 1 and ps[1].x0 - ps[0].x1 > 3:
            saida.append([ps[0].texto, juntar([replace(ps[1], colada=False), *ps[2:]])])
        else:
            saida.append(["", li.texto])
    return {"tipo": "texto_numerado", "linhas": saida}


# --- busca ---------------------------------------------------------------------------------------------------

def janelas(linhas: list[Linha]) -> list[tuple[int, int, str, object]]:
    """Trechos que não são texto corrido: início, fim, tipo e o que cada tipo precisa para ser montado."""
    achadas: list[tuple[int, int, str, object]] = []
    for tipo, busca in (("numeradas", _numeradas), ("associacao", _associacoes), ("itens", _identificados), ("valores", _valores)):
        for a, b, extra in busca(linhas):
            if not any(a < f and i < b for i, f, *_ in achadas):
                achadas.append((a, b, tipo, extra))
    return sorted(achadas, key=lambda j: j[0])


# --- cabeçalho fora da moldura ---------------------------------------------------------------------------------

def cabecalho_acima(linhas: list[Linha], t: Tabela) -> tuple[int, Tabela]:
    """Títulos de coluna logo acima do primeiro traço entram na tabela. Devolve quantas linhas foram usadas."""
    if len(t.xs) < 3:
        return 0, t
    ncol, usadas, topo = len(t.xs) - 1, 0, t.y0
    celulas: list[list[str]] = [[] for _ in range(ncol)]
    for li in reversed(linhas[-3:]):
        if (li.pagina != t.pagina or not -0.9 * li.tam < topo - li.base < 1.9 * li.tam or li.x0 < t.xs[0] - 8 or li.x1 > t.xs[-1] + 8
                or li.texto.endswith((":", ".", ";"))):
            break
        partes, colunas = pedacos(li, 7), []
        for p in partes:
            c = next((c for c in range(ncol) if p[0].x0 >= t.xs[c] - 5 and p[-1].x1 <= t.xs[c + 1] + 5), None)
            colunas.append(c)
        if None in colunas or len(set(colunas)) < len(colunas):
            break
        for p, c in zip(partes, colunas):
            celulas[c].insert(0, juntar(p))
        usadas, topo = usadas + 1, li.y0
    if sum(map(bool, celulas)) < min(2, ncol):
        return 0, t
    primeira = [" ".join(c) for c in celulas]
    mesclas = [[m[0] + 1, *m[1:]] for m in t.mesclas]
    return usadas, replace(t, linhas=[primeira, *t.linhas], cabecalho=1 + (t.cabecalho if not any(eh_numero(c) for c in t.linhas[0]) else 0),
                           mesclas=mesclas)
