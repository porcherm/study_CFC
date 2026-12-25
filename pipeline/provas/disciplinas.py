"""As 13 disciplinas do Anexo II do edital, com o peso inicial de cada uma na prova de 50 questões."""

from __future__ import annotations

import re
import unicodedata

# slug: (nome, questões por prova)
DISCIPLINAS: dict[str, tuple[str, int]] = {
    "contabilidade-geral": ("Contabilidade Geral", 18),
    "custos": ("Contabilidade de Custos", 5),
    "teoria": ("Teoria da Contabilidade", 4),
    "principios-nbc": ("Princípios de Contabilidade e Normas Brasileiras de Contabilidade", 4),
    "setor-publico": ("Contabilidade Aplicada ao Setor Público", 3),
    "direito": ("Noções de Direito e Legislação Aplicada", 3),
    "etica": ("Legislação e Ética Profissional", 2),
    "auditoria": ("Auditoria Contábil", 2),
    "pericia": ("Perícia Contábil", 2),
    "matematica-estatistica": ("Matemática Financeira e Estatística", 2),
    "portugues": ("Língua Portuguesa Aplicada", 2),
    "gerencial": ("Contabilidade Gerencial", 2),
    "controladoria": ("Controladoria", 1),
}


def normalizar(texto: str) -> str:
    """Minúsculas, sem acento e com espaço simples: serve para comparar textos."""
    sem_acento = "".join(c for c in unicodedata.normalize("NFD", texto) if unicodedata.category(c) != "Mn")
    return re.sub(r"\s+", " ", sem_acento).strip().lower()


_POR_NOME = {normalizar(nome): slug for slug, (nome, _) in DISCIPLINAS.items()}


def do_titulo(texto: str) -> str | None:
    """Disciplina impressa como título na prova (2020.1 e 2025.1)."""
    return _POR_NOME.get(normalizar(texto)) if texto.isupper() else None
