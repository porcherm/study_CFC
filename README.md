# Estudo para o Exame de Suficiência do CFC

Plataforma de estudo com as provas oficiais do Exame de Suficiência (Bacharel em Ciências Contábeis).
Pronto até aqui: o banco de questões (Fase 0). O resultado da importação está em [pipeline/relatorio.md](pipeline/relatorio.md) e as escolhas, em [DECISOES.md](DECISOES.md).

## Preparar

Precisa de Python 3.12. No Git Bash, na raiz do projeto:

```bash
python -m venv .venv
.venv/Scripts/python.exe -m pip install -r pipeline/requirements.txt
```

## Importar as provas

```bash
.venv/Scripts/python.exe pipeline/importar.py baixar                     # provas, gabaritos e edital
.venv/Scripts/python.exe pipeline/importar.py montar                     # banco, recortes e relatório (cerca de 4 min)
.venv/Scripts/python.exe pipeline/importar.py montar --edicao 2026.3 --sem-recortes
.venv/Scripts/python.exe pipeline/importar.py gabarito --edicao 2026.3   # quando sair o gabarito definitivo
```

O último comando busca o gabarito novo no site oficial, mostra as respostas que mudaram e refaz as estatísticas.

## Testar

```bash
PYTHONUTF8=1 .venv/Scripts/python.exe -m pytest -n 4 pipeline/tests
```

O `PYTHONUTF8=1` é necessário quando a pasta do projeto tem acento no caminho. Os testes que releem as provas só rodam depois de `baixar`.

As regras de sorteio, nota e tempo ficam em `web/src/nucleo/` e rodam com o Node, sem instalar nada:

```bash
node --test "web/src/nucleo/*.test.ts"
```

## Onde fica cada coisa

| Caminho | Conteúdo |
| --- | --- |
| `dados/questoes/` | uma edição por arquivo, com enunciado, alternativas, gabarito, tema e vigência |
| `dados/fontes.json` | endereço oficial e data de cada prova |
| `dados/arvore.json` | disciplinas e temas do edital 2026.3, com o peso de cada disciplina no simulado |
| `dados/classificacao.json` | tema e dificuldade de cada questão |
| `dados/correcoes.json` | trechos corrigidos à mão, conferidos no PDF original |
| `dados/estatisticas.json` | questões por disciplina e tema, e pesos recalculados |
| `dados/recortes/` | imagem original de cada questão (fora do Git, recriada por `montar`) |
