# Estudo para o Exame de Suficiência do CFC

Plataforma de estudo com as provas oficiais do Exame de Suficiência (Bacharel em Ciências Contábeis).
Pronto até aqui: o banco de questões (Fase 0), o site para resolver provas e simulados (Fase 1), a parte de estudo (Fase 2): trilhas com aulas, cartões com repetição espaçada, caderno de erros, edital, plano, biblioteca e desempenho, e o treino prático com os comentários das provas da FGV (Fase 3). O resultado da importação está em [pipeline/relatorio.md](pipeline/relatorio.md) e as escolhas, em [DECISOES.md](DECISOES.md).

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

## Abrir o site

Precisa de Node 24 ou mais novo. Dentro de `web/`:

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # gera web/dist
npm test           # regras de sorteio, nota, tempo, revisão e plano, e leitura das questões e aulas
npm run e2e        # telas no Edge, em 360 px e 1280 px; rode o build antes
```

Para abrir no celular, na mesma rede Wi-Fi: `npm run dev -- --host` e use o endereço de rede que aparecer.

`dev` e `build` montam `web/public/conteudo/` a partir de `dados/`. As imagens de "Ver original" saem de `dados/recortes/`. Ao publicar, informe o endereço delas em `VITE_RECORTES_URL` (veja `web/.env.example`).

## Onde fica cada coisa

| Caminho | Conteúdo |
| --- | --- |
| `dados/questoes/` | uma edição por arquivo, com enunciado, alternativas, gabarito, tema e vigência |
| `dados/fontes.json` | endereço oficial e data de cada prova |
| `dados/arvore.json` | disciplinas e temas do edital 2026.3, com o peso de cada disciplina no simulado |
| `dados/classificacao.json` | tema e dificuldade de cada questão |
| `dados/correcoes.json` | trechos corrigidos à mão, conferidos no PDF original |
| `dados/estatisticas.json` | questões por disciplina e tema, e pesos recalculados |
| `dados/calendario.json` | datas previstas das próximas provas, com a fonte |
| `dados/estudo/` | aulas, cartões, glossário, normas e comentários das questões; o formato está em [LEIAME.md](dados/estudo/LEIAME.md) |
| `web/src/nucleo/` | regras de sorteio, nota, tempo, revisão, domínio e plano, sem depender de tela |
| `web/src/dados/` | o que é lido do banco e o que fica guardado no aparelho |
| `web/src/telas/` | uma tela por arquivo |
| `dados/recortes/` | imagem original de cada questão (fora do Git, recriada por `montar`) |
