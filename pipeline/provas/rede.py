"""Acesso à rede: cache em disco, uma requisição a cada 2 segundos e checagem de PDF."""

from __future__ import annotations

import hashlib
import json
import threading
import time
from pathlib import Path
from urllib.parse import quote, urlsplit

import pymupdf
import requests

INTERVALO = 2.0
LIMITE_BYTES = 80 * 1024 * 1024
AGENTE = "Mozilla/5.0 (compatible; importador-provas/1.0)"

# As URLs vêm de páginas de terceiros, então só estes endereços são aceitos.
HOSTS_OFICIAIS = {
    "conhecimento.fgv.br",
    "cfc.org.br", "www.cfc.org.br",
    # Consulplan, banca de 2018 a 2023: site e servidor de arquivos.
    "consulplan.net", "www.consulplan.net", "cdnsite.consulplan.net",
    # A prova de 2022.1 está em um Google Drive linkado pela página do CFC.
    "drive.google.com", "drive.usercontent.google.com",
}
HOSTS_ESPELHO = {"www.telosacademy.com.br", "3bd943408e.cbaul-cdnwnd.com"}
# Internet Archive: cópia do mesmo endereço oficial, para arquivos que saíram do ar.
HOSTS_ARQUIVO = {"archive.org", "web.archive.org"}
HOSTS = HOSTS_OFICIAIS | HOSTS_ESPELHO | HOSTS_ARQUIVO

_trava = threading.Lock()
_ultima = 0.0
_sessao = requests.Session()
_sessao.headers["User-Agent"] = AGENTE
_sessao.max_redirects = 5


class FalhaRede(Exception):
    """Não foi possível obter o arquivo; a mensagem vai para o relatório."""


class ForaDoAr(FalhaRede):
    """O arquivo não existe mais no endereço oficial."""


def _esperar_vez() -> None:
    global _ultima
    with _trava:
        falta = _ultima + INTERVALO - time.monotonic()
        if falta > 0:
            time.sleep(falta)
        _ultima = time.monotonic()


def _conferir_host(url: str) -> None:
    host = (urlsplit(url).hostname or "").lower()
    if host not in HOSTS:
        raise FalhaRede(f"endereço fora da lista permitida: {host}")


def obter(url: str, tentativas: int = 3) -> bytes:
    _conferir_host(url)
    erro = "sem resposta"
    for tentativa in range(tentativas):
        _esperar_vez()
        try:
            with _sessao.get(url, timeout=(15, 60), stream=True) as r:
                _conferir_host(r.url)
                if r.status_code == 200:
                    partes, total = [], 0
                    for parte in r.iter_content(256 * 1024):
                        total += len(parte)
                        if total > LIMITE_BYTES:
                            raise FalhaRede("arquivo maior que o limite de 80 MB")
                        partes.append(parte)
                    return b"".join(partes)
                erro = f"HTTP {r.status_code}"
                if r.status_code in (404, 410):
                    raise ForaDoAr("não existe mais no site oficial")
                if r.status_code < 500 and r.status_code != 429:
                    break
        except requests.TooManyRedirects:
            # É assim que o site do CFC responde a qualquer arquivo inexistente.
            raise ForaDoAr("não existe mais no site oficial") from None
        except requests.RequestException as e:
            erro = type(e).__name__
        if tentativa + 1 < tentativas:
            time.sleep(2 * (tentativa + 1))
    raise FalhaRede(erro)


def sha256(conteudo: bytes) -> str:
    return hashlib.sha256(conteudo).hexdigest()


def conferir_pdf(conteudo: bytes) -> int:
    """Confirma que o conteúdo é um PDF legível e devolve o número de páginas."""
    if b"%PDF-" not in conteudo[:1024]:
        raise FalhaRede("o arquivo baixado não é um PDF")
    try:
        with pymupdf.open(stream=conteudo, filetype="pdf") as doc:
            if doc.needs_pass:
                raise FalhaRede("PDF protegido por senha")
            if doc.page_count == 0:
                raise FalhaRede("PDF sem páginas")
            return doc.page_count
    except FalhaRede:
        raise
    except Exception as e:
        raise FalhaRede(f"PDF ilegível: {type(e).__name__}") from e


def copia_arquivada(url: str) -> str | None:
    """Endereço da cópia do Internet Archive, sem as alterações que ele faz para exibir na tela."""
    try:
        resposta = json.loads(obter(f"https://archive.org/wayback/available?url={quote(url, safe='')}"))
    except (FalhaRede, ValueError):
        return None
    copia = resposta.get("archived_snapshots", {}).get("closest", {})
    if not copia.get("available") or copia.get("status") != "200":
        return None
    return f"https://web.archive.org/web/{copia['timestamp']}id_/{url}"


def pagina_html(url: str, destino: Path, atualizar: bool = False) -> str:
    if destino.exists() and not atualizar:
        return destino.read_text(encoding="utf-8")
    texto = obter(url).decode("utf-8", errors="replace")
    destino.parent.mkdir(parents=True, exist_ok=True)
    destino.write_text(texto, encoding="utf-8")
    return texto
