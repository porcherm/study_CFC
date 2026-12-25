"""Linha de comando do pipeline. Use: python pipeline/importar.py --help"""

from __future__ import annotations

import argparse
import sys

from provas import baixar, fontes


def main() -> int:
    sys.stdout.reconfigure(encoding="utf-8")
    cli = argparse.ArgumentParser(description="Importa as provas do Exame de Suficiência do CFC.")
    sub = cli.add_subparsers(dest="comando", required=True)
    b = sub.add_parser("baixar", help="descobre e baixa provas, gabaritos e o edital")
    b.add_argument("--edicao", action="append", help="só esta edição (pode repetir)")
    b.add_argument("--atualizar", action="store_true", help="relê as páginas oficiais em busca de gabarito mais novo")
    args = cli.parse_args()

    todas = fontes.carregar()
    escolhidas = [e for e in todas if not args.edicao or e.id in args.edicao]
    if args.comando == "baixar":
        baixar.baixar(escolhidas, todas, args.atualizar, avisar=lambda t: print(t, flush=True))
        if not args.edicao:
            baixar.baixar_edital()
    return 0


if __name__ == "__main__":
    sys.exit(main())
