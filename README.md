# Estudo para o Exame de Suficiência do CFC

Plataforma de estudo com as provas oficiais do Exame de Suficiência (Bacharel em Ciências Contábeis).
Pronto até aqui: o banco de questões (Fase 0), o site para resolver provas e simulados (Fase 1), a parte de estudo (Fase 2): trilhas com aulas, cartões com repetição espaçada, caderno de erros, edital, plano, biblioteca e desempenho, o treino prático com os comentários das provas da FGV (Fase 3) e o uso sem internet, impressão em PDF, lembretes, administração e guia da carteirinha (Fase 4). Depois delas veio o Meu Caderno. O resultado da importação está em [pipeline/relatorio.md](pipeline/relatorio.md) e as escolhas, em [DECISOES.md](DECISOES.md), e a parte de segurança e LGPD, em [SEGURANCA.md](SEGURANCA.md), com a revisão item a item em [AUDITORIA-SEGURANCA.md](AUDITORIA-SEGURANCA.md).

## Meu Caderno

Em `/caderno` ficam as anotações e os grifos de questões e aulas, com fórmulas, anexos, etiquetas, busca e filtros. Uma nota pode virar cartão, ser marcada para revisão, sair em PDF ou ir para a lixeira, de onde pode ser restaurada. É diferente do caderno de erros, em `/erros`, que se monta sozinho com o que foi respondido errado.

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
npm run e2e        # telas no Edge, em 360 px e 1280 px; monta uma cópia sem contas
```

Para abrir no celular, na mesma rede Wi-Fi: `npm run dev -- --host` e use o endereço de rede que aparecer.

`dev` e `build` montam `web/public/conteudo/` a partir de `dados/`. As imagens de "Ver original" saem de `dados/recortes/`. Ao publicar, informe o endereço delas em `VITE_RECORTES_URL` (veja `web/.env.example`).

## Administrar

Para administrar, defina `ADMIN_SENHA` em `web/.env.local` com uma senha aleatória exclusiva de pelo menos 20 caracteres. Reinicie o Vite e use o usuário `admin` e essa senha no navegador. A mesma credencial protege os relatos locais. Use apenas no computador do operador, sem proxy ou túnel. Com `npm run dev` aberto, entre em <http://localhost:5173/admin>. Ali dá para revisar questões ao lado do original, trocar tema, vigência e gabarito com histórico, editar comentários, responder a relatos, mudar pesos e datas e importar provas. A área só atende este computador e não vai para o site publicado. Depois de mudar algo, use "Atualizar o site", confira e faça o commit de `dados/`.

## Publicar

O site está em <https://exame-suficiencia-estudo.web.app>, no plano gratuito do Firebase. Para publicar de novo, com o login do Firebase feito neste computador:

```
npx firebase-tools@16 deploy
```

Ele monta o site, junta as imagens de `dados/recortes/` e envia tudo, inclusive as regras do banco. Os testes de conta usam um simulador local e precisam de Java: `npm run e2e:nuvem`, em `web/`.

As formas de entrar (e-mail e Google) ficam no console do Firebase, em Authentication, e não neste repositório, porque a configuração do Google exige um e-mail de suporte.

### Em outra hospedagem

O site é estático: publique a pasta `web/dist` em qualquer hospedagem gratuita com HTTPS. O uso sem internet e a instalação dependem do HTTPS.

1. Copie `web/.env.example` para `web/.env` e preencha.
2. Junte `dados/recortes/` ao site com `node scripts/publicar.mjs` depois do passo 3, ou suba (cerca de 100 MB) para um endereço público e informe em `VITE_RECORTES_URL`. Sem isso, só o botão "Ver original" deixa de funcionar.
3. Rode `npm run build`.
4. Configure a hospedagem para devolver `index.html` nos endereços que não existem, e para não guardar `sw.js` em cache.

## Onde fica cada coisa

| Caminho | Conteúdo |
| --- | --- |
| `dados/questoes/` | uma edição por arquivo, com enunciado, alternativas, gabarito, tema e vigência |
| `dados/fontes.json` | endereço oficial e data de cada prova |
| `dados/arvore.json` | disciplinas e temas do edital 2026.3, com o peso de cada disciplina no simulado |
| `dados/classificacao.json` | tema e dificuldade de cada questão |
| `dados/correcoes.json` | trechos corrigidos à mão, conferidos no PDF original |
| `dados/estatisticas.json` | questões por disciplina e tema, e pesos recalculados |
| `dados/revisoes.json` | mudanças feitas na administração, com valor anterior, motivo e data |
| `dados/relatos.json` | problemas reportados e o que foi feito |
| `dados/calendario.json` | datas previstas das próximas provas, com a fonte |
| `dados/estudo/` | aulas, cartões, glossário, normas e comentários das questões e guia da carteirinha; o formato está em [LEIAME.md](dados/estudo/LEIAME.md) |
| `web/src/nucleo/` | regras de sorteio, nota, tempo, revisão, domínio e plano, sem depender de tela |
| `web/src/dados/` | o que é lido do banco e o que fica guardado no aparelho |
| `web/src/componentes/` | partes de tela reaproveitadas, como alternativas e o editor do caderno |
| `web/src/telas/` | uma tela por arquivo |
| `dados/recortes/` | imagem original de cada questão (fora do Git, recriada por `montar`) |
