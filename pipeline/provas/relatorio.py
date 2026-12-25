"""Escreve `pipeline/relatorio.md` a partir do que está gravado em `dados/questoes/`."""

from __future__ import annotations

import collections

from . import banco, fontes
from .caminhos import RELATORIO
from .classificar import CORTE_REVISAO
from .disciplinas import DISCIPLINAS

_ORIGEM = {"oficial": "site oficial", "arquivo": "cópia do Internet Archive", "espelho": "espelho"}


def _tabela(cabecalho: list[str], linhas: list[list]) -> list[str]:
    return ["| " + " | ".join(cabecalho) + " |", "|" + " --- |" * len(cabecalho),
            *("| " + " | ".join(str(c) for c in linha) + " |" for linha in linhas), ""]


def no_sorteio(q: dict) -> bool:
    """Entra em simulado aleatório: válida, não anulada, vigente e com classificação segura."""
    return (q["status"] == banco.VALIDA and not q["anulada"] and q["vigencia"] == "vigente"
            and q["confianca_classificacao"] >= CORTE_REVISAO)


def gravar() -> str:
    """Grava o relatório e devolve a frase com o total."""
    esperadas = fontes.carregar()
    dados = {e.id: d for e in esperadas if (d := banco.carregar(e.id)) and d["questoes"]}
    todas = [q for d in dados.values() for q in d["questoes"]]
    validas = [q for q in todas if q["status"] == banco.VALIDA]
    resumo = (f"{len(dados)} de {len(esperadas)} provas, {len(validas):,} questões válidas "
              f"({sum(q['anulada'] for q in validas)} delas anuladas pela banca), "
              f"{sum(map(no_sorteio, todas)):,} liberadas para simulado aleatório").replace(",", ".").replace(". ", ", ")
    md = ["# Relatório da importação", "", f"**{resumo}.**", "",
          "Arquivo gerado por `python pipeline/importar.py montar`. Não edite à mão.", "", "## Por edição", ""]
    linhas = []
    for e in esperadas:
        d = dados.get(e.id)
        if not d:
            linhas.append([e.id, e.banca or "", e.data_prova, "não importada", "", "", "", "", ""])
            continue
        qs = d["questoes"]
        linhas.append([e.id, d["edicao"]["banca"], d["edicao"]["data_prova"], sum(q["status"] == banco.VALIDA for q in qs),
                       sum(q["status"] == banco.REVISAR for q in qs), sum(q["anulada"] for q in qs),
                       sum(q["vigencia"] != "vigente" for q in qs), sum(map(no_sorteio, qs)),
                       f"{d['prova']['gabarito_status']} ({_ORIGEM.get(d['prova']['gabarito_origem'], 'sem origem')})"])
    md += _tabela(["Edição", "Banca", "Data", "Válidas", "Com falha", "Anuladas", "Vigência a conferir",
                   "No sorteio", "Gabarito"], linhas)

    md += ["## O que falhou", ""]
    falhas = [f"- {e.id}: não importada" for e in esperadas if e.id not in dados]
    falhas += [f"- {ed}: {f}" for ed, d in dados.items() for f in d["falhas"]]
    falhas += [f"- {q['id']}: {'; '.join(q['motivos'])}" for q in todas if q["motivos"]]
    md += (falhas or ["Nada."]) + [""]

    md += ["## Por disciplina", ""]
    pesos = banco.estatisticas()["pesos"]
    cont = collections.Counter(q["disciplina"] for q in todas)
    livres = collections.Counter(q["disciplina"] for q in todas if no_sorteio(q))
    md += _tabela(["Disciplina", "Questões", "No sorteio", "Peso em uso", "Peso inicial", "Recalculado (provas da FGV)"],
                  [[nome, cont[s], livres[s], pesos[s]["em_uso"], pesos[s]["inicial"], pesos[s]["calculado"]]
                   for s, (nome, _) in DISCIPLINAS.items()])

    md += ["## Vigência a conferir", ""]
    motivos = collections.Counter(m.strip(" .") + "." for q in todas if q["vigencia_motivo"]
                                  for m in q["vigencia_motivo"].split(". "))
    md += _tabela(["Motivo", "Questões"], [[m, n] for m, n in motivos.most_common()])

    md += ["## Classificação a conferir", ""]
    fila = [q for q in todas if q["confianca_classificacao"] < CORTE_REVISAO]
    md += [f"- {q['id']}: {q['tema']} (confiança {q['confianca_classificacao']})".replace("0.", "0,") for q in fila] or ["Nada."]

    vistas = collections.defaultdict(list)
    for q in todas:
        vistas[banco.montar_chave(q["enunciado_md"] + "".join(q["alternativas"].values()))].append(q["id"])
    repetidas = [ids for ids in vistas.values() if len(ids) > 1]
    md += ["", "## Questões idênticas em provas diferentes", "", *([f"- {', '.join(i)}" for i in repetidas] or ["Nenhuma."]), ""]
    RELATORIO.write_text("\n".join(md), encoding="utf-8", newline="\n")
    return resumo
