"""Leitura de dados/fontes.json, com as bases de URL já expandidas."""

from __future__ import annotations

import json
import re
from dataclasses import dataclass, field

from .caminhos import FONTES

_CAMPOS_URL = ("pagina", "pagina_banca", "prova", "gabarito", "espelho_prova", "espelho_gabarito")


@dataclass
class Edicao:
    id: str
    data_prova: str | None = None    # AAAA-MM-DD, do gabarito ou da página oficial da edição
    banca: str | None = None
    pagina: str | None = None
    pagina_banca: str | None = None
    prova: str | None = None
    gabarito: str | None = None
    gabarito_status: str | None = None
    espelho_prova: str | None = None
    espelho_gabarito: str | None = None
    obs: str | None = None
    extras: dict = field(default_factory=dict)

    @property
    def ano(self) -> int:
        return int(self.id[:4])

    @property
    def numero(self) -> int:
        return int(self.id[5])

    @property
    def reaplicacao(self) -> bool:
        return "-" in self.id


def carregar(caminho=FONTES) -> list[Edicao]:
    bruto = json.loads(caminho.read_text(encoding="utf-8"))
    bases = {k: v for k, v in bruto.items() if k.startswith("base_")}

    def expandir(url):
        if not url:
            return None
        return re.sub(r"\{(base_\w+)\}", lambda m: bases[m.group(1)], url)

    edicoes = []
    for item in bruto["edicoes"]:
        conhecidos = {k: item.get(k) for k in Edicao.__dataclass_fields__ if k != "extras" and k in item}
        for campo in _CAMPOS_URL:
            if campo in conhecidos:
                conhecidos[campo] = expandir(conhecidos[campo])
        extras = {k: v for k, v in item.items() if k not in Edicao.__dataclass_fields__}
        edicoes.append(Edicao(**conhecidos, extras=extras))
    return edicoes
