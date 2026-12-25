"""Pastas e arquivos usados pelo pipeline."""

from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]
DADOS = RAIZ / "dados"
FONTES = DADOS / "fontes.json"
MANIFESTO = DADOS / "manifesto.json"
QUESTOES = DADOS / "questoes"
RECORTES = DADOS / "recortes"
CACHE = DADOS / "cache"
CACHE_PAGINAS = CACHE / "paginas"
CACHE_PDF = CACHE / "pdf"
RELATORIO = RAIZ / "pipeline" / "relatorio.md"
