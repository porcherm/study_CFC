"""O que muda de uma banca para outra: como a questão começa e como a alternativa é marcada."""

from __future__ import annotations

import re
from dataclasses import dataclass


@dataclass(frozen=True)
class Layout:
    nome: str
    numero: re.Pattern          # início da questão; o grupo 1 é o número
    numero_sozinho: bool        # o número ocupa a linha inteira
    alternativa: re.Pattern     # início da alternativa; o grupo 1 é a letra
    numero_negrito: bool = True


FGV = Layout("FGV", re.compile(r"^(\d{1,2})$"), True, re.compile(r"^\(([A-D])\)"))
CONSULPLAN = Layout("Consulplan", re.compile(r"^(\d{1,2})$"), True, re.compile(r"^([A-D])\)"))
FBC = Layout("FBC", re.compile(r"^(\d{1,2})\.(?=\D|$)"), False, re.compile(r"^([a-d])\)"), numero_negrito=False)
# 2020.1 foi aplicada no computador: sem letras, com caixas de marcar e a correta indicada no próprio PDF.
DIGITAL = Layout("Consulplan (digital)", re.compile(r"^(\d{1,2}) Quest[ãa]o:"), False, re.compile(r"^(•)"))


def layout_da_edicao(ano: int, numero: int) -> Layout:
    if (ano, numero) == (2020, 1):
        return DIGITAL
    if ano >= 2024:
        return FGV
    if ano >= 2018:
        return CONSULPLAN
    return FBC


def banca_da_edicao(ano: int) -> str:
    return "FGV" if ano >= 2024 else "Consulplan" if ano >= 2018 else "FBC"
