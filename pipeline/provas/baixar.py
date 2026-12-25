"""Baixa a prova e o gabarito de cada edição e registra a origem em dados/manifesto.json."""

from __future__ import annotations

import json
from collections import Counter
from datetime import date

from . import descobrir, rede
from .caminhos import CACHE_PAGINAS, CACHE_PDF, MANIFESTO
from .fontes import Edicao

EDITAL_URL = "https://conhecimento.fgv.br/sites/default/files/concursos/cfc-edital-2026.3-05.10.2026.pdf"


def ler_manifesto() -> dict:
    return json.loads(MANIFESTO.read_text(encoding="utf-8")) if MANIFESTO.exists() else {}


def gravar_manifesto(m: dict) -> None:
    ordenado = dict(sorted(m.items(), reverse=True))
    MANIFESTO.write_text(json.dumps(ordenado, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")


def _candidatos(e: Edicao, compartilhada: bool, atualizar: bool, falhas: list[str]):
    """Listas de (url, origem, status) para prova e gabarito, da melhor para a pior."""
    links = []
    for nome, url in (("", e.pagina), ("-banca", e.pagina_banca)):
        if not url:
            continue
        try:
            html = rede.pagina_html(url, CACHE_PAGINAS / f"{e.id}{nome}.html", atualizar)
            links.append(descobrir.links_pdf(html, url))
        except rede.FalhaRede as f:
            falhas.append(f"página {url}: {f}")

    provas = [(e.prova, "oficial", None)] if e.prova else []
    gabaritos = [(e.gabarito, "oficial", e.gabarito_status or "indefinido")] if e.gabarito else []
    # Página que serve a duas edições (2024.1 e 2024.1-RS) não diz de qual delas é o arquivo.
    for pagina in [] if compartilhada else links:
        provas += [(x.url, "oficial", None) for x in descobrir.provas_em_ordem(pagina)]
        gabaritos += [(x.url, "oficial", x.status) for x in descobrir.gabaritos_em_ordem(pagina)]
    gabaritos.sort(key=lambda c: -descobrir.ORDEM_STATUS[c[2]])
    if e.espelho_prova:
        provas.append((e.espelho_prova, "espelho", None))
    if e.espelho_gabarito:
        gabaritos.append((e.espelho_gabarito, "espelho", "indefinido"))
    return provas, gabaritos


def _obter_pdf(url: str) -> tuple[bytes, int]:
    conteudo = rede.obter(url)
    return conteudo, rede.conferir_pdf(conteudo)


def _baixar_um(eid: str, tipo: str, candidatos, anterior: dict | None, falhas: list[str]) -> dict | None:
    destino = CACHE_PDF / f"{eid}-{tipo}.pdf"
    guardado = anterior and destino.exists() and rede.sha256(destino.read_bytes()) == anterior["sha256"]
    vistos = set()
    for url, origem, status in candidatos:
        if url in vistos:
            continue
        vistos.add(url)
        if guardado and url in (anterior["url"], anterior.get("url_oficial")):
            return anterior
        item = {"url": url, "origem": origem}
        try:
            conteudo, paginas = _obter_pdf(url)
        except rede.FalhaRede as f:
            falhas.append(f"{tipo} {url}: {f}")
            copia = rede.copia_arquivada(url) if isinstance(f, rede.ForaDoAr) and origem == "oficial" else None
            if not copia:
                continue
            try:
                conteudo, paginas = _obter_pdf(copia)
            except rede.FalhaRede as f2:
                falhas.append(f"{tipo} {copia}: {f2}")
                continue
            item = {"url": copia, "url_oficial": url, "origem": "arquivo"}
        destino.parent.mkdir(parents=True, exist_ok=True)
        destino.write_bytes(conteudo)
        item |= {"sha256": rede.sha256(conteudo), "bytes": len(conteudo), "paginas": paginas,
                 "baixado_em": date.today().isoformat()}
        if tipo == "gabarito":
            item["status"] = status
        return item
    return None


def baixar(edicoes: list[Edicao], todas: list[Edicao], atualizar: bool = False, avisar=print) -> dict:
    manifesto = ler_manifesto()
    uso = Counter(e.pagina for e in todas if e.pagina)
    for e in edicoes:
        falhas: list[str] = []
        antes = manifesto.get(e.id, {})
        provas, gabaritos = _candidatos(e, uso[e.pagina] > 1, atualizar, falhas)
        registro = {
            "prova": _baixar_um(e.id, "prova", provas, antes.get("prova"), falhas),
            "gabarito": _baixar_um(e.id, "gabarito", gabaritos, antes.get("gabarito"), falhas),
            "falhas": falhas,
        }
        manifesto[e.id] = registro
        gravar_manifesto(manifesto)
        resumo = " | ".join(
            f"{t}: {r['origem']}, {r['paginas']} p., {r['bytes'] // 1024} KB" + (f", {r['status']}" if "status" in r else "")
            if (r := registro[t]) else f"{t}: FALTA" for t in ("prova", "gabarito"))
        avisar(f"{e.id}: {resumo}" + (f" | falhas: {falhas}" if falhas else ""))
    return manifesto


def baixar_edital() -> None:
    destino = CACHE_PDF / "edital-2026.3.pdf"
    if not destino.exists():
        conteudo = rede.obter(EDITAL_URL)
        rede.conferir_pdf(conteudo)
        destino.parent.mkdir(parents=True, exist_ok=True)
        destino.write_bytes(conteudo)
