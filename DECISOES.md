# Decisões

Escolhas feitas durante a construção, com o motivo. As mais novas ficam no fim de cada seção.

## Projeto

- **Banco de questões em JSON, um arquivo por edição** (`dados/questoes/`), com os nomes de campo do modelo de dados. É a fonte que alimenta o Postgres na Fase 1. Assim a Fase 0 não depende de conta no Supabase, e cada mudança em questão ou gabarito aparece no histórico do Git.
- **PDFs e recortes ficam fora do Git** (`dados/cache/` e `dados/recortes/`). São recriados por comando, e o SHA-256 de cada PDF fica em `dados/manifesto.json`.

## Pipeline

- **`msvc-runtime` no ambiente virtual.** O PyMuPDF usa a `MSVCP140.dll`, que não existe nesta máquina porque o Visual C++ Redistributable não está instalado. O pacote coloca a DLL da Microsoft só dentro do `.venv`, sem alterar o Windows.
- **Só prova e gabarito são baixados.** As páginas oficiais também têm listas de aprovados, isenções e locais de prova com dados pessoais. O script ignora esses arquivos, mesmo quando o nome contém "prova".
- **Uma requisição a cada 2 segundos no total**, e não por site, com lista fechada de endereços permitidos.
- **Quando o arquivo oficial sai do ar, vale a cópia do Internet Archive do mesmo endereço.** Aconteceu com os gabaritos de 2015.1, 2014.2 e 2013.2. A origem fica registrada como `arquivo` no manifesto. Os espelhos de cursinhos continuam como última opção e não foram necessários.
- **Páginas da Consulplan entraram em `fontes.json`** (`pagina_banca`). O CFC só publicou o gabarito preliminar de 2018.1, 2021.2, 2022.1, 2022.2, 2023.1 e 2023.2; o gabarito pós-recurso, que traz as anuladas, está no site da banca.
- **OCR com o Tesseract embutido no PyMuPDF, só como reserva.** Só o arquivo de dados do português é baixado, para `dados/cache/tessdata/`. Não é preciso instalar o programa Tesseract.
- **2014.2 e 2015.1 são lidas por uma tabela de letras, não por OCR.** Os PDFs não trazem texto: na 2014.2 cada trecho é uma imagem, e na 2015.1 as fontes não dizem que letra é cada desenho. O OCR errava números de tabelas. Como cada letra é sempre o mesmo desenho, `dados/glifos/` guarda a tabela "desenho → letra", montada com ajuda do OCR e conferida a olho.
- **Gabarito da 2015.1 trocado pelo pós-recurso.** O link do CFC leva ao preliminar; o definitivo, com as anuladas 29 e 46, está em outro arquivo oficial.
- **A 2013.1 só tem gabarito preliminar publicado**, e a 2026.3 ainda espera o definitivo. A situação de cada gabarito é lida do próprio documento e aparece no relatório.
- **Na 2020.1, a ordem das alternativas é nossa.** A prova foi feita no computador e o PDF oficial não tem letras: traz a correta marcada e quase sempre por último. As letras são sorteadas de forma fixa, sempre iguais para a mesma questão. As questões levam uma marca para a tela avisar o aluno.

## Conteúdo das questões

- **Markdown com poucos recursos.** Tabelas e figuras entram por marcador (`{{tabela:1}}`, `{{figura:1}}`). Fórmulas usam `\( \)`, nunca `$`, que aqui é sempre dinheiro.
- **Texto de apoio separado** (`apoio_md`) quando serve a mais de uma questão. Ele se repete em cada uma, para a questão funcionar sozinha.
- **Leitura errada se corrige em `dados/correcoes.json`**, com o motivo, e nunca no arquivo gerado.
- **Recorte da 2020.1 sem as opções.** O original mostra a resposta certa, então a imagem para no fim do enunciado.
- **2023.1-20 ganhou os dados da questão 19 como texto de apoio.** Ela pede "a resolução da questão anterior" e, sorteada sozinha, não teria solução. Foi a única assim nas 34 provas.

## Classificação

- **Cada questão foi lida e classificada por IA (Claude), sem revisão de contador.** Tema, dificuldade e tema relacionado ficam em `dados/classificacao.json`. Um classificador estatístico, treinado sem ver a prova avaliada, acertou 91% das disciplinas; as discordâncias mais fortes foram revistas.
- **A confiança não é uma medida estatística.** É 0,95 para questão lida e 0,7 quando havia mais de um tema possível. Em prova nova, a sugestão é automática e a confiança é a taxa de acerto medida em casos parecidos.
- **Confiança abaixo de 0,8 vai para a fila de revisão e sai do sorteio, mas a questão continua na prova completa.** O texto e o gabarito estão certos; só o tema é incerto. O `status` `revisar` fica para falha de conteúdo e esconde a questão.
- **O conteúdo decide o tema.** Questão sobre uma NBC TG específica fica no tema dessa norma. Em 2020.1 e 2025.1, que imprimem a disciplina, vale a impressa, com duas exceções em 2020.1 (questões 36 e 40), que não cabem em nenhum tema dela.
- **"Evolução e escolas do pensamento contábil" foi acrescentado à árvore.** Caiu em provas antigas e não está no edital atual, por isso não tem `referencia_edital`.
- **Dois pesos por disciplina.** O inicial é o da especificação. O recalculado usa as 8 provas da FGV e está em `dados/estatisticas.json`. O recalculado é o padrão, por escolha do dono do projeto (`peso_simulado` em `dados/arvore.json`).

## Vigência

- **`revisar` é aviso de regra automática.** Ninguém conferiu ainda se a resposta mudou. `desatualizada` fica para questão sobre norma ou instituto que deixou de existir: Princípios da Resolução CFC 750/1993, NBC T 16.1 a 16.5 e EIRELI.
- **Além do mínimo pedido**, entram em `revisar`: trabalho antes da Lei 13.467/2017, perícia antes do CPC de 2015, relatório do auditor antes de 2017, Simples antes de 2018, regulamento dos conselhos antes de 2021 e questões baseadas na NBC TG 26.
- **Setor público: vale a 11ª edição do MCASP.** É a citada no edital 2026.3. A 12ª foi publicada em 15/12/2026, a menos de 90 dias da prova de 14/03/2027, e o edital 2026.3 só cobra norma vigente até 90 dias antes. Conferir quando sair o edital 2027.1.
- **Tributos sobre consumo:** a marca vale quando o tributo é o assunto ou entra na conta (compras, vendas, estoques, preço). Em balanços e DVA, onde é só mais uma linha, não.
- **Não confirmado, por isso sem regra:** efeito da NBC TG 51 na classificação de juros e dividendos na DFC.
- **Fontes:** [NBC TG 51](https://www.legisweb.com.br/legislacao/?id=488310), [revogação da Resolução 750/1993](https://cfc.org.br/noticias/revogacao-da-resolucao-no-7501993-contexto-e-consideracoes/), [NBC PG 01](https://cfc.org.br/noticias/codigo-de-etica-profissional-do-contador-e-atualizado-saiba-o-que-mudou/), [Estrutura Conceitual](https://netcpa.com.br/noticias/contabilidade-cfc-da-nova-redacao-a-nbc-tg-estrutura-conceitual-e-altera-diversas-normas/3766), [12ª edição do MCASP](https://www.gov.br/fazenda/pt-br/assuntos/noticias/2026/dezembro/tesouro-nacional-publica-a-12a-edicao-do-manual-de-contabilidade-aplicada-ao-setor-publico), [fim da EIRELI](https://www.gov.br/mdic/pt-br/assuntos/drei/legislacao/arquivos/oficios-circulares-drei/2021/orientacoes-sobre-a-realizacao-de-arquivamentos-diante-da-revogacao-tacita-da-empresa-individual-de-responsabilidade-limitada-constante-do-inciso-vi-do-art-44-e-do-art-980-a-e-paragrafos-do-codigo-civil.pdf). As datas da NBC TG 47, 48 e 06 vêm da especificação. As da Lei 13.467, do CPC, da LC 155 e do relatório do auditor são de conhecimento geral e não foram conferidas em fonte nesta etapa.

## Design

- **Três cores além da paleta.** `linha` (divisão entre blocos), `contorno` (borda de controle, com pelo menos 3:1 de contraste) e `sobre-carbono` (texto do botão principal).
- **Fontes hospedadas no próprio site**, sem chamar o Google Fonts. Archivo e Public Sans têm algarismos tabulares (conferido no arquivo) e licença livre.
- **Tabela em 13 px e de borda a borda no celular.** Assim cinco colunas com centavos cabem em 360 px. Se passar disso, a tabela rola de lado.
- **No modo treino, o botão da direita é "Conferir"** e vira "Próxima" depois da correção.
- **A prévia (`web/design/`) é HTML simples**, sem dependências. Fica como referência do visual aprovado.
- **Tokens e as três telas-chave aprovados em 25/12/2026.** As demais telas saíram da prévia.
- **O projeto continua no OneDrive**, por decisão de 25/12/2026, com as dependências do site instaladas em `web/`.
- **O menu só mostra o que existe:** Início, Provas e Simulados. Estudar, Cartões e Desempenho entram na Fase 2.
- **Número de tabela nunca quebra de linha.** Tabela ou fórmula larga rola dentro do próprio bloco.

## Provas e simulados

- **As regras ficam em `web/src/nucleo/`**, sem depender de tela, rede ou banco. Os testes usam as 1.700 questões reais.
- **Simulado de 50 segue os pesos exatos.** Nos rápidos (5, 10 e 20), a parte inteira do peso é fixa e o resto é sorteado, para nenhuma disciplina ficar sempre de fora.
- **As questões a evitar fazem parte do pedido salvo.** Sem isso, a mesma semente daria provas diferentes para pessoas com históricos diferentes, e o link compartilhado não funcionaria.
- **A resposta é salva pela letra original**, mesmo com as alternativas embaralhadas. Corrigir não depende da ordem mostrada.
- **Aprovação em simulado de outro tamanho:** metade das questões, arredondada para cima.
- **O cronômetro guarda instantes, não uma contagem.** Recarregar a página ou bloquear o celular não muda o tempo.
- **"Como na prova" não mostra a disciplina**, não pausa e corrige só no fim. Quando o tempo acaba, corrige sozinho. No treino, o fim do tempo só avisa.
- **No treino, o tempo para quando a página fecha** e volta quando ela abre.
- **O progresso fica no `localStorage`**, gravado a cada resposta. Ainda não há login nem cópia na nuvem: limpar os dados do navegador apaga tudo. O IndexedDB fica para quando houver uso offline.
- **As questões são arquivos estáticos**, um por prova. O gabarito vai junto, porque a correção é feita no aparelho.
