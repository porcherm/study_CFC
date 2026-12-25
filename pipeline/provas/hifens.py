"""Une palavras partidas no fim da linha: "admi-" + "nistrativas", mas "considerando-" + "se" mantém o hífen."""

from __future__ import annotations

import re

_COMPOSTAS = frozenset("""contábil-financeira contábil-financeiro contábil-financeiras contábil-financeiros data-base
    desvio-padrão desvios-padrão inter-relacionadas inter-relacionados investidor-anjo matéria-prima matérias-primas
    perito-contador perito-assistente perito-oficial salário-de-contribuição salário-família salário-maternidade
    mão-de-obra não-sócios técnico-contábil técnico-profissional técnico-científico bem-vindo décimo-terceiro
    vale-transporte custo-padrão custo-volume-lucro custo-benefício quilowatt-hora quilowatts-hora homem-hora homens-hora
    hora-máquina horas-máquina hora-homem horas-homem""".split())
_GERUNDIO = re.compile(r"ndo-(?:se|me|nos|os?|as?|lhes?)$")
_INFINITIVO = re.compile(r"[áêíô]-l[oa]s?$")
_REFLEXIVO = re.compile(r"^[a-z]{3,}(?:[ae]|[ae]m|ou|ram|ndo)-(?:se|lhes?)$")


def unir(antes: str, depois: str) -> str:
    """Recebe o fim de uma linha terminado em hífen e o começo da seguinte."""
    # Endereço de internet, sigla ou código: o hífen faz parte.
    if re.search(r"https?:|www\.|/|\s-\S*$|^-", antes) or depois[:1].isdigit() or (depois[:1].isupper() and not antes[-2:-1].isupper()):
        return antes + depois
    a = re.search(r"[^\W\d_]+(?:-[^\W\d_]+)*-$", antes)
    b = re.match(r"[^\W\d_]+(?:-[^\W\d_]+)*", depois)
    if not a or not b:
        return antes + depois
    palavra = (a[0] + b[0]).lower()
    if palavra in _COMPOSTAS or palavra.startswith("não-") or any(r.search(palavra) for r in (_GERUNDIO, _INFINITIVO, _REFLEXIVO)):
        return antes + depois
    return antes[:-1] + depois
