"""Junta tudo: lê a prova, cruza com o gabarito, classifica, valida e grava `dados/questoes/<edição>.json`."""

from __future__ import annotations

import collections
import json
import re
from concurrent.futures import ProcessPoolExecutor
from dataclasses import dataclass, field
from datetime import date

import pymupdf

from . import bancas, classificar, correcoes, digital, disciplinas, extrair, fontes, gabarito, montar
from . import normas, recortes, separar, vigencia
from .baixar import ler_manifesto
from .caminhos import CACHE_PDF, ESTATISTICAS, QUESTOES, RECORTES
from .disciplinas import ARVORE_EDITAL, DISCIPLINAS, FOLHAS

VALIDA, REVISAR = "valida", "revisar"
TOTAL = 50
PROCESSOS = 4
_MARCADOR = re.compile(r"\{\{(tabela|figura):(\d+)\}\}")


@dataclass
class Lida:
    """Prova lida, ainda sem classificação."""
    edicao: str
    questoes: list[dict] = field(default_factory=list)
    falhas: list[str] = field(default_factory=list)


def ler_edicao(edicao_id: str, com_recortes: bool = True) -> Lida:
    e = next(x for x in fontes.carregar() if x.id == edicao_id)
    saida = Lida(e.id)
    prova, gab = (CACHE_PDF / f"{e.id}-{t}.pdf" for t in ("prova", "gabarito"))
    if not prova.exists():
        saida.falhas.append("prova não baixada")
        return saida
    layout = bancas.layout_da_edicao(e.ano, e.numero)
    paginas, _ = extrair.ler_pdf(prova)
    if layout is bancas.DIGITAL:
        questoes, avisos = digital.separar_digital(paginas, layout, e.id)
        respostas = {q.numero: q.correta or (gabarito.ANULADA if q.situacao == "ANULADA" else None) for q in questoes}
    else:
        questoes, avisos = separar.separar(paginas, layout)
        try:
            respostas = gabarito.ler_respostas(gabarito.texto_pdf(gab)) if gab.exists() else {}
            if not respostas:
                saida.falhas.append("gabarito não baixado")
        except gabarito.GabaritoInvalido as erro:
            respostas = {}
            saida.falhas.append(f"gabarito: {erro}")
    saida.falhas += avisos

    ajustes = correcoes.carregar().get(e.id, {})
    texto = montar.medir(questoes)
    with pymupdf.open(prova) as doc:
        for q in questoes:
            m = montar.montar(q, texto)
            if str(q.numero) in ajustes:
                correcoes.aplicar(m, ajustes[str(q.numero)])
            resposta = respostas.get(q.numero)
            pasta = f"{e.id}/q{q.numero:02d}"
            figuras = [{"alt": f.alt, "url": f"{pasta}-fig{k}.webp"} for k, f in enumerate(m.figuras, 1)]
            if com_recortes:
                recortes.salvar(recortes.imagem(doc, [q.apoio, _regiao(q, layout)]), RECORTES / f"{pasta}.webp")
                for f, item in zip(m.figuras, figuras):
                    recortes.salvar(recortes.imagem(doc, [[f]]), RECORTES / item["url"])
            saida.questoes.append({
                "id": f"{e.id}-{q.numero:02d}", "numero": q.numero, "origem": "oficial",
                "apoio_md": m.apoio_md or None, "enunciado_md": m.enunciado_md, "alternativas": m.alternativas,
                "tabelas": m.tabelas, "figuras": figuras, "recorte_url": f"{pasta}.webp",
                "gabarito": resposta if resposta in tuple("ABCD") else None,
                "anulada": resposta == gabarito.ANULADA,
                "ordem_sorteada": layout is bancas.DIGITAL,
                "avisos": q.avisos + m.avisos,
            })
    return saida


def _regiao(q: separar.Bruta, layout: bancas.Layout) -> list[separar.Item]:
    """Na prova digital o original mostra a resposta: o recorte para antes das opções."""
    return digital.sem_opcoes(q.regiao) if layout is bancas.DIGITAL else q.regiao


def texto_da_questao(q: dict) -> str:
    """Enunciado, alternativas e suas tabelas. O texto de apoio fica de fora: ele não é o assunto da questão."""
    corpo = "\n".join([q["enunciado_md"], *q["alternativas"].values()])
    usadas = [q["tabelas"][int(n) - 1] for tipo, n in _MARCADOR.findall(corpo)
              if tipo == "tabela" and int(n) <= len(q["tabelas"])]
    return "\n".join([corpo] + [" ".join(c for linha in t["linhas"] for c in linha) for t in usadas])


def problemas(q: dict) -> list[str]:
    """Validação do conteúdo. Qualquer problema tira a questão do alcance do estudante."""
    achados = list(q["avisos"])
    if not q["enunciado_md"].strip():
        achados.append("enunciado vazio")
    alternativas = q["alternativas"]
    if list(alternativas) != list("ABCD"):
        achados.append(f"alternativas {''.join(alternativas) or 'ausentes'} em vez de ABCD")
    if any(not t.strip() for t in alternativas.values()):
        achados.append("alternativa vazia")
    # Iguais entre si só é aceitável em questão anulada, que pode ter caído justamente por isso.
    if len({montar_chave(t) for t in alternativas.values()}) < len(alternativas) and not q["anulada"]:
        achados.append("alternativas repetidas")
    if q["anulada"] == (q["gabarito"] is not None):
        achados.append("sem gabarito de A a D nem anulação")
    textos = [q["apoio_md"] or "", q["enunciado_md"], *alternativas.values()]
    usados = collections.Counter((t, int(n)) for x in textos for t, n in _MARCADOR.findall(x))
    existentes = {(t, k) for t, lista in (("tabela", q["tabelas"]), ("figura", q["figuras"]))
                  for k in range(1, len(lista) + 1)}
    if set(usados) != existentes:
        achados.append("tabela ou figura fora do lugar")
    if any(not f["alt"] for f in q["figuras"]):
        achados.append("figura sem descrição")
    return achados


def montar_chave(texto: str) -> str:
    return re.sub(r"\s+", " ", texto).strip()


def completar(lida: Lida, e: fontes.Edicao, rotulos: dict, sugestor) -> dict:
    """Aplica classificação, vigência e validação, e devolve o conteúdo do arquivo da edição."""
    registro = ler_manifesto().get(e.id, {})
    vistos = collections.Counter(montar_chave(q["enunciado_md"] + "".join(q["alternativas"].values()))
                                 for q in lida.questoes)
    data = date.fromisoformat(e.data_prova)
    questoes = []
    for q in lida.questoes:
        texto = texto_da_questao(q)
        c = rotulos.get(e.id, {}).get(q["numero"]) or sugestor().sugerir(texto, q["numero"])
        disciplina = FOLHAS[c.tema].disciplina
        citadas = [] if disciplina == "portugues" else normas.citadas(texto)
        situacao, motivo = vigencia.avaliar(texto, c.tema, disciplina, citadas, data)
        motivos = problemas(q)
        if vistos[montar_chave(q["enunciado_md"] + "".join(q["alternativas"].values()))] > 1:
            motivos.append("questão duplicada na prova")
        questoes.append({k: v for k, v in q.items() if k != "avisos"} | {
            "disciplina": disciplina, "tema": c.tema, "tema_relacionado": c.tema_relacionado,
            "dificuldade": c.dificuldade, "confianca_classificacao": c.confianca, "origem_classificacao": c.origem,
            "normas": citadas, "vigencia": situacao, "vigencia_motivo": motivo,
            "status": REVISAR if motivos else VALIDA, "motivos": motivos})
    prova, gab = registro.get("prova") or {}, registro.get("gabarito") or {}
    anuladas = any(q["anulada"] for q in questoes)
    status = gabarito.ler_status(gabarito.texto_pdf(CACHE_PDF / f"{e.id}-gabarito.pdf"), gab.get("status"), anuladas) \
        if (CACHE_PDF / f"{e.id}-gabarito.pdf").exists() else None
    return {
        "edicao": {"id": e.id, "ano": e.ano, "numero": e.numero, "reaplicacao": e.reaplicacao,
                   "banca": bancas.banca_da_edicao(e.ano), "data_prova": e.data_prova, "status_data": "confirmada",
                   "fonte_url": e.pagina},
        "prova": {"caderno_tipo": "1" if e.ano >= 2018 and (e.ano, e.numero) != (2020, 1) else "único",
                  "pdf_url": prova.get("url"), "pdf_hash": prova.get("sha256"), "gabarito_url": gab.get("url"),
                  "gabarito_origem": gab.get("origem"), "gabarito_status": status},
        "falhas": lida.falhas + [f"baixada, depois de falhar em outra fonte: {f}" for f in registro.get("falhas", [])],
        "questoes": questoes}


def carregar(edicao_id: str) -> dict | None:
    arq = QUESTOES / f"{edicao_id}.json"
    return json.loads(arq.read_text(encoding="utf-8")) if arq.exists() else None


def gravar_json(caminho, dados) -> None:
    caminho.parent.mkdir(parents=True, exist_ok=True)
    caminho.write_text(json.dumps(dados, ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n")


def importar(ids: list[str], com_recortes: bool = True, avisar=print) -> list[tuple[str, int, str | None, str | None]]:
    """Importa as edições e devolve o que mudou no gabarito: (edição, questão, antes, depois)."""
    edicoes = {e.id: e for e in fontes.carregar()}
    rotulos = classificar.carregar()
    guardado: list[classificar.Sugestor] = []

    def sugestor() -> classificar.Sugestor:
        if not guardado:
            guardado.append(classificar.Sugestor([
                (texto_da_questao(q), q["numero"], q["tema"], q["dificuldade"], ed)
                for ed in rotulos if (d := carregar(ed)) for q in d["questoes"] if q["origem_classificacao"] == "leitura"]))
        return guardado[0]

    mudancas = []
    with ProcessPoolExecutor(min(PROCESSOS, len(ids))) as grupo:
        for lida in grupo.map(ler_edicao, ids, [com_recortes] * len(ids)):
            novo = completar(lida, edicoes[lida.edicao], rotulos, sugestor)
            antes = carregar(lida.edicao)
            if antes:
                velho = {q["numero"]: _resposta(q) for q in antes["questoes"]}
                mudancas += [(lida.edicao, q["numero"], velho[q["numero"]], _resposta(q)) for q in novo["questoes"]
                             if q["numero"] in velho and velho[q["numero"]] != _resposta(q)]
            gravar_json(QUESTOES / f"{lida.edicao}.json", novo)
            validas = sum(q["status"] == VALIDA for q in novo["questoes"])
            avisar(f"{lida.edicao}: {validas} de {TOTAL} questões válidas")
    gravar_json(ESTATISTICAS, estatisticas())
    return mudancas


def _resposta(q: dict) -> str | None:
    return gabarito.ANULADA if q["anulada"] else q["gabarito"]


def pesos(contagem: collections.Counter, total: int = TOTAL) -> dict[str, int]:
    """Distribui as questões do simulado na proporção observada; as sobras vão para as maiores frações."""
    soma = sum(contagem.values())
    exato = {d: contagem[d] * total / soma for d in DISCIPLINAS}
    saida = {d: int(x) for d, x in exato.items()}
    for d in sorted(exato, key=lambda d: saida[d] - exato[d])[:total - sum(saida.values())]:
        saida[d] += 1
    return saida


def estatisticas() -> dict:
    """Quantas questões cada disciplina e tema tiveram por prova, e os pesos recalculados com as provas da FGV."""
    todas = [d for e in fontes.carregar() if (d := carregar(e.id))]
    fgv = [d for d in todas if d["edicao"]["banca"] == "FGV"]
    por_disc = {d["edicao"]["id"]: collections.Counter(q["disciplina"] for q in d["questoes"]) for d in todas}
    por_tema = collections.Counter(q["tema"] for d in todas for q in d["questoes"])
    recentes = collections.Counter(q["tema"] for d in fgv for q in d["questoes"])
    calculados = pesos(sum((por_disc[d["edicao"]["id"]] for d in fgv), collections.Counter())) if fgv else {}
    return {
        "base_dos_pesos": [d["edicao"]["id"] for d in fgv],
        "pesos": {d["slug"]: {"em_uso": d["peso_simulado"], "inicial": d["peso_inicial"], "calculado": calculados.get(d["slug"])}
                  for d in ARVORE_EDITAL["disciplinas"]},
        "questoes_por_disciplina": {ed: {s: c[s] for s in DISCIPLINAS} for ed, c in por_disc.items()},
        "questoes_por_tema": {t: {"todas": por_tema[t], "fgv": recentes[t]} for t in FOLHAS}}
