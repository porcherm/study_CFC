"""Monta o texto final de cada campo: parágrafos em Markdown, com tabelas e figuras à parte.

O texto leva as marcas {{tabela:1}} e {{figura:1}} no lugar em que cada uma aparece na prova.
"""

from __future__ import annotations

import re
from collections import Counter
from dataclasses import dataclass, field
from itertools import groupby

from . import hifens, semtraco
from .extrair import Linha, Palavra
from .separar import Bruta, Figura, Item
from .tabelas import LIGACAO, Tabela, unir_valor_centralizado

# Começo de item de lista. O texto segue o marcador, com espaço.
MARCADOR = re.compile(
    r"^(?:[•–—-]\s|\(\s*[VFvf]?\s*\)|\(?[IVX]{1,5}\)?\s?[.)–-](?=\s|$)|\(?\d{1,2}\)?\s?[.)–](?=\s\D|$)|\(\d{1,2}\)|\(?[a-eA-E]\)|"
    r"(?:Item|Afirmativa|Asserção|Situação|Evento)\s[IVX\d]+\s?[:.–-])")
_FIM_DE_FRASE = re.compile(r"[.:;!?…][”\"’')\]]*$")
_LANCAMENTO = re.compile(r"^(?:D|C|D[ÉE]BITO|CR[ÉE]DITO|D[ée]bito|Cr[ée]dito)\s?[:–-]?\s")
_ABREVIADO = re.compile(r"(?:\b(?:n|l|p|pp|art|arts|inc|v|vol|fl|fls|cap|linhas?|itens|item|questão|questões)[.ºo°]*|§)$", re.I)
_ENDERECO = re.compile(r"(?:https?://|www\.)\S*$")
_ORDINAIS = {"o": "º", "a": "ª", "os": "ºs", "as": "ªs"}
_PONTAS = " .,;:!?…“”\"'‘’«»•–—-<>"


@dataclass
class Montada:
    apoio_md: str = ""
    enunciado_md: str = ""
    alternativas: dict[str, str] = field(default_factory=dict)
    tabelas: list[dict] = field(default_factory=list)
    figuras: list[Figura] = field(default_factory=list)
    avisos: list[str] = field(default_factory=list)


@dataclass(slots=True)
class _Trecho:
    """Um pedaço de texto com estilo uniforme."""
    texto: str
    colado: bool
    estilo: tuple[bool, bool, bool, str]  # negrito, itálico, sublinhado, posição ("", "sup" ou "sub")


# --- parágrafos ----------------------------------------------------------------------------------

def _trechos(linha: Linha) -> list[_Trecho]:
    tam, base = linha.tam, linha.base
    saida = []
    for n, p in enumerate(linha.palavras):
        posicao = ""
        if p.tam < 0.82 * tam and re.search(r"\w", p.texto):
            posicao = "sup" if base - p.base > 0.12 * tam else "sub" if p.base - base > 0.08 * tam else ""
        saida.append(_Trecho(p.texto, p.colada and n > 0, (p.negrito, p.italico, p.sublinhado, posicao)))
    return _uniformizar(saida)


def _uniformizar(trechos: list[_Trecho]) -> list[_Trecho]:
    """Uma palavra tem um estilo só, o da maioria das letras; e "n" seguido de "o" elevado vira "nº"."""
    saida: list[_Trecho] = []
    letras: Counter = Counter()
    for t in trechos:
        a = saida[-1] if saida else None
        if a and t.colado and t.estilo[3] == "sup" and t.texto in _ORDINAIS and re.search(r"(?:\bn|\d)$", a.texto, re.I):
            a.texto += _ORDINAIS[t.texto]
        elif a and t.colado and t.estilo[3] == a.estilo[3] and a.texto[-1].isalpha() and t.texto[0].isalpha():
            letras[t.estilo] += len(t.texto)
            a.texto, a.estilo = a.texto + t.texto, letras.most_common(1)[0][0]
        else:
            saida.append(t)
            letras = Counter({t.estilo: len(t.texto)})
    return saida


def _primeira_palavra(linha: Linha) -> float:
    """Largura do começo da linha que não pode ser separado: "R$ 500,00" quebra inteiro."""
    ps, fim = linha.palavras, 0
    while fim + 1 < len(ps) and (ps[fim + 1].colada or re.fullmatch(r"R\$|n[ºo.°]+|art\.|§|\(", ps[fim].texto)):
        fim += 1
    return ps[fim].x1 - ps[0].x0


class Texto:
    """Junta linhas em parágrafos, com base na margem direita da prova."""

    def __init__(self, direita: float, justificado: bool):
        self.direita, self.justificado = direita, justificado

    def novo_paragrafo(self, a: Linha, b: Linha, passo: float, atual: list[Linha]) -> bool:
        texto_a, texto_b = a.texto, b.texto
        marcador = bool(MARCADOR.match(texto_b)) and texto_a.count("(") <= texto_a.count(")") and not _ABREVIADO.search(texto_a)
        minuscula = bool(re.match(r"[a-zà-ú]", texto_b)) and not marcador and not re.match(r"https?:|www\.", texto_b)
        frase = bool(_FIM_DE_FRASE.search(texto_a)) or bool(re.search(r";\s(?:e|ou)$", texto_a))
        if re.search(r"[a-zà-ú]-$", texto_a) and minuscula:
            return False
        sobra = self.direita - a.x1
        cabia = sobra > _primeira_palavra(b) + 0.25 * b.tam + 1.5 or (self.justificado and sobra > 6 and len(a.palavras) > 2)
        if marcador and (frase or cabia or MARCADOR.match(atual[0].texto) or a.pagina == b.pagina and b.x0 - a.x0 > 4):
            return True
        if _LANCAMENTO.match(texto_b) and (_LANCAMENTO.match(texto_a) or cabia):
            return True
        if not frase and LIGACAO.search(texto_a) and not (cabia and re.match(r"[A-ZÀ-Ú][a-zà-ú]", texto_b)):
            return False
        if a.pagina == b.pagina:
            pulo = b.base - a.base
            if pulo > passo + max(1.5, 0.12 * b.tam) and not (minuscula and not frase and not cabia):
                return True
            if frase and a.negrito != b.negrito and (a.negrito or not any(p.negrito for p in a.palavras)):
                return True
            # Item de lista recuado: voltar à margem do marcador encerra o item.
            primeira = atual[0]
            recuo = atual[-1].x0 if len(atual) > 1 else primeira.palavras[min(1, len(primeira.palavras) - 1)].x0
            if MARCADOR.match(primeira.texto) and b.x0 < recuo - 5 and b.x0 <= primeira.x0 + 3 and (frase or len(atual) > 1):
                return True
            if frase and b.x0 > a.x0 + 8 and not minuscula and not MARCADOR.match(texto_a):
                return True
        if cabia:
            return not minuscula or bool(re.search(r"[;:]$|;\s(?:e|ou)$", texto_a))
        return False

    def paragrafos(self, linhas: list[Linha]) -> list[list[Linha]]:
        if not linhas:
            return []
        pulos = [round(b.base - a.base, 1) for a, b in zip(linhas, linhas[1:]) if a.pagina == b.pagina and 0 < b.base - a.base < 2 * b.tam]
        saida = [[linhas[0]]]
        for a, b in zip(linhas, linhas[1:]):
            # O passo usual é o menor pulo frequente entre linhas do mesmo tamanho de letra.
            passo = min((p for p in pulos if p >= 0.95 * b.tam), default=1.3 * b.tam)
            if self.novo_paragrafo(a, b, max(passo, 1.1 * b.tam), saida[-1]):
                saida.append([b])
            else:
                saida[-1].append(b)
        return saida

    def juntar(self, linhas: list[Linha]) -> list[_Trecho]:
        """Emenda as linhas do parágrafo, resolvendo o hífen de fim de linha."""
        saida: list[_Trecho] = []
        for li in linhas:
            novos = _trechos(li)
            if saida and novos:
                a, b = saida[-1], novos[0]
                if re.search(r"[^\W\d_]-$", a.texto) and re.match(r"\w", b.texto):
                    a.texto = hifens.unir(a.texto, b.texto)
                    novos = novos[1:]
                elif _ENDERECO.search(a.texto) and re.fullmatch(r"[\w%=&?#~+.,/-]*[/.=-][\w%=&?#~+.,/-]*\)?[.;]?", b.texto):
                    a.texto += b.texto
                    novos = novos[1:]
            saida += novos
        return saida


# --- Markdown --------------------------------------------------------------------------------------

def _escapar(texto: str) -> str:
    return re.sub(r"([\\*_`<>])", r"\\\1", texto).replace("](", "]\\(")


_SINAIS = (("**", "**"), ("*", "*"), ("<u>", "</u>"))
_Letra = tuple[str, tuple[bool, bool, bool, str]]


def _entre_parenteses(texto: str) -> bool:
    """Diz se o primeiro parêntese só fecha no último caractere."""
    nivel = 0
    for k, c in enumerate(texto, 1):
        nivel += (c == "(") - (c == ")")
        if nivel == 0:
            return texto.startswith("(") and k == len(texto)
    return False


def _miolo(texto: str) -> tuple[int, int]:
    """Parte do texto que recebe o estilo: espaços, pontuação e parênteses das pontas ficam de fora."""
    a, b = 0, len(texto)
    while a < b:
        meio = texto[a:b]
        falta = meio.count("(") - meio.count(")")
        if _entre_parenteses(meio):
            a, b = a + 1, b - 1
        elif meio[0] in _PONTAS or meio[0] == "(" and falta > 0 or meio[0] == ")":
            a += 1
        elif meio[-1] in _PONTAS or meio[-1] == ")" and falta < 0 or meio[-1] == "(":
            b -= 1
        else:
            break
    return (a, b) if re.search(r"\w", texto[a:b]) else (0, 0)


def _com_sinais(letras: list[_Letra], nivel: int = 0) -> str:
    """Um estilo dentro do outro: negrito por fora, depois itálico, sublinhado e posição."""
    saida = ""
    for estilo, grupo in groupby(letras, key=lambda x: x[1][nivel]):
        trecho = list(grupo)
        if nivel == 3:
            texto = _escapar("".join(c for c, _ in trecho))
            saida += f"<{estilo}>{texto}</{estilo}>" if estilo else texto
            continue
        a, b = _miolo("".join(c for c, _ in trecho)) if estilo else (0, 0)
        if a < b:
            abre, fecha = _SINAIS[nivel]
            saida += _com_sinais(trecho[:a], nivel + 1) + abre + _com_sinais(trecho[a:b], nivel + 1) + fecha
        saida += _com_sinais(trecho[b:], nivel + 1)
    return saida


def markdown(trechos: list[_Trecho], sem_negrito: bool) -> str:
    letras: list[_Letra] = []
    for t in trechos:
        estilo = (t.estilo[0] and not sem_negrito, *t.estilo[1:])
        if letras and not t.colado:
            letras.append((" ", (*(x and y for x, y in zip(letras[-1][1][:3], estilo)), "")))
        letras += [(c, estilo) for c in t.texto]
    texto = re.sub(r"\s+", " ", _com_sinais(letras)).strip()
    texto = re.sub(r"\(\s*\)", "( )", texto)
    if texto.startswith("•"):
        return "- " + texto[1:].strip()
    texto = re.sub(r"^(\d{1,3})([.)])(?=\s)", r"\1\\\2", texto)
    return re.sub(r"^([-+#])(?=\s|#)", r"\\\1", texto)


# --- campos ------------------------------------------------------------------------------------------

class Montador:
    """Monta os campos de uma questão. As tabelas e figuras são numeradas na questão inteira."""

    def __init__(self, texto: Texto):
        self.texto = texto
        self.tabelas: list[dict] = []
        self.figuras: list[Figura] = []

    def _tabela(self, dados: dict) -> str:
        self.tabelas.append(dados)
        return f"{{{{tabela:{len(self.tabelas)}}}}}"

    def campo(self, itens: list[Item]) -> str:
        letras = Counter()
        for i in itens:
            if isinstance(i, Linha):
                for p in i.palavras:
                    letras[p.negrito] += len(p.texto)
        sem_negrito = letras[True] >= 0.9 * letras.total()
        blocos: list[str] = []
        k = 0
        while k < len(itens):
            it = itens[k]
            if isinstance(it, Tabela):
                blocos.append(self._tabela(it.como_dict()))
                k += 1
            elif isinstance(it, Figura):
                self.figuras.append(it)
                blocos.append(f"{{{{figura:{len(self.figuras)}}}}}")
                k += 1
            else:
                fim = k
                while fim < len(itens) and isinstance(itens[fim], Linha):
                    fim += 1
                linhas = itens[k:fim]
                if fim < len(itens) and isinstance(itens[fim], Tabela):
                    usadas, itens[fim] = semtraco.cabecalho_acima(linhas, itens[fim])
                    linhas = linhas[:len(linhas) - usadas]
                blocos += self._linhas(linhas, sem_negrito)
                k = fim
        return "\n\n".join(b for b in blocos if b)

    def _linhas(self, linhas: list[Linha], sem_negrito: bool) -> list[str]:
        linhas = unir_valor_centralizado(semtraco.limpar_pontilhados(linhas))
        saida, fim = [], 0
        for a, b, tipo, extra in semtraco.janelas(linhas):
            saida += self._texto(linhas[fim:a], sem_negrito)
            if tipo == "valores":
                saida.append(self._tabela(semtraco.tabela_de_valores(linhas[a:b], extra).como_dict()))
            elif tipo == "itens":
                saida.append(self._tabela(semtraco.tabela_de_itens(linhas[a:b], extra)))
            elif tipo == "numeradas":
                saida.append(self._tabela(semtraco.texto_numerado(linhas[a:b])))
            else:
                for coluna in semtraco.associacao(linhas[a:b], extra):
                    saida += [markdown(self.texto.juntar(item), sem_negrito) for item in coluna]
            fim = b
        return saida + self._texto(linhas[fim:], sem_negrito)

    def _texto(self, linhas: list[Linha], sem_negrito: bool) -> list[str]:
        blocos = [markdown(self.texto.juntar(p), sem_negrito) for p in self.texto.paragrafos(linhas)]
        # Itens de lista seguidos ficam juntos, para virar uma lista só.
        saida: list[str] = []
        for b in blocos:
            if b.startswith("- ") and saida and saida[-1].startswith("- "):
                saida[-1] += "\n" + b
            else:
                saida.append(b)
        return saida


def _conteudo(itens: list[Item]) -> Counter:
    """Letras e números de um campo, para conferir que nada se perdeu na montagem."""
    texto = []
    for i in itens:
        if isinstance(i, Linha):
            texto += [p.texto for p in i.palavras]
        elif isinstance(i, Tabela):
            texto += [c for li in i.linhas for c in li]
    return _letras("".join(texto))


def _letras(texto: str) -> Counter:
    return Counter(c for c in texto.replace("º", "o").replace("ª", "a") if c.isalnum())


def _conteudo_md(texto: str, tabelas: list[dict], usadas: set[int]) -> Counter:
    texto = re.sub(r"</?(?:u|sup|sub)>", "", texto)
    partes = [re.sub(r"\{\{(?:tabela|figura):\d+\}\}", "", texto)]
    for n in map(int, re.findall(r"\{\{tabela:(\d+)\}\}", texto)):
        usadas.add(n)
        partes += [str(c) for li in tabelas[n - 1]["linhas"] for c in li]
    return _letras("".join(partes))


def montar(q: Bruta, texto: Texto) -> Montada:
    m, saida, usadas = Montador(texto), Montada(), set()
    for nome, itens in [("apoio", q.apoio), ("enunciado", q.enunciado), *q.alternativas.items()]:
        antes = _conteudo(itens)
        md = m.campo(list(itens))
        depois = _conteudo_md(md, m.tabelas, usadas)
        if antes != depois:
            faltou, sobrou = antes - depois, depois - antes
            saida.avisos.append(f"{nome}: texto montado difere do original (falta {''.join(faltou.elements())[:30]!r}, "
                                f"sobra {''.join(sobrou.elements())[:30]!r})")
        if nome == "apoio":
            saida.apoio_md = md
        elif nome == "enunciado":
            saida.enunciado_md = md
        else:
            saida.alternativas[nome] = md
    saida.tabelas, saida.figuras = m.tabelas, m.figuras
    return saida


def medir(questoes: list[Bruta]) -> Texto:
    """Margem direita da prova e se o texto é justificado."""
    linhas = [i for q in questoes for i in q.enunciado if isinstance(i, Linha) and len(i.palavras) >= 5]
    if not linhas:
        return Texto(540, False)
    direita, vezes = Counter(round(li.x1) for li in linhas).most_common(1)[0]
    perto = sum(abs(li.x1 - direita) <= 1.6 for li in linhas)
    return Texto(direita, perto >= 0.45 * len(linhas))
