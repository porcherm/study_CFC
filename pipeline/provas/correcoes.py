"""Aplica as correções manuais de `dados/correcoes.json`, conferidas no original da prova.

Cada questão pode ter: "trocas" (trecho exato de um campo; "de" nulo troca o campo inteiro), "tabelas"
(tabela inteira, pelo número) e "figuras" (descrição e, se preciso, a caixa certa do recorte).
"""

from __future__ import annotations

import json
import re

from .caminhos import DADOS
from .montar import Montada
from .separar import Figura

ARQUIVO = DADOS / "correcoes.json"


def carregar() -> dict[str, dict[str, dict]]:
    return json.loads(ARQUIVO.read_text(encoding="utf-8")) if ARQUIVO.exists() else {}


def aplicar(m: Montada, correcao: dict) -> None:
    for t in correcao.get("trocas", []):
        _trocar(m, t["campo"], t["de"], t["para"])
    for n, tabela in correcao.get("tabelas", {}).items():
        indice = int(n) - 1
        if indice < len(m.tabelas):
            m.tabelas[indice] = tabela
        else:
            m.tabelas.append(tabela)
    for n, dados in correcao.get("figuras", {}).items():
        f = m.figuras[int(n) - 1]
        f.alt = dados["alt"]
        if "caixa" in dados:
            f.pagina, f.x0, f.y0, f.x1, f.y1 = dados["caixa"]
    _renumerar(m)


def _trocar(m: Montada, campo: str, de: str | None, para: str) -> None:
    atual = {"apoio": m.apoio_md, "enunciado": m.enunciado_md, **m.alternativas}[campo]
    if de is not None:
        if (vezes := atual.count(de)) != 1:
            raise ValueError(f"correção manual: o trecho {de[:40]!r} aparece {vezes} vezes no campo {campo}")
        para = atual.replace(de, para)
    if campo == "apoio":
        m.apoio_md = para
    elif campo == "enunciado":
        m.enunciado_md = para
    else:
        m.alternativas[campo] = para


def _renumerar(m: Montada) -> None:
    """Refaz a numeração pela ordem de leitura e descarta o que nenhum campo usa mais."""
    for tipo in ("tabela", "figura"):
        antigas: list = m.tabelas if tipo == "tabela" else m.figuras
        novas: list[dict | Figura] = []

        def marca(achado: re.Match) -> str:
            novas.append(antigas[int(achado[1]) - 1])
            return f"{{{{{tipo}:{len(novas)}}}}}"

        padrao = re.compile(rf"\{{\{{{tipo}:(\d+)\}}\}}")
        m.apoio_md = padrao.sub(marca, m.apoio_md)
        m.enunciado_md = padrao.sub(marca, m.enunciado_md)
        m.alternativas = {c: padrao.sub(marca, md) for c, md in m.alternativas.items()}
        if tipo == "tabela":
            m.tabelas = novas
        else:
            m.figuras = novas
