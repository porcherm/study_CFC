"""Diz se a questão ainda combina com as normas atuais.

`desatualizada`: a questão pergunta sobre norma ou instituto que deixou de existir.
`revisar`: uma mudança pode alterar a resposta e ninguém conferiu ainda.
As regras usam a data da prova, o tema e as normas citadas. As fontes estão em DECISOES.md.
"""

from __future__ import annotations

import re
from datetime import date

VIGENTE, REVISAR, DESATUALIZADA = "vigente", "revisar", "desatualizada"

_PRINCIPIOS = {"Resolução CFC 750/1993", "Resolução CFC 1.282/2010", "Resolução CFC 1.111/2007",
               "Resolução CFC 1.367/2011"}
_NBCT16 = {f"NBC T 16.{n}" for n in range(1, 6)}
_CONSUMO = re.compile(r"\bICMS|\bIPI\b|\bPIS\b|\bCOFINS\b|\bISS(?:QN)?\b", re.I)
_REFORMA = re.compile(r"\bIBS\b|\bCBS\b|Imposto Seletivo|214/2025")
_INSTRUMENTOS = re.compile(
    r"instrumentos? financeiros?|ativos? financeiros?|passivos? financeiros?|liquidação duvidosa|devedores duvidosos"
    r"|perdas? estimadas? (?:com|em|para|de) cr|mantid[oa]s? até o vencimento|dispon[ií]ve(?:l|is) para venda", re.I)
# Temas em que o tributo entra na conta ou é o próprio assunto. Em balanços, ele costuma ser só mais uma linha.
_TEMAS_CONSUMO = {"dir-tributos", "dir-ctn", "dir-simples", "dir-constitucional", "mercadorias", "estoques", "preco-venda",
                  "materiais-mao-de-obra", "custo-producao", "receitas", "imobilizado"}
_RELATORIO_AUDITORIA = {"aud-opiniao", "aud-opiniao-modificada", "aud-enfase"}


def avaliar(texto: str, tema: str, disciplina: str, normas: list[str], data: date) -> tuple[str, str | None]:
    """Devolve a situação e os motivos, do mais grave para o mais leve."""
    if disciplina == "portugues":
        return VIGENTE, None
    n = set(normas)
    fora, rever = [], []

    if n & _PRINCIPIOS or (tema == "principios" and data < date(2016, 10, 4)):
        fora.append("Trata dos Princípios de Contabilidade da Resolução CFC 750/1993, revogada em 2016.")
    if n & _NBCT16:
        fora.append("Cita as NBC T 16.1 a 16.5, revogadas pela NBC TSP Estrutura Conceitual em 2016.")
    if disciplina == "direito" and re.search(r"\bEIRELI\b|empresa individual de responsabilidade limitada", texto, re.I):
        fora.append("Trata da EIRELI, extinta pela Lei 14.195/2021.")

    if data.year < 2018:
        if tema == "receitas" or n & {"NBC TG 30", "NBC TG 17"}:
            rever.append("Receita: a NBC TG 47 passou a valer em 2018.")
        if tema != "provisoes" and (n & {"NBC TG 38", "NBC TG 39", "NBC TG 40"} or _INSTRUMENTOS.search(texto)):
            rever.append("Instrumentos financeiros: a NBC TG 48 passou a valer em 2018.")
        if tema == "dir-simples":
            rever.append("Simples Nacional: as tabelas mudaram em 2018 (Lei Complementar 155/2016).")
    if data.year < 2019 and tema == "arrendamentos":
        rever.append("Arrendamentos: a NBC TG 06 (R3) passou a valer em 2019.")
    if disciplina == "etica" and (data < date(2019, 6, 1) and tema in ("codigo-etica", "normas-profissionais")
                                  or "Resolução CFC 803/1996" in n):
        rever.append("Ética: o código atual é a NBC PG 01, em vigor desde 01/06/2019.")
    elif tema == "normas-profissionais" and data.year < 2020:
        rever.append("Ética: as NBC PG 100, 200 e 300 foram revisadas em 2020.")
    if data.year < 2020 and (tema.startswith("ec-") or "NBC TG Estrutura Conceitual" in n):
        rever.append("Estrutura Conceitual: a versão atual passou a valer em 2020.")
    if "NBC TG 51" not in n:
        if tema == "dre":
            rever.append("DRE: a NBC TG 51 muda a apresentação a partir de 2027.")
        elif tema == "apresentacao-demonstracoes" or "NBC TG 26" in n:
            rever.append("A NBC TG 51 substitui a NBC TG 26 a partir de 2027.")
    if tema in _TEMAS_CONSUMO and _CONSUMO.search(texto) and not _REFORMA.search(texto):
        rever.append("Tributos sobre o consumo: em transição pela reforma (Lei Complementar 214/2025).")
    if disciplina == "setor-publico" and tema != "sp-legislacao" and data.year < 2025:
        rever.append("Setor público: o edital atual cobra a 11ª edição do MCASP, válida desde 2025.")
    if tema == "dir-trabalho" and data < date(2017, 11, 11):
        rever.append("Direito do trabalho: anterior à reforma da Lei 13.467/2017.")
    if disciplina == "pericia" and data < date(2016, 3, 18):
        rever.append("Perícia: anterior ao Código de Processo Civil atual, em vigor desde 18/03/2016.")
    if tema in _RELATORIO_AUDITORIA and data.year < 2017:
        rever.append("Auditoria: o relatório do auditor mudou para exercícios encerrados a partir de 31/12/2016.")
    if "Resolução CFC 1.370/2011" in n or (tema == "conselhos" and data < date(2021, 2, 24)):
        rever.append("Conselhos: o edital atual cobra a Resolução CFC 1.612/2021.")

    situacao = DESATUALIZADA if fora else REVISAR if rever else VIGENTE
    return situacao, " ".join(fora + rever) or None
