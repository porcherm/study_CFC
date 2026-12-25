"""Tema, dificuldade e confiança de cada questão.

As etiquetas de `dados/classificacao.json` vieram da leitura de cada questão. Questão sem etiqueta (prova
nova) recebe uma sugestão automática, aprendida com as já lidas, e vai para a fila de revisão.
"""

from __future__ import annotations

import collections
import json
import re
from dataclasses import dataclass

import numpy as np

from .caminhos import CLASSIFICACAO
from .disciplinas import FOLHAS, normalizar

CORTE_REVISAO = 0.8       # abaixo disso a classificação vai para revisão
CONFIANCA_LIDA = 0.95
CONFIANCA_DUVIDA = 0.7    # lida, mas com mais de um tema possível
_PESO_POSICAO, _LAMBDA = 0.2, 0.3


@dataclass
class Classificacao:
    tema: str
    dificuldade: int
    confianca: float
    origem: str                         # "leitura" ou "automatica"
    tema_relacionado: str | None = None


def carregar() -> dict[str, dict[int, Classificacao]]:
    bruto = json.loads(CLASSIFICACAO.read_text(encoding="utf-8"))
    return {ed: {int(n): Classificacao(q["tema"], q["dificuldade"],
                                       CONFIANCA_DUVIDA if q.get("duvida") else CONFIANCA_LIDA,
                                       "leitura", q.get("tema_relacionado"))
                 for n, q in questoes.items()} for ed, questoes in bruto.items()}


def _termos(texto: str) -> collections.Counter:
    p = [w[:7] for w in re.findall(r"[a-z]{3,}", normalizar(texto))]
    return collections.Counter(p + [f"{a}_{b}" for a, b in zip(p, p[1:])])


class Sugestor:
    """Regressão ridge sobre as palavras (TF-IDF) e a posição da questão na prova."""

    def __init__(self, exemplos: list[tuple[str, int, str, int, str]]):
        """Cada exemplo: (texto, número na prova, tema, dificuldade, edição)."""
        textos, numeros, temas, dificuldades, edicoes = zip(*exemplos)
        docs = [_termos(t) for t in textos]
        freq = collections.Counter(t for d in docs for t in d)
        self._idf = {t: (i, np.log(len(docs) / n)) for i, (t, n) in
                     enumerate((t, n) for t, n in sorted(freq.items()) if n >= 2)}
        self._x = np.stack([self._vetor(d) for d in docs])
        self._numeros = np.array(numeros, float)
        self.temas = sorted(set(temas))
        self._dificuldade = {t: int(np.median([d for d, x in zip(dificuldades, temas) if x == t])) for t in self.temas}
        certo = np.array([self.temas.index(t) for t in temas])
        y = np.zeros((len(docs), len(self.temas)))
        y[np.arange(len(docs)), certo] = 1
        inversa = np.linalg.inv(self._nucleo(self._x, self._numeros) + _LAMBDA * np.eye(len(docs)))
        self._alfa = inversa @ y
        # A confiança é a taxa de acerto medida em provas que o modelo não viu, para margens parecidas.
        previsto = np.zeros_like(y)
        for e in set(edicoes):
            ix = np.array([i for i, x in enumerate(edicoes) if x == e])
            previsto[ix] = y[ix] - np.linalg.solve(inversa[np.ix_(ix, ix)], self._alfa[ix])
        margem = self._margens(previsto)
        ordem = np.argsort(margem)
        self._margem = margem[ordem]
        self._acerto = (previsto.argmax(1) == certo)[ordem].astype(float)
        self.acerto_geral = float(self._acerto.mean())

    def _vetor(self, termos: collections.Counter) -> np.ndarray:
        v = np.zeros(len(self._idf), np.float32)
        for t, n in termos.items():
            if t in self._idf:
                i, idf = self._idf[t]
                v[i] = (1 + np.log(n)) * idf
        return v / (np.linalg.norm(v) or 1)

    def _nucleo(self, x: np.ndarray, numeros: np.ndarray) -> np.ndarray:
        perto = np.exp(-((numeros[:, None] - self._numeros[None]) / 4) ** 2 / 2)
        return x @ self._x.T + _PESO_POSICAO * perto

    @staticmethod
    def _margens(p: np.ndarray) -> np.ndarray:
        dois = np.sort(p, 1)[:, -2:]
        return dois[:, 1] - dois[:, 0]

    def sugerir(self, texto: str, numero: int) -> Classificacao:
        p = self._nucleo(self._vetor(_termos(texto))[None], np.array([float(numero)])) @ self._alfa
        tema = self.temas[int(p[0].argmax())]
        k = int(np.searchsorted(self._margem, self._margens(p)[0]))
        janela = min(100, len(self._acerto))
        ini = min(max(0, k - janela // 2), len(self._acerto) - janela)
        confianca = round(float(self._acerto[ini:ini + janela].mean()), 2)
        return Classificacao(tema, self._dificuldade[tema], confianca, "automatica")


def disciplina(tema: str) -> str:
    return FOLHAS[tema].disciplina
