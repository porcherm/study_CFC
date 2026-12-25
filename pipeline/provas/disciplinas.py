"""Árvore de disciplinas, temas e subtemas do Anexo II do edital, lida de `dados/arvore.json`."""

from __future__ import annotations

import json
import re
import unicodedata
from dataclasses import dataclass

from .caminhos import ARVORE


@dataclass(frozen=True)
class Folha:
    """Tema mais específico da árvore: o que se atribui a uma questão."""
    slug: str
    nome: str
    disciplina: str
    tema: str                        # tema do edital que contém a folha (ela mesma, se não houver subtemas)
    referencia_edital: str | None    # nulo: assunto que caiu em provas antigas e saiu do edital


def normalizar(texto: str) -> str:
    """Minúsculas, sem acento e com espaço simples: serve para comparar textos."""
    sem_acento = "".join(c for c in unicodedata.normalize("NFD", texto) if unicodedata.category(c) != "Mn")
    return re.sub(r"\s+", " ", sem_acento).strip().lower()


ARVORE_EDITAL = json.loads(ARVORE.read_text(encoding="utf-8"))
# slug: (nome, questões por prova no simulado)
DISCIPLINAS: dict[str, tuple[str, int]] = {
    d["slug"]: (d["nome"], d["peso_simulado"]) for d in ARVORE_EDITAL["disciplinas"]}
FOLHAS: dict[str, Folha] = {
    f["slug"]: Folha(f["slug"], f["nome"], d["slug"], t["slug"], t["referencia_edital"])
    for d in ARVORE_EDITAL["disciplinas"] for t in d["temas"] for f in (t.get("subtemas") or [t])}

_POR_NOME = {normalizar(nome): slug for slug, (nome, _) in DISCIPLINAS.items()}


def do_titulo(texto: str) -> str | None:
    """Disciplina impressa como título na prova (2020.1 e 2025.1)."""
    return _POR_NOME.get(normalizar(texto)) if texto.isupper() else None
