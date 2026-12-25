"""Uma palavra da página, com posição e estilo."""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(slots=True)
class Palavra:
    texto: str
    x0: float
    y0: float
    x1: float
    y1: float
    base: float
    tam: float
    negrito: bool = False
    italico: bool = False
    sublinhado: bool = False
    colada: bool = False  # segue a palavra anterior sem espaço; só o estilo mudou
    fonte: str = ""

    @property
    def xm(self) -> float:
        return (self.x0 + self.x1) / 2

    @property
    def ym(self) -> float:
        return (self.y0 + self.y1) / 2
