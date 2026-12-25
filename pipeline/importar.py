"""Linha de comando do pipeline. Use: python pipeline/importar.py --help"""

from __future__ import annotations

import argparse
import sys

from provas import baixar, banco, fontes, relatorio


def main() -> int:
    sys.stdout.reconfigure(encoding="utf-8")
    cli = argparse.ArgumentParser(description="Importa as provas do Exame de Suficiência do CFC.")
    sub = cli.add_subparsers(dest="comando", required=True)
    b = sub.add_parser("baixar", help="descobre e baixa provas, gabaritos e o edital")
    b.add_argument("--edicao", action="append", help="só esta edição (pode repetir)")
    b.add_argument("--atualizar", action="store_true", help="relê as páginas oficiais em busca de gabarito mais novo")
    i = sub.add_parser("montar", help="lê as provas baixadas e grava o banco de questões, os recortes e o relatório")
    i.add_argument("--edicao", action="append", help="só esta edição (pode repetir)")
    i.add_argument("--sem-recortes", action="store_true", help="não refaz as imagens do botão Ver original")
    g = sub.add_parser("gabarito", help="busca gabarito novo no site oficial, corrige as respostas e refaz as estatísticas")
    g.add_argument("--edicao", action="append", required=True, help="edição a atualizar (pode repetir)")
    args = cli.parse_args()

    todas = fontes.carregar()
    if desconhecidas := set(args.edicao or []) - {e.id for e in todas}:
        cli.error(f"edição desconhecida: {', '.join(sorted(desconhecidas))}")
    escolhidas = [e for e in todas if not args.edicao or e.id in args.edicao]
    if args.comando == "baixar":
        baixar.baixar(escolhidas, todas, args.atualizar, avisar=lambda t: print(t, flush=True))
        if not args.edicao:
            baixar.baixar_edital()
        return 0
    if args.comando == "gabarito":
        baixar.baixar(escolhidas, todas, atualizar=True, avisar=lambda t: print(t, flush=True))
    com_recortes = args.comando == "montar" and not args.sem_recortes
    mudancas = banco.importar([e.id for e in escolhidas], com_recortes, avisar=lambda t: print(t, flush=True))
    for edicao, numero, antes, depois in mudancas:
        print(f"gabarito mudou: {edicao} questão {numero}, de {antes} para {depois}")
    print(relatorio.gravar())
    return 0


if __name__ == "__main__":
    sys.exit(main())
