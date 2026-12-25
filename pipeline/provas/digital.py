"""Prova 2020.1, aplicada no computador: alternativas sem letra e resposta marcada no próprio texto.

O PDF oficial mostra a alternativa correta quase sempre por último. Manter essa ordem entregaria a
resposta, então as letras são sorteadas de forma fixa: a mesma questão sai sempre na mesma ordem.
"""

from __future__ import annotations

import hashlib
import re

from . import disciplinas
from .bancas import Layout
from .extrair import Linha, Pagina
from .separar import Bruta, Item, _vao, itens_da_prova, sem_marcador

_OPCOES = re.compile(r"^Opções de respostas?:?$", re.I)
_CORRETA = re.compile(r"^Resposta correta:")
_MARCA = "•"


def _tem_marca(item: Item) -> bool:
    return isinstance(item, Linha) and item.palavras[0].texto == _MARCA


def _blocos(itens: list[Item]) -> list[list[Item]]:
    """Uma marca por alternativa; quando a marca está centralizada no bloco, vale o espaço entre os blocos."""
    marcas = [i for i, it in enumerate(itens) if _tem_marca(it)]
    if len(marcas) == 4 and marcas[0] == 0:
        cortes = marcas
    else:
        vaos = sorted(((_vao(a, b), i) for i, (a, b) in enumerate(zip(itens, itens[1:]), 1)
                       if a.pagina == b.pagina and not _so_marca(b) and not _so_marca(a)), reverse=True)
        cortes = [0] + sorted(i for _, i in vaos[:3])
    return [itens[a:b] for a, b in zip(cortes, cortes[1:] + [len(itens)])]


def _so_marca(item: Item) -> bool:
    return _tem_marca(item) and len(item.palavras) == 1


def sem_opcoes(regiao: list[Item]) -> list[Item]:
    """Número e enunciado, sem as opções, que no original vêm com a resposta marcada."""
    corte = next((i for i, it in enumerate(regiao) if isinstance(it, Linha) and _OPCOES.match(it.texto)), None)
    return regiao[:corte] if corte else regiao[:1]


def _limpar(bloco: list[Item]) -> tuple[list[Item], bool]:
    """Tira a marca e o aviso "Resposta correta:"; diz se o aviso estava ali."""
    saida, correta = [], False
    for it in bloco:
        if _tem_marca(it):
            it = Linha(it.pagina, it.palavras[1:])
        if isinstance(it, Linha) and it.palavras and _CORRETA.match(it.texto):
            correta, it = True, sem_marcador(it, _CORRETA)
        if not isinstance(it, Linha) or it.palavras:
            saida.append(it)
    return saida, correta


def _sorteio(edicao: str, numero: int, blocos: list[list[Item]]) -> list[int]:
    def chave(k: int) -> str:
        texto = " ".join(i.texto for i in blocos[k] if isinstance(i, Linha))
        return hashlib.sha256(f"{edicao}|{numero}|{texto}".encode()).hexdigest()
    return sorted(range(len(blocos)), key=chave)


def separar_digital(paginas: list[Pagina], layout: Layout, edicao: str, total: int = 50) -> tuple[list[Bruta], list[str]]:
    itens = itens_da_prova(paginas, layout)
    marcos = [(int(m[1]), i) for i, it in enumerate(itens) if isinstance(it, Linha) and (m := layout.numero.match(it.texto))]
    avisos = [f"questão {n}: número não encontrado" for n in sorted(set(range(1, total + 1)) - {n for n, _ in marcos})]
    questoes, disciplina = [], None
    inicio = marcos[0][1] if marcos else 0
    for it in itens[:inicio]:
        disciplina = (isinstance(it, Linha) and disciplinas.do_titulo(it.texto)) or disciplina
    for k, (n, ini) in enumerate(marcos):
        corpo = itens[ini:marcos[k + 1][1] if k + 1 < len(marcos) else len(itens)]
        q = Bruta(n, disciplina=disciplina)
        questoes.append(q)
        for it in corpo[1:]:
            titulo = isinstance(it, Linha) and disciplinas.do_titulo(it.texto)
            if titulo:
                disciplina = titulo
                corpo = [i for i in corpo if i is not it]
        q.regiao = corpo
        cabeca = sem_marcador(corpo[0], layout.numero)
        if cabeca.palavras and cabeca.texto in ("ANULADA", "ALTERADO"):
            q.situacao, cabeca = cabeca.texto, Linha(cabeca.pagina, [])
        corte = next((i for i, it in enumerate(corpo) if isinstance(it, Linha) and _OPCOES.match(it.texto)), None)
        q.enunciado = ([cabeca] if cabeca.palavras else []) + corpo[1:corte]
        if corte is None:
            q.avisos.append("lista de opções não encontrada")
            continue
        blocos = [_limpar(b) for b in _blocos(corpo[corte + 1:])]
        if len(blocos) != 4:
            q.avisos.append(f"{len(blocos)} alternativas em vez de 4")
            continue
        for letra, k2 in zip("ABCD", _sorteio(edicao, n, [b for b, _ in blocos])):
            q.alternativas[letra] = blocos[k2][0]
            if blocos[k2][1]:
                q.correta = letra
        if (q.correta is None) != (q.situacao == "ANULADA"):
            q.avisos.append("resposta marcada na prova não combina com a situação da questão")
    return questoes, avisos
