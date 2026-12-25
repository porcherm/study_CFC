"""Lê a página de cada edição e escolhe o PDF da prova de bacharel e o do gabarito."""

from __future__ import annotations

import re
import unicodedata
from dataclasses import asdict, dataclass
from urllib.parse import quote, unquote, urljoin, urlsplit, urlunsplit

from bs4 import BeautifulSoup

_BLOCOS = ("p", "li", "td", "tr", "div", "h1", "h2", "h3", "h4", "h5", "h6")

# Listas com nomes de candidatos e avisos administrativos nunca são baixados, mesmo que o
# nome do arquivo tenha "prova" ou "gabarito".
_IGNORAR = re.compile(
    r"isenc|inscri|aprovad|\blista|resultado|homolog|atendimento|\bedital|comunicado|\baviso|\btermos|"
    r"\blocal|\blocais|endere|end provas|\bmanual|portaria|cronograma|decisao de recurso|respostas? aos recurso|"
    r"privacidade|cookies|laudo|protocolo|retificacao")
_TECNICO = re.compile(r"tecnic|\btec\b")
_BACHAREL = re.compile(r"bacharel|\bbac\b|contador")
_GABARITO = re.compile(r"gabarito|\bgab\b")
_PROVA = re.compile(r"\bprovas?\b|caderno|\btipo ?0?[1-4]\b|cfc20\d\d\dt0?\d|\bbacharel i+ |exame (branca|verde|amarela|azul)")
_DRIVE = re.compile(r"^https://drive\.google\.com/file/d/([\w-]{20,})")


def simplificar(texto: str) -> str:
    """Minúsculas, sem acento e com separadores de nome de arquivo virando espaço."""
    texto = unicodedata.normalize("NFKD", texto or "")
    texto = "".join(c for c in texto if not unicodedata.combining(c)).lower()
    return re.sub(r"[\s_.–-]+", " ", texto).strip()


@dataclass
class Link:
    url: str
    arquivo: str
    texto: str
    paragrafo: str = ""
    tipo: str = "outro"
    caderno: int | None = None
    status: str | None = None

    def como_dict(self) -> dict:
        return asdict(self)


def _status_gabarito(*textos: str) -> str:
    """O nome do arquivo decide; o texto em volta só desempata."""
    for texto in textos:
        if "retificad" in texto:
            return "retificado"
        if re.search(r"definitiv|anulac|(pos|apos)( analise d[eo])? recurso", texto):
            return "definitivo"
        if "preliminar" in texto:
            return "preliminar"
        if "gabarito oficial" in texto:
            return "definitivo"
    return "indefinido"


def _caderno(*textos: str) -> int | None:
    for texto in textos:
        m = re.search(r"\btipo ?0?([1-4])\b", texto) or re.search(r"cfc20\d\d\dt0?([1-4])", texto)
        if m:
            return int(m.group(1))
    return None


def classificar(link: Link) -> Link:
    nome, texto, perto = (simplificar(t) for t in (link.arquivo, link.texto, link.paragrafo))
    # O texto do link só conta se disser algo além de "clique aqui".
    if re.fullmatch(r"(clique )?(aqui|para acessar)?( ?\.)?|", texto):
        texto = perto

    junto = "prova e gabarito" in nome  # 2020.1: um PDF só com as duas coisas
    eh_gabarito = not junto and bool(_GABARITO.search(nome) or _GABARITO.search(texto))
    if _IGNORAR.search(nome) or (_IGNORAR.search(texto) and not eh_gabarito) or "decisao de recurso" in texto:
        return link
    if _TECNICO.search(nome) and not (eh_gabarito and _BACHAREL.search(nome)):
        link.tipo = "tecnico"
    elif eh_gabarito:
        link.tipo = "gabarito"
        link.status = _status_gabarito(nome, texto, perto)
    elif _PROVA.search(nome) or _PROVA.search(texto):
        link.tipo = "prova"
        link.caderno = _caderno(nome, texto, perto)
    return link


def _endereco(href: str, base: str) -> tuple[str, str] | None:
    """Devolve (url para baixar, nome do arquivo), ou None se o link não for de um PDF."""
    url = urljoin(base, href.strip())
    drive = _DRIVE.match(url)
    if drive:
        return f"https://drive.google.com/uc?export=download&id={drive.group(1)}", f"drive-{drive.group(1)}"
    partes = urlsplit(url)
    if partes.scheme not in ("http", "https") or not partes.path.lower().endswith(".pdf"):
        return None
    if partes.hostname == "pdfviewer.consulplan.net":
        return None
    # O CloudFront citado nas páginas do CFC saiu do ar; a Consulplan serve os mesmos arquivos aqui.
    servidor = "cdnsite.consulplan.net" if partes.hostname == "d3du0p87blxrg0.cloudfront.net" else partes.netloc
    caminho = quote(unquote(partes.path), safe="/()º,;=@+$!*':&")
    return urlunsplit(("https", servidor, caminho, partes.query, "")), unquote(partes.path.rsplit("/", 1)[-1])


def links_pdf(html: str, base: str) -> list[Link]:
    sopa = BeautifulSoup(html, "html.parser")
    vistos: set[str] = set()
    saida = []
    for a in sopa.find_all("a", href=True):
        endereco = _endereco(a["href"], base)
        texto = a.get_text(" ", strip=True)
        if not endereco or endereco[0] in vistos:
            continue
        if a.find("table"):  # na Consulplan, um cartão inteiro repete o link que vem dentro dele
            continue
        vistos.add(endereco[0])
        bloco = a.find_parent(_BLOCOS)
        saida.append(classificar(Link(
            url=endereco[0], arquivo=endereco[1], texto=texto[:200],
            paragrafo=(bloco.get_text(" ", strip=True) if bloco else "")[:400])))
    return saida


ORDEM_STATUS = {"retificado": 3, "definitivo": 3, "indefinido": 2, "preliminar": 1}


def provas_em_ordem(links: list[Link]) -> list[Link]:
    """Tipo 1 primeiro quando há vários cadernos; nas provas antigas o caderno é único."""
    return sorted((x for x in links if x.tipo == "prova" and x.caderno in (None, 1)), key=lambda x: x.caderno != 1)


def gabaritos_em_ordem(links: list[Link]) -> list[Link]:
    """Definitivo ou retificado antes de preliminar; no empate, o primeiro da página é o mais novo."""
    return sorted((x for x in links if x.tipo == "gabarito"), key=lambda x: -ORDEM_STATUS[x.status])
