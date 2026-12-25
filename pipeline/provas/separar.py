"""Separa as páginas em questões: texto de apoio, enunciado e alternativas."""

from __future__ import annotations

import re
from collections import Counter
from dataclasses import dataclass, field

from . import disciplinas, tabelas
from .bancas import Layout
from .extrair import Linha, Pagina, Palavra
from .tabelas import Tabela


@dataclass
class Figura:
    pagina: int
    x0: float
    y0: float
    x1: float
    y1: float
    texto: str = ""  # letras que ficam dentro da figura


Item = Linha | Tabela | Figura


@dataclass
class Bruta:
    numero: int
    enunciado: list[Item] = field(default_factory=list)
    alternativas: dict[str, list[Item]] = field(default_factory=dict)
    apoio: list[Item] = field(default_factory=list)
    avisos: list[str] = field(default_factory=list)
    regiao: list[Item] = field(default_factory=list)  # tudo o que o recorte precisa mostrar, com o número
    disciplina: str | None = None                     # quando a prova traz o nome da disciplina
    correta: str | None = None                        # só na 2020.1, que marca a resposta no próprio texto
    situacao: str | None = None                       # "ANULADA" ou "ALTERADO", também só na 2020.1

    @property
    def itens(self) -> list[Item]:
        return self.apoio + self.enunciado + [i for a in self.alternativas.values() for i in a]


# --- itens da página ---------------------------------------------------------------------------

def _figuras(p: Pagina, ocupadas: list[Tabela]) -> list[Figura]:
    """Imagens e gráficos vetoriais do corpo da página, juntando pedaços vizinhos."""
    caixas = [list(c) for c in p.imagens]
    if len(p.desenhos) >= 3:
        caixas += [list(d) for d in p.desenhos]
    mudou = True
    while mudou:
        mudou = False
        for i in range(len(caixas)):
            for j in range(len(caixas) - 1, i, -1):
                a, b = caixas[i], caixas[j]
                if a[0] - 14 <= b[2] and b[0] - 14 <= a[2] and a[1] - 14 <= b[3] and b[1] - 14 <= a[3]:
                    caixas[i] = [min(a[0], b[0]), min(a[1], b[1]), max(a[2], b[2]), max(a[3], b[3])]
                    del caixas[j]
                    mudou = True
    return [Figura(p.numero, *c) for c in caixas if c[2] - c[0] > 20 and c[3] - c[1] > 12
            and not any(t.y0 - 3 <= c[1] and c[3] <= t.y1 + 3 for t in ocupadas)]


def itens_da_prova(paginas: list[Pagina], layout: Layout) -> list[Item]:
    itens: list[Item] = []
    for p in paginas:
        tabs = _repartir(tabelas.achar(p), p, layout)
        figs = _figuras(p, tabs)
        soltas = []
        for li in p.linhas:
            meio = (li.y0 + li.y1) / 2
            dona = next((f for f in figs if f.x0 - 4 <= li.x0 and li.x1 <= f.x1 + 4 and f.y0 - 2 <= meio <= f.y1 + 2), None)
            if dona:
                dona.texto = f"{dona.texto} {li.texto}".strip()
            else:
                soltas.append(li)
        itens += sorted(soltas + tabs + figs, key=lambda i: _ordem(i, soltas, layout))
    return itens


def _ordem(item: Item, linhas: list[Linha], layout: Layout) -> tuple[float, float]:
    """De cima para baixo. A letra ao lado de uma tabela ou figura vem antes dela, mesmo centralizada."""
    if not isinstance(item, Linha):
        letra = next((li for li in linhas if layout.alternativa.match(li.texto) and li.x1 <= item.x0 + 4
                      and item.y0 - 4 <= li.base <= item.y1 + 4), None)
        if letra:
            return letra.y0, letra.x1
    return item.y0, item.x0


def _repartir(tabs: list[Tabela], p: Pagina, layout: Layout) -> list[Tabela]:
    """Às vezes as quatro alternativas ocupam uma tabela só, com as letras do lado de fora."""
    saida = []
    for t in tabs:
        letras = [li for li in p.linhas if len(li.palavras) == 1 and layout.alternativa.fullmatch(li.texto)
                  and li.x0 < t.x0 and t.y0 - 4 <= li.base <= t.y1 + 4]
        donos = [next((k for k, (a, b) in enumerate(t.faixas) if a - 1 <= li.base - 0.3 * li.tam <= b + 1), None) for li in letras]
        if len(letras) < 2 or None in donos or len(set(donos)) < len(donos):
            saida.append(t)
            continue
        for k, ini in enumerate(donos):
            saida.append(t.recorte(ini, donos[k + 1] if k + 1 < len(donos) else len(t.linhas)))
    return saida


# --- marcadores --------------------------------------------------------------------------------

def _marcador_x(itens: list[Item], layout: Layout) -> float:
    xs = Counter(round(i.x0) for i in itens if isinstance(i, Linha) and layout.alternativa.match(i.palavras[0].texto))
    if not xs:
        raise ValueError("nenhuma alternativa encontrada: layout inesperado")
    return xs.most_common(1)[0][0]


def _palavras_do_marcador(palavras: list[Palavra], padrao: re.Pattern) -> int:
    texto = ""
    for n, p in enumerate(palavras, 1):
        texto += ("" if n == 1 or p.colada else " ") + p.texto
        if padrao.match(texto) and not (n < len(palavras) and palavras[n].colada and not padrao.match(texto + palavras[n].texto)):
            return n
    return 0


def sem_marcador(linha: Linha, padrao: re.Pattern) -> Linha:
    """Tira "(A)" ou "12." do começo da linha, mesmo quando vem colado ao texto."""
    usadas = _palavras_do_marcador(linha.palavras, padrao)
    inicio = "".join(("" if i == 0 or p.colada else " ") + p.texto for i, p in enumerate(linha.palavras[:usadas]))
    resto = padrao.sub("", inicio, count=1).strip()
    if not resto:
        return Linha(linha.pagina, linha.palavras[usadas:])
    ultima = linha.palavras[usadas - 1]
    nova = Palavra(**{c: getattr(ultima, c) for c in Palavra.__slots__})
    nova.texto, nova.colada = resto, False
    return Linha(linha.pagina, [nova] + linha.palavras[usadas:])


def _numeros(itens: list[Item], layout: Layout, x_alt: float, total: int) -> dict[int, int]:
    """Posição de cada número de questão, exigindo a sequência 1, 2, 3…"""
    primeira = next(i for i, it in enumerate(itens) if isinstance(it, Linha) and layout.alternativa.match(it.texto)
                    and abs(it.x0 - x_alt) < 3)
    candidatos: dict[int, list[int]] = {}
    for i, it in enumerate(itens):
        if not isinstance(it, Linha) or it.x0 > x_alt + 6:
            continue
        m = layout.numero.match(it.texto)
        if m and (not layout.numero_negrito or it.palavras[0].negrito):
            candidatos.setdefault(int(m.group(1)), []).append(i)
    # O número 1 é o último candidato antes da primeira alternativa: a capa também tem listas numeradas.
    achados, anterior = {}, None
    for n in range(1, total + 1):
        opcoes = [i for i in candidatos.get(n, []) if (i < primeira if anterior is None else i > anterior)]
        if opcoes:
            achados[n] = anterior = opcoes[-1] if n == 1 else opcoes[0]
    return achados


def _alternativas(itens: list[Item], layout: Layout, x_alt: float) -> dict[str, int]:
    """Última sequência completa A, B, C, D. Itens com letras no enunciado não confundem."""
    for folga in (14, 26):  # em algumas questões as alternativas vêm mais recuadas
        marcas = [(m.group(1).upper(), i) for i, it in enumerate(itens)
                  if isinstance(it, Linha) and it.x0 <= x_alt + folga and (m := layout.alternativa.match(it.texto))]
        for k in range(len(marcas) - 4, -1, -1):
            if [m[0] for m in marcas[k:k + 4]] == list("ABCD"):
                return dict(marcas[k:k + 4])
    return {}


# --- limites das alternativas --------------------------------------------------------------------

def _vao(a: Item, b: Item) -> float:
    """Distância vertical entre dois itens seguidos da mesma página."""
    return (b.base if isinstance(b, Linha) else b.y0) - (a.base if isinstance(a, Linha) else a.y1)


def _antes_da_letra(itens: list[Item], marca: int, limite: int) -> int:
    """Letra centralizada ao lado de um bloco: devolve onde o bloco começa, que é acima da letra."""
    m = itens[marca]
    maior, i = 0.0, marca
    while i - 1 > limite:
        a, b = itens[i - 1], itens[i]
        if not isinstance(a, Linha) or a.pagina != m.pagina or a.x0 < m.x0 + 8:
            return marca
        maior = max(maior, _vao(a, b))
        acima = itens[i - 2]
        if maior > 1.7 * m.tam:
            return marca
        if acima.pagina != a.pagina or _vao(acima, a) >= 1.35 * maior:
            return i - 1 if acima.pagina == a.pagina else marca
        i -= 1
    return marca


def _fim_da_ultima(itens: list[Item], letras: dict[str, int], direita: float) -> int:
    """Onde a alternativa D acaba. Ela segue o recuo, o espaçamento e o tipo de conteúdo de A, B e C."""
    marca = itens[letras["D"]]
    recuo, folga, tipos = marca.x0 + 5, 1.75 * marca.tam, {Linha}
    for a, b in zip("ABC", "BCD"):
        trecho = itens[letras[a]:letras[b]]
        tipos |= {type(i) for i in trecho}
        folga = max([folga] + [_vao(p, q) + 2 for p, q in zip(trecho, trecho[1:]) if p.pagina == q.pagina])
    fim = letras["D"] + 1
    while fim < len(itens):
        a, b = itens[fim - 1], itens[fim]
        if type(b) not in tipos or b.x0 < recuo:
            break
        vazia = fim - 1 == letras["D"] and len(marca.palavras) == 1
        if b.pagina == a.pagina:
            if _vao(a, b) > folga and not vazia:
                break
        elif not vazia and (not isinstance(a, Linha) or a.x1 < direita - 60 or re.search(r"[.;!?]$", a.texto)):
            break
        fim += 1
    return fim


# --- texto de apoio ------------------------------------------------------------------------------

_APOIO = re.compile(r"quest(?:ões|ão)\s+(?:de\s+)?(?:n[ºo.]+\s*|números?\s+)?(\d{1,2}(?:\s*(?:,|\be\b|\ba\b|à|até|ao)\s*\d{1,2})*)", re.I)
_PROXIMAS = re.compile(r"próximas (?:perguntas|questões)", re.I)


def _lista(texto: str) -> list[int]:
    """"33, 34 e 35" são três questões; "48 a 50" também."""
    numeros = [int(n) for n in re.findall(r"\d+", texto)]
    if len(numeros) == 2 and re.search(r"\d\s*(?:a|à|até|ao)\s*\d", texto):
        return list(range(numeros[0], numeros[1] + 1))
    return numeros


def _questoes_do_apoio(itens: list[Item], proxima: int, total: int) -> list[int]:
    linhas = [i for i in itens if isinstance(i, Linha)]
    for li in linhas[:4]:
        if m := _APOIO.search(li.texto):
            lista = _lista(m[1])
            if lista and lista[0] == proxima and len(lista) <= 10:
                return lista
        if _PROXIMAS.search(li.texto):
            return list(range(proxima, total + 1))
    # Nas provas antigas, o texto de Português vem antes das últimas questões, só com o título.
    if proxima >= total - 2 and len(linhas) >= 8:
        return list(range(proxima, total + 1))
    return []


def _conferir_alternativas(q: Bruta) -> list[str]:
    """As quatro alternativas precisam existir e ter o mesmo tipo de conteúdo."""
    vazias = [c for c, a in q.alternativas.items() if not a]
    if vazias:
        return [f"alternativa {', '.join(vazias)} sem conteúdo"]
    tipos = {c: frozenset(type(i) for i in a if not isinstance(i, Linha)) for c, a in q.alternativas.items()}
    return ["alternativas com conteúdo de tipos diferentes"] if len(set(tipos.values())) > 1 else []


# --- separação -------------------------------------------------------------------------------------

def separar(paginas: list[Pagina], layout: Layout, total: int = 50) -> tuple[list[Bruta], list[str]]:
    itens = itens_da_prova(paginas, layout)
    x_alt = _marcador_x(itens, layout)
    direita = Counter(round(i.x1) for i in itens if isinstance(i, Linha)).most_common(1)[0][0]
    marcos = _numeros(itens, layout, x_alt, total)
    avisos = [f"questão {n}: número não encontrado" for n in range(1, total + 1) if n not in marcos]
    ordem = sorted(marcos)
    questoes: list[Bruta] = []
    apoio_de: dict[int, list[Item]] = {}
    disciplina = None

    if ordem:
        antes = itens[max(0, marcos[ordem[0]] - 60):marcos[ordem[0]]]
        disciplina = next((d for i in reversed(antes[-3:]) if isinstance(i, Linha) and (d := disciplinas.do_titulo(i.texto))), None)
        inicio = next((k for k, i in enumerate(antes) if isinstance(i, Linha) and _APOIO.search(i.texto)
                       and _lista(_APOIO.search(i.texto)[1])[0] == ordem[0]), None)
        if inicio is not None:
            for q in _questoes_do_apoio(antes[inicio:], ordem[0], total):
                apoio_de[q] = antes[inicio:]

    for k, n in enumerate(ordem):
        corpo = itens[marcos[n]:marcos[ordem[k + 1]] if k + 1 < len(ordem) else len(itens)]
        q = Bruta(n, apoio=apoio_de.get(n, []), disciplina=disciplina)
        questoes.append(q)
        numero = corpo[0]
        cabeca = sem_marcador(numero, layout.numero)
        corpo = ([cabeca] if cabeca.palavras else []) + corpo[1:]
        letras = _alternativas(corpo, layout, x_alt)
        if not letras:
            q.enunciado, q.regiao = corpo, [numero] + corpo
            q.avisos.append("alternativas A a D não encontradas em sequência")
            continue
        ultima = _fim_da_ultima(corpo, letras, direita)
        inicios, limite = {}, -1
        for letra, marca in letras.items():
            inicios[letra] = _antes_da_letra(corpo, marca, limite)
            limite = marca
        cortes = [inicios[c] for c in "ABCD"] + [ultima]
        q.enunciado = corpo[:cortes[0]]
        for letra, a, b in zip("ABCD", cortes, cortes[1:]):
            marca = letras[letra]
            primeira = sem_marcador(corpo[marca], layout.alternativa)
            q.alternativas[letra] = corpo[a:marca] + ([primeira] if primeira.palavras else []) + corpo[marca + 1:b]
        q.regiao = [numero] + corpo[:ultima]
        q.avisos += _conferir_alternativas(q)

        sobra = corpo[ultima:]
        titulo = next((i for i in sobra if isinstance(i, Linha) and disciplinas.do_titulo(i.texto)), None)
        if titulo:
            disciplina = disciplinas.do_titulo(titulo.texto)
            sobra = [i for i in sobra if i is not titulo]
        if sobra and n != total:
            alvo = _questoes_do_apoio(sobra, n + 1, total)
            for m in alvo:
                apoio_de[m] = sobra
            if not alvo:
                amostra = next((i.texto for i in sobra if isinstance(i, Linha)), type(sobra[0]).__name__)
                q.avisos.append(f"sobrou conteúdo depois da alternativa D: {amostra[:80]}")
    return questoes, avisos
