"""Leitura dos gabaritos oficiais: resposta de cada questão do caderno Tipo 1 e situação do gabarito."""

from __future__ import annotations

import re
from datetime import date
from pathlib import Path

import pymupdf

ANULADA = "ANULADA"

# Onde começa e onde termina a parte que interessa: caderno Tipo 1 (ou único) de bacharel.
_INICIO = re.compile(
    r"\(TIPO 0?1 ?[-–] ?BRANCA\)"                                    # Consulplan
    r"|(?:PROVA|CONTADOR ?[-–]) TIPO 1\b"                             # FGV, tabela em linhas
    r"|- 1 - Turno \w+"                                              # FGV, tabela em pares
    r"|BACHAREL EM CI[ÊE]NCIAS CONT[ÁA]BEIS Quest[ãa]o(?: Resposta Quest[ãa]o Resposta)?", re.I)  # FBC
_FIM = re.compile(
    r"TIPO\s*0?2\b| - 2 - Turno|T[ÉE]CNICO EM CONTABILIDADE|\*?\s*(?:Gabarito Oficial )?Disponibilizado"
    r"|\(?\*\)?\s*Quest[ãa]o anulada", re.I)
_MESES = ("janeiro fevereiro março abril maio junho julho agosto setembro outubro novembro dezembro").split()


class GabaritoInvalido(Exception):
    """O PDF não traz as 50 respostas esperadas."""


def ler_respostas(texto: str, total: int = 50) -> dict[int, str]:
    texto = re.sub(r"\s+", " ", texto)
    inicio = _INICIO.search(texto)
    if not inicio:
        raise GabaritoInvalido("não achei o caderno Tipo 1 no gabarito")
    trecho = texto[inicio.end():]
    fim = _FIM.search(trecho)
    trecho = trecho[:fim.start()] if fim else trecho

    respostas: dict[int, str] = {}
    esperando: list[int] = []
    for t in re.findall(r"\b\d{1,2}\b|\b[A-Z]\b|[*#](?!\w)|ANULADA", trecho.replace("ANULADA*", "ANULADA")):
        if t.isdigit():
            esperando.append(int(t))
        elif esperando:
            n = esperando.pop(0)
            if n in respostas:
                raise GabaritoInvalido(f"questão {n} aparece duas vezes")
            if t not in ("A", "B", "C", "D", "*", "#", ANULADA):
                raise GabaritoInvalido(f"questão {n} com resposta inesperada: {t}")
            respostas[n] = t if t in "ABCD" else ANULADA
            if len(respostas) == total:
                break
    if sorted(respostas) != list(range(1, total + 1)):
        raise GabaritoInvalido(f"esperava as questões 1 a {total}, li {len(respostas)}")
    return dict(sorted(respostas.items()))


def _datas(texto: str) -> tuple[date | None, date | None]:
    prova = re.search(r"(?:REALIZA[ÇC][ÃA]O:|no dia)\s*(\d{1,2})(?:/(\d{1,2})/| DE (\w+) DE )(\d{4})", texto, re.I)
    saida = re.search(r"Disponibilizado em (\d{1,2})(?:/(\d{1,2})/| de (\w+) de )(\d{4})", texto, re.I)

    def montar(m):
        if not m:
            return None
        dia, mes, nome, ano = m.groups()
        return date(int(ano), int(mes) if mes else _MESES.index(nome.lower()) + 1, int(dia))

    return montar(prova), montar(saida)


def ler_status(texto: str, status_link: str | None = None, tem_anulada: bool = False) -> str:
    """Situação do gabarito. O que o PDF declara vence o que a página do site dizia.

    Sem declaração, o intervalo entre a prova e a divulgação decide: o pós-recurso sai semanas
    depois. Foi assim que apareceu o gabarito trocado de 2015.1 na página do CFC.
    """
    texto = re.sub(r"\s+", " ", texto).replace("‐", "-")
    if re.search(r"ap[óo]s an[áa]lise dos recursos|p[óo]s ?-? ?recurso|gabaritos? definitivo", texto, re.I):
        return "definitivo"
    if re.search(r"gabaritos?(?: oficia\w+)? preliminar", texto, re.I):
        return "preliminar"
    if status_link in ("definitivo", "retificado") and tem_anulada:
        return status_link
    prova, saida = _datas(texto)
    if prova and saida:
        return "definitivo" if (saida - prova).days >= 20 else "preliminar"
    return status_link or "indefinido"


def ler_data_prova(texto: str) -> date | None:
    return _datas(re.sub(r"\s+", " ", texto))[0]


def texto_pdf(caminho: Path) -> str:
    with pymupdf.open(caminho) as doc:
        return "\n".join(p.get_text() for p in doc)
