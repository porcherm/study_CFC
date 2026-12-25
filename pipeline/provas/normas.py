"""Normas e leis citadas no texto da questão, com um nome único para cada uma."""

from __future__ import annotations

import re

_LEIS = {   # número: (tipo, ano)
    "6404": ("Lei", 1976), "4320": ("Lei", 1964), "10406": ("Lei", 2002), "5172": ("Lei", 1966),
    "11638": ("Lei", 2007), "12973": ("Lei", 2014), "8212": ("Lei", 1991), "9249": ("Lei", 1995),
    "13467": ("Lei", 2017), "13429": ("Lei", 2017), "14133": ("Lei", 2021), "8987": ("Lei", 1995),
    "12030": ("Lei", 2009), "5452": ("Decreto-Lei", 1943), "9295": ("Decreto-Lei", 1946),
    "2848": ("Decreto-Lei", 1940), "101": ("Lei Complementar", 2000), "116": ("Lei Complementar", 2003),
    "123": ("Lei Complementar", 2006), "214": ("Lei Complementar", 2025),
}
_POR_NOME = [
    (r"Lei das Sociedades (?:por Ações|Anônimas)|Lei das SAs?\b", "Lei 6.404/1976"),
    (r"Lei de Responsabilidade Fiscal|\bLRF\b", "Lei Complementar 101/2000"),
    (r"Código Civil", "Lei 10.406/2002"),
    (r"Código Tributário Nacional|\bCTN\b", "Lei 5.172/1966"),
    (r"Consolidação das Leis do Trabalho|\bCLT\b", "Decreto-Lei 5.452/1943"),
    (r"Código de Processo Civil", "Código de Processo Civil"),
    (r"Constituição (?:Federal|da República)", "Constituição Federal"),
    (r"Manual de Contabilidade Aplicad[ao] ao Setor Público|\bMCASP\b", "MCASP"),
]
_NBC = re.compile(r"\bNBC[ -]?(TG|TA|TI|TP|TSP|TO|TR|TSC|TDS|PG|PA|PO|PP|T ?SP|T)[ -]?"
                  r"(?:n\S? ?)?(\d{1,4}(?:\.\d+)?|Estrutura(?= Conceitual))?", re.I)
_CPC = re.compile(r"\bCPC ?\(?(\d{2})\)?(?!\d)")
_ITG = re.compile(r"\b(ITG|CTG|CTSP) (\d{2,4})\b")
_RES = re.compile(r"Resolu[çc](?:ão|ões)(?: CFC)?(?: n\S{0,2})? ?(\d{1,2}\.?\d{3}|\d{3})/(\d{4}|\d{2})\b", re.I)
_RES_EXTENSO = re.compile(r"Resolução CFC n\S{0,2} ?(\d\.\d{3}), de [^,]{0,25}?(\d{4})")
_LEI = re.compile(r"\b(?:Decreto-)?Lei(?: Complementar| Federal)?(?: n\S{0,3})? ?(\d{1,2}\.?\d{3}|\d{3})(?!\d)", re.I)
_LC_NUMERO = re.compile(r"\bLC ?(?:n\S{0,3} ?)?(\d{3})\b")
_OUTRAS = re.compile(r"\b(Instrução(?: Normativa)? (?:CVM|RFB))(?: n\S{0,2})? ?([\d.]+)/(\d{2,4})")


def _ano(texto: str) -> int:
    n = int(texto)
    return n if n > 99 else (1900 if n > 40 else 2000) + n


def _milhar(digitos: str) -> str:
    n = digitos.replace(".", "")
    return f"{int(n):,}".replace(",", ".")


def citadas(texto: str) -> list[str]:
    """Só o que está escrito na questão. A revisão (R1, R2…) fica de fora do nome."""
    texto = re.sub(r"\*|</?\w+>|\\", "", texto)
    texto = re.sub(r"\s+", " ", texto).replace("Código d e", "Código de")
    achadas: list[tuple[int, str]] = []
    for m in _NBC.finditer(texto):
        tipo, numero = m[1].upper().replace(" ", ""), m[2]
        if not numero:
            continue
        if numero.lower() == "estrutura":
            if tipo in ("TG", "TSP"):
                achadas.append((m.start(), f"NBC {tipo} Estrutura Conceitual"))
        elif numero.startswith("16.") or (tipo == "T" and numero == "16"):
            achadas.append((m.start(), f"NBC T {numero}"))
        else:
            achadas.append((m.start(), f"NBC {tipo} {numero.zfill(2)}"))
    achadas += [(m.start(), f"NBC TG {m[1]}") for m in _CPC.finditer(texto)]
    achadas += [(m.start(), f"{m[1]} {m[2]}") for m in _ITG.finditer(texto)]
    achadas += [(m.start(), f"Resolução CFC {_milhar(m[1])}/{_ano(m[2])}")
                for r in (_RES, _RES_EXTENSO) for m in r.finditer(texto)]
    for r in (_LEI, _LC_NUMERO):
        for m in r.finditer(texto):
            numero = m[1].replace(".", "")
            if numero in _LEIS:
                tipo, ano = _LEIS[numero]
                achadas.append((m.start(), f"{tipo} {_milhar(numero)}/{ano}"))
    achadas += [(m.start(), f"{m[1]} {m[2]}/{_ano(m[3])}") for m in _OUTRAS.finditer(texto)]
    for padrao, nome in _POR_NOME:
        achadas += [(m.start(), nome) for m in re.finditer(padrao, texto, re.I if "Lei" in padrao else 0)]
    return list(dict.fromkeys(nome for _, nome in sorted(achadas)))
