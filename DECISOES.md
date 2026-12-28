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
- **O menu tem os cinco itens do design.** Os simulados ficam em Provas e, sem plano para o dia, no Início; "Seus dados", no topo do Início e no rodapé.
- **Número de tabela nunca quebra de linha.** Tabela ou fórmula larga rola dentro do próprio bloco.

## Provas e simulados

- **As regras ficam em `web/src/nucleo/`**, sem depender de tela, rede ou banco. Os testes usam as 1.700 questões reais.
- **Simulado de 50 segue os pesos exatos.** Nos rápidos (5, 10 e 20), a parte inteira do peso é fixa e o resto é sorteado, para nenhuma disciplina ficar sempre de fora.
- **As listas "evitar" e "somente" não ficam salvas na sessão.** Cada uma chegava a 20 mil caracteres e encheria o navegador. As questões sorteadas ficam salvas, e o link compartilhado leva essas questões, não o pedido.
- **A resposta é salva pela letra original**, mesmo com as alternativas embaralhadas. Corrigir não depende da ordem mostrada.
- **Aprovação em simulado de outro tamanho:** metade das questões, arredondada para cima.
- **O cronômetro guarda instantes, não uma contagem.** Recarregar a página ou bloquear o celular não muda o tempo.
- **"Como na prova" não mostra a disciplina**, não pausa e corrige só no fim. Quando o tempo acaba, corrige sozinho. No treino, o fim do tempo só avisa.
- **No treino, o tempo para quando a página fecha** e volta quando ela abre.
- **O progresso fica no `localStorage`**, gravado a cada resposta. Ainda não há login nem cópia na nuvem: limpar os dados do navegador apaga tudo. O IndexedDB fica para quando houver uso offline.
- **As questões são arquivos estáticos**, um por prova. O gabarito vai junto, porque a correção é feita no aparelho.

## Estudo

- **As aulas, os cartões e o glossário foram escritos por IA e ainda não passaram por contador.** O aviso aparece em toda tela que os mostra. Foram conferidos no texto oficial: NBC PG 12, PG 01, PP 01, TP 01, TG 01, 03, 07, 09, 15, 16, 20, 23, 24, 26, 29, 32, 46, 48, 51, 1000, 1001 e 1002, TSP 01, 02, 04, 05, 06, 09, 12, 18, 26, 35, 37 e 38, TA 210 a 330, 402, 450 a 620, 700 e 701 (menos TA 220 e TA 600, que não abriram), TI 01, TAS 5000, TDS 01 e 02, ITG 2002 e 2004, Leis 4.320, 6.404, 8.213 e 11.101, LRF, Código Civil e LC 214, nos pontos citados. As contas dos exemplos são refeitas pelos testes. O resto vem de conhecimento geral.
- **Os 157 temas têm aula.** Se um tema novo entrar sem aula, a tela mostra o texto do edital e as questões, com aviso.
- **Aulas que citam regra de 2027 dizem a data.** São NBC TSP 35, 37 e 38, TG 51, TA 570 (R1), TAS 5000 e o calendário da reforma tributária. A prova cobra a norma vigente na data do edital: rever essas aulas a cada edição.
- **MCASP, escolas do pensamento e ortografia** foram escritos de conhecimento geral: o manual não pôde ser baixado.
- **Cartões com FSRS-6, e não FSRS-7.** O 7, padrão da biblioteca, adiava demais: um "Fácil" voltava em dois meses. O prazo máximo é de 60 dias, para todo cartão voltar antes da prova seguinte.
- **Cartão feito de um erro vence na hora.** Depois da primeira revisão, segue o prazo do FSRS. O caderno de erros tem prazo próprio, de 1, 7 e 21 dias.
- **Caderno: acerto antes da data não conta e erro antes da data recomeça.** Assim não vale a memória do mesmo dia. O caderno é refeito a partir das respostas, sem guardar estado próprio.
- **Em branco e anulada não entram no domínio nem no caderno.** Não dizem o que a pessoa sabe.
- **Domínio usa a última resposta de cada questão; a estimativa de nota usa a primeira.** Refazer a mesma questão inflaria a estimativa. Ela só aparece com 100 questões diferentes, em faixa de cerca de 80%, e nunca como garantia.
- **O plano é refeito todo dia a partir do que falta.** Um dia perdido não acumula atraso. O dia de hoje fica fixo depois de montado. A reta final é definida quando o plano nasce (20% do prazo, de 3 a 21 dias) e alterna simulado e revisão contando a partir da prova.
- **Adaptativo:** peso do tema na prova × o que falta dominar. Tema que cede uma questão perde força, para o simulado não ficar de um assunto só.
- **O link de simulado leva as questões e a semente**, e não os filtros. Assim continua igual quando o banco crescer. Ele não leva nada sobre quem enviou, e o que chega é conferido com o banco.
- **O marca-texto usa a API de destaque do navegador**, sem mexer no texto da questão. Em navegador antigo o botão não aparece.
- **CSV do Anki com frente, verso e baralho.** Lacuna e lançamento viram texto. Cartão feito de questão não sai no arquivo, porque depende de tabelas e figuras.
- **Tudo continua só no aparelho.** A cópia em "Seus dados" leva o histórico para outro aparelho enquanto não há login.

## Treino prático e comentários

- **As contas do treino são feitas em centavos inteiros.** Somar com vírgula flutuante erraria centavos. Na amortização, o cálculo é exato e só o valor mostrado é arredondado.
- **Os exercícios são sorteados por semente**, com valores nossos. Não são questões de prova e não entram no desempenho.
- **No balancete, tocar vale tanto quanto arrastar.** No celular e no teclado, arrastar não é boa opção.
- **Cada questão da FGV foi resolvida por IA sem ver o gabarito, e só depois comparada.** São 393 questões válidas de oito provas: 391 bateram na primeira resolução. As outras duas foram reabertas em 27/12/2026, já com o gabarito à vista: na 2025.1-49 o erro era nosso (o item 33 diz que o assistente técnico "pode" oferecer parecer, e a afirmativa diz "deve"); na 2024.2-38 o comentário explica a conta da banca, com a ressalva sobre o método usual. Hoje as 393 têm comentário. As sete anuladas ficam sem comentário.
- **A comparação é refeita toda vez que o site é preparado.** Se o gabarito definitivo de 2026.3 mudar uma resposta, o comentário dela sai do ar sozinho.
- **Resposta igual ao gabarito não prova que a explicação está certa.** Por isso o selo "gerado por IA, não oficial" fica em todos até uma pessoa revisar. O item da norma só é citado quando havia segurança. Em 27/12/2026, as 269 citações foram conferidas por IA no texto oficial: 1 foi corrigida (2025.2-47) e 1 não tem apoio expresso na norma citada (2025.2-09). O selo continua até uma pessoa revisar.
- **As letras do comentário seguem a ordem da tela**, porque o simulado embaralha as alternativas. O texto nunca cita letra.
- **Sem tutor de IA.** Ele tem custo por uso e depende de aprovação.

## Sem internet, PDF, lembretes, carteirinha e administração

- **O site inteiro fica guardado no aparelho na primeira visita**, cerca de 5 MB sem compressão. O service worker é nosso, com 40 linhas, em vez de mais uma dependência. Numa atualização, só baixa os arquivos que mudaram, e a versão nova entra quando as abas do site são fechadas: uma tela aberta não mistura versões.
- **Continua no `localStorage`, e não no IndexedDB.** Ele já funciona sem internet e grava na hora. A conta, quando usada, sincroniza a partir dele.
- **"Ver original" precisa de internet.** São cerca de 100 MB de imagens.
- **O PDF é feito pela impressão do navegador.** Sai com texto de verdade, fórmulas e tabelas, sem biblioteca. Vai sempre no tema claro.
- **Os lembretes vão para a agenda do aparelho** (arquivo .ics ou Google Agenda), porque avisar com o site fechado exigiria servidor. Abrir um arquivo novo atualiza os mesmos eventos na maioria das agendas. O aviso de inscrição no Início pode ser desligado.
- **O guia da carteirinha usa notícias do CFC e as Resoluções CFC 1.707/2023 e 1.807/2026**, lidas em 26/12/2026. O texto das resoluções foi lido no LegisWeb. Uma fonte secundária citava "taxa de registro"; a resolução só exige anuidade e, se for física, a taxa da carteira. Os sites de 26 dos 27 CRCs responderam a um programa. O do CRC-PE recusou acesso automático, e o endereço vem de documento do próprio conselho.
- **A administração roda só no computador de quem cuida do banco**, porque ele são arquivos no Git. Não precisa de senha nem servidor: recusa outro aparelho da rede e página de outro site, e não entra no site publicado. Editar pela internet exigiria conta de administrador, que não existe.
- **A mudança manual não altera o arquivo da prova.** Fica em `dados/revisoes.json`, do mais antigo ao mais novo, e é aplicada ao preparar o site. Se uma importação mudar o valor de partida, como num gabarito retificado, a decisão perde o efeito e aparece um aviso.
- **"Reportar problema" vai por e-mail no site publicado**, se `VITE_CONTATO_EMAIL` estiver preenchido. O texto do relato fica no Git: não registre dados pessoais.

## Conta, sincronização e publicação

- **Firebase, e não Vercel com Supabase.** As duas vagas gratuitas do Supabase já estavam em uso, o projeto gratuito dele pausa após uma semana com pouco acesso, e o e-mail de login embutido só chega a quem é da equipe, até 2 por hora. O Firebase não pausa, envia os e-mails de senha e cobre site, imagens, login e banco em um serviço. Consulta feita em 26/12/2026.
- **O que se perde com isso:** o tráfego gratuito é de 10 GB por mês, contra 100 GB na Vercel. Se passar, o site sai do ar até o mês seguinte ou até ativar o plano pago. Como o site fica guardado no aparelho, cada pessoa baixa quase tudo uma vez só. O banco não é Postgres: em vez de migrations, há `firestore.rules`.
- **A conta é obrigatória para estudar, desde 27/12/2026, por decisão do dono do projeto.** Ficam livres a primeira questão, o questionário, a privacidade e "Seus dados", para quem quiser baixar ou apagar o que já fez. O aparelho continua sendo a fonte principal, e a nuvem guarda uma cópia de cada dado: quem já entrou estuda sem internet.
- **Segurança, leis consultadas e plano para incidentes ficam em [SEGURANCA.md](SEGURANCA.md).** O aceite dos termos é guardado com versão e data; mudar `VERSAO` em `web/src/dados/estudo.ts` faz o site pedir de novo.
- **O bloqueio é na tela, não no servidor.** As questões são públicas e os arquivos do site também. O que as regras do banco protegem são os dados de cada pessoa. O conteúdo de estudo não vai para o banco.
- **Dois aparelhos se juntam por comparação com o último estado igual** (`nucleo/unir.ts`): vale o que só um lado mudou, inclusive o que apagou. Se os dois mudaram a mesma coisa: contagens somam, no cartão vale a revisão mais recente, a prova encerrada vence a aberta e o plano deste aparelho prevalece. Na primeira vez que o aparelho entra na conta, vale o plano com a prova mais adiante; no empate, o da conta.
- **Só se lê o que mudou desde a última vez**, para caber nas 50 mil leituras e 20 mil gravações gratuitas por dia. O envio espera 30 segundos ou a pessoa sair da página.
- **Sair apaga os dados do aparelho, depois de confirmar o envio.** O navegador pode ser de outra pessoa.
- **A configuração do Firebase não é segredo**, mas fica em `web/.env`. Quem protege os dados são as regras, testadas com outra conta, sem conta e com dado fora do formato.

## Revisão visual

- **O conceito de livro contábil ficou.** A auditoria quase não achou vícios de página gerada; o trabalho foi de organização.
- **Outros aplicativos de prova serviram de comparação**, pelas imagens públicas das lojas: Qconcursos, Gran Questões, TEC Concursos, OAB de Bolso, Simulado OAB, Becker e UWorld. Aproveitamos padrões, sem copiar texto nem visual: resumo por período, progresso visível nas listas, ferramentas em grade e conta no topo.
- **Ficaram de fora:** ranking, ilustração de pessoas e comentários de alunos.
- **Segunda passada, com movimento, a pedido (26/12/2026).** Nos cantos, nas cores de apoio e nas animações, este pedido vale mais que o `prompt-design.md`. Paleta principal, fontes e razonete continuam.
- **Referências:** Duolingo (botão com relevo, meta do dia, caminho de lições), Khan Academy (progresso por tema), Quizlet (cartão que vira) e Brilliant (resposta imediata). Só o padrão de uso foi aproveitado; não há mascote, vidas nem confete.
- **O movimento responde a algo que a pessoa fez** ou mostra para onde ela foi. É todo em CSS, em `web/src/estilos/vida.css`, sem biblioteca nova; só os números que contam usam script (`web/src/componentes/vida.tsx`).
- **Quem pede menos movimento no sistema vê tudo parado**, e a impressão também sai sem animação.

## Experiência de uso

- **Mostrar valor antes de pedir algo.** A ordem é questão real, três perguntas, plano e só então a conta.
- **O questionário é uma tela só, com "Pular".** A data da prova e o tempo por dia montam o plano. O ponto dos estudos decide o que é sugerido primeiro: a aula de hoje ou o nivelamento.
- **O nivelamento tem 10 questões** e entra no histórico como qualquer simulado. O plano de hoje é montado depois dele quando a pessoa começa por ele.
- **Questões parecidas são outras do mesmo tema**, todas de provas reais. Vêm antes as não vistas, depois as de dificuldade mais próxima e as mais novas. Aparecem na questão avulsa, no resultado e no caderno de erros, e não no meio de um simulado. Em tema com uma questão só, o botão não aparece.
- **O desafio é individual e semanal**, de segunda a domingo: uma meta de questões por disciplina. Só a meta é guardada; o andamento sai das respostas. Questão repetida conta uma vez, e o que já foi feito na semana conta. Não há disputa entre pessoas, porque mostraria dados de uma a outra.
- **Quem entra volta para a tela de onde saiu.**
- **O Início tem contagem, meta e uma tarefa.** O histórico foi para Desempenho.
- **O resultado mostra um próximo passo.** Refazer, criar cartões, compartilhar e imprimir ficam em "Mais opções". O nivelamento não diz "aprovado" nem "abaixo do mínimo": é ponto de partida.
- **Simulados abre com o completo e o rápido.** Adaptativo e "Do seu jeito" ficam recolhidos.
- **O plano pede um tempo só para todos os dias.** O ajuste por dia da semana, com folgas, é opcional.
- **O site não sugere instalar** na tela inicial nem no computador, por decisão do dono do projeto.
- **O site não pede permissão de notificação.** Os lembretes vão para a agenda do aparelho.
