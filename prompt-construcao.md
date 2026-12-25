# Prompt de construção: plataforma de estudos para o Exame de Suficiência do CFC

Você é responsável por construir, de ponta a ponta, uma plataforma web de estudos para o **Exame de Suficiência do CFC**, a prova exigida para obter o registro profissional de contador no CRC (a "carteirinha"). A plataforma reúne todas as provas anteriores, gera simulados aleatórios no formato real e ensina o conteúdo com aulas, flashcards, revisão espaçada e treino prático.

Não confunda com o EQT (Exame de Qualificação Técnica), que é para auditores e peritos já registrados. O EQT está fora do escopo.

Se eu enviar junto um arquivo ou prompt de design, ele manda no visual. Este documento manda em dados, regras e funcionalidades.

---

## 1. Como trabalhar

1. Comece com um plano curto (máximo de 15 linhas) e só pergunte o que realmente impedir o início. Para o resto, escolha o padrão mais simples e registre em `DECISOES.md`.
2. Trabalhe pelas fases da seção 13. Ao fim de cada uma: rode os testes, mostre o que funciona, liste o que falta e pare para eu validar.
3. **Nunca invente questões, gabaritos, links, normas ou números.** Se um arquivo não baixar ou não puder ser lido, registre a falha e siga. Não preencha com conteúdo fictício.
4. Diga sempre a quantidade real importada (por exemplo, "23 de 34 provas, 1.142 questões válidas"). Não diga "todas as provas" se faltar alguma.
5. Interface, conteúdo e mensagens em português do Brasil. Código e nomes de tabelas também podem ser em português, desde que consistentes.

---

## 2. Fatos do exame (base: Edital nº 03/2026)

| Item | Regra |
|---|---|
| Organização | CFC; banca FGV desde 2024 |
| Formato | 50 questões objetivas, alternativas A a D, 1 ponto cada |
| Aprovação | 25 pontos (50%) |
| Horário | 10h às 14h (4 horas), saída só após 90 minutos |
| Questão anulada | O ponto vai para todos os examinandos; o total continua 50 |
| Quem pode fazer | Bacharéis em Ciências Contábeis e estudantes a partir do 5º semestre |
| Calculadora | Permitida se não armazenar texto; o edital recomenda modelos como HP 12C e Casio fx-82MS |
| Questões por disciplina | **O edital não fixa.** Só lista as 13 disciplinas |

**Calendário previsto para 2027:** 14/03, 4/07 e 3/10. As inscrições da 1ª edição estão previstas de 26/01 a 25/02. Tudo depende dos editais, ainda não publicados. Guarde datas e regras em tabela editável (`edicoes_exame`), nunca fixas no código, e mostre "previsto" até o edital sair.

**Fontes oficiais**
- Portal da FGV: https://conhecimento.fgv.br/exames/cfc-exame-de-suficiencia
- Edital 03/2026: https://conhecimento.fgv.br/sites/default/files/concursos/cfc-edital-2026.3-05.10.2026.pdf
- Acervo do CFC: https://cfc.org.br/exame-de-suficiencia-anteriores/
- Calendário 2027: https://cfc.org.br/noticias/exame-de-suficiencia-tera-tres-edicoes-em-2027/

---

## 3. Acervo de provas e gabaritos

São 33 edições regulares de 2011 a 2026, mais a reaplicação de 2024.1 no Rio Grande do Sul: **34 provas de bacharel, cerca de 1.700 questões**. Ignore as provas de Técnico em Contabilidade das edições antigas.

Salve o bloco abaixo como `dados/fontes.json`.

- `pagina`: página oficial da edição, de onde o script extrai os PDFs.
- `prova` e `gabarito`: links diretos.
- `espelho_*`: cópia em site de terceiros. Use só se a fonte oficial falhar e confira o conteúdo, porque o rótulo pode estar trocado.

```json
{
  "base_fgv": "https://conhecimento.fgv.br/sites/default/files/concursos/",
  "base_cfc": "https://cfc.org.br/exame-de-suficiencia-anteriores/",
  "base_telos": "https://www.telosacademy.com.br/_files/ugd/aa9620_",
  "base_borges": "https://3bd943408e.cbaul-cdnwnd.com/77491dc14426e991437e830965090c90/",
  "edicoes": [
    {"id": "2026.3", "banca": "FGV", "pagina": "https://conhecimento.fgv.br/exames/cfc/2026.3", "prova": "{base_fgv}contador-cns001-tipo-1_0.pdf", "gabarito": "{base_fgv}cfc-20263-gabaritos-para-publicacao.pdf", "gabarito_status": "preliminar"},
    {"id": "2026.2", "banca": "FGV", "pagina": "https://conhecimento.fgv.br/exames/cfc/2026.2", "prova": "{base_fgv}contador-cns001-tipo-1.pdf", "gabarito": "{base_fgv}conselho-federal-de-contabilidade-cfc-exame-de-suficiencia-022026.pdf", "gabarito_status": "definitivo"},
    {"id": "2026.1", "banca": "FGV", "pagina": "https://conhecimento.fgv.br/exames/cfc/2026.1", "prova": "{base_fgv}cfc20261t1.pdf", "gabarito": "{base_fgv}gabarito-definitivo_1.pdf", "gabarito_status": "definitivo"},
    {"id": "2025.2", "banca": "FGV", "pagina": "https://conhecimento.fgv.br/exames/cfc/2025.2", "prova": "{base_fgv}cfc20252t01.pdf", "gabarito": "{base_fgv}gabarito-definitivo-cfc-2025.2.pdf", "gabarito_status": "definitivo"},
    {"id": "2025.1", "banca": "FGV", "pagina": "https://conhecimento.fgv.br/exames/cfc/2025.1", "prova": "{base_fgv}cfc20251t01.pdf", "gabarito": "{base_fgv}gabaritodefinitivocfc2025_1_v2_0.pdf", "gabarito_status": "definitivo"},
    {"id": "2024.2", "banca": "FGV", "pagina": "https://conhecimento.fgv.br/exames/cfc/2024.2", "prova": "{base_fgv}cfc20242t01_0.pdf", "gabarito": "{base_fgv}cfc-2024_02-exame-de-suficiencia-gabarito-definitivo.pdf", "gabarito_status": "definitivo"},
    {"id": "2024.1", "banca": "FGV", "pagina": "https://conhecimento.fgv.br/concursos/cfc", "prova": "{base_fgv}contadorcns001-tipo-1.pdf", "gabarito": "{base_fgv}cfc-gabarito-definitivo.pdf", "gabarito_status": "definitivo"},
    {"id": "2024.1-RS", "banca": "FGV", "pagina": "https://conhecimento.fgv.br/concursos/cfc", "prova": "{base_fgv}contadorcns001-tipo-1_0.pdf", "gabarito": "{base_fgv}cfc-2401-rs-gabarito-definitivo.pdf", "gabarito_status": "definitivo"},
    {"id": "2023.2", "banca": "Consulplan", "pagina": "{base_cfc}2o-exame-de-suficiencia-de-2023/", "pagina_banca": "https://consulplan.net/concurso/index/1757", "prova": "https://cfc.org.br/wp-content/uploads/2023/11/EXAME-DE-SUFICIENCIA-TIPO-01-BRANCA.pdf", "gabarito": "https://cfc.org.br/wp-content/uploads/2023/11/GABARITO-PRELIMINAR-CFC-EXAME-DE-SUFICIENCIA-2.2023.pdf", "gabarito_status": "preliminar", "espelho_prova": "{base_telos}f7528451ca474aac9ef13190620cd86e.pdf", "espelho_gabarito": "{base_telos}872ba96a87cc4dffb7c4eb37bd5a6d59.pdf"},
    {"id": "2023.1", "banca": "Consulplan", "pagina": "{base_cfc}1o-exame-de-suficiencia-de-2023/", "espelho_prova": "{base_telos}a6be075900834af99b70c150514cd511.pdf", "espelho_gabarito": "{base_telos}fa2b12f6a1da4722a4fcd486ce0dc5ca.pdf"},
    {"id": "2022.2", "pagina": "{base_cfc}2o-exame-de-suficiencia-de-2022/", "espelho_prova": "{base_telos}de09463da900440989c6dcee362d2430.pdf", "espelho_gabarito": "{base_telos}eba6a1c4a12144d48e5a5f3a1b6e4ac7.pdf"},
    {"id": "2022.1", "pagina": "{base_cfc}1o-exame-de-suficiencia-de-2022/", "espelho_prova": "{base_telos}d1a5782b01aa4ec68a77184904e2f7de.pdf", "espelho_gabarito": "{base_telos}54d05520ff214adbada8fdfb571d4f32.pdf"},
    {"id": "2021.2", "pagina": "{base_cfc}2o-exame-de-suficiencia-de-2021/", "espelho_prova": "{base_telos}80054786df9345b48a507c4f9f58dd35.pdf", "espelho_gabarito": "{base_telos}1054125584c84f758a6c37cb01be548d.pdf"},
    {"id": "2021.1", "pagina": "{base_cfc}1o-exame-de-suficiencia-de-2021/", "espelho_prova": "{base_telos}257d90b817ba4c1193a4cbcc3051ff34.pdf", "espelho_gabarito": "{base_telos}2f61cfdea43f4cb384eb16567b5b364b.pdf"},
    {"id": "2020.2", "pagina": "{base_cfc}2o-exame-de-suficiencia-de-2020/", "espelho_prova": "{base_telos}d5be976177ea43609d1f5a19246e537d.pdf", "espelho_gabarito": "{base_telos}4453b23ecfd64fcfad710f485be6235c.pdf"},
    {"id": "2020.1", "pagina": "{base_cfc}1o-exame-de-suficiencia-de-2020/", "espelho_prova": "{base_telos}c0ccf713828e4f65ab83d4751895e0b1.pdf", "obs": "o espelho não tem gabarito separado; usar a página oficial"},
    {"id": "2019.2", "pagina": "{base_cfc}2o-exame-de-suficiencia-de-2019/", "espelho_prova": "{base_telos}8557a7767914445d871e765a6816fec6.pdf", "espelho_gabarito": "{base_telos}714ebdd3004c499db14123d2e2777d9a.pdf"},
    {"id": "2019.1", "pagina": "{base_cfc}1o-exame-de-suficiencia-de-2019/", "espelho_prova": "{base_telos}1807cea12b2a449cbbe6c1cb4c7b59b9.pdf", "espelho_gabarito": "{base_telos}f2b1b475f3fd4ecea0b9bbc7a59b3370.pdf"},
    {"id": "2018.2", "pagina": "{base_cfc}2o-exame-de-suficiencia-de-2018/", "espelho_prova": "{base_telos}bb7c3701dc1044f38b3ae2b1315e5d61.pdf", "espelho_gabarito": "{base_telos}859c39f6e94e49aebef896d6ced08b86.pdf"},
    {"id": "2018.1", "pagina": "{base_cfc}1o-exame-de-suficiencia-de-2018/", "espelho_prova": "{base_telos}8fee7d0d6b0740c88c07fff004daea61.pdf", "espelho_gabarito": "{base_telos}1a201195337547c0997f2cac906e8a2d.pdf"},
    {"id": "2017.2", "pagina": "{base_cfc}2o-exame-de-suficiencia-de-2017/"},
    {"id": "2017.1", "pagina": "{base_cfc}1o-exame-de-suficiencia-de-2017/"},
    {"id": "2016.2", "pagina": "{base_cfc}2o-exame-de-suficiencia-de-2016/"},
    {"id": "2016.1", "banca": "FBC", "pagina": "{base_cfc}1o-exame-de-suficiencia-de-2016/", "prova": "https://cfc.org.br/wp-content/uploads/2025/03/2016_1_bac_prova.pdf", "gabarito": "https://cfc.org.br/wp-content/uploads/2016/05/Gabaritos_ExSuf_1_2016_BACHAREL_RETIFICADO.pdf", "gabarito_status": "definitivo"},
    {"id": "2015.2", "pagina": "{base_cfc}2o-exame-de-suficiencia-de-2015/"},
    {"id": "2015.1", "pagina": "{base_cfc}1o-exame-de-suficiencia-de-2015/"},
    {"id": "2014.2", "pagina": "{base_cfc}2o-exame-de-suficiencia-de-2014/"},
    {"id": "2014.1", "pagina": "{base_cfc}1o-exame-de-suficiencia-de-2014/"},
    {"id": "2013.2", "pagina": "{base_cfc}2o-exame-de-suficiencia-de-2013/"},
    {"id": "2013.1", "pagina": "{base_cfc}1o-exame-de-suficiencia-de-2013/"},
    {"id": "2012.2", "pagina": null, "espelho_prova": "{base_borges}200000565-e9af9ebfd7/2%C2%BA%20Exame%20CFC_2012_Prova%20Bacharel.pdf", "espelho_gabarito": "{base_borges}200000567-8bd7a8cd15/Gabaritos_definitivos_2%C2%BA%20Exame%20CFC_2012.pdf", "obs": "não aparece no menu do CFC"},
    {"id": "2012.1", "pagina": "{base_cfc}1o-exame-de-suficiencia-de-2012/"},
    {"id": "2011.2", "pagina": "{base_cfc}2o-exame-de-suficiencia-de-2011/", "espelho_prova": "{base_borges}200000568-137ce14758/2%C2%BA%20Exame%20CFC_2011_Prova%20Bacharel.pdf", "espelho_gabarito": "{base_borges}200000570-cc8d1cd872/Gabaritos_definitivos_2%C2%BA%20Exame%20CFC_2011.pdf"},
    {"id": "2011.1", "pagina": "{base_cfc}1o-exame-de-suficiencia-de-2011/", "prova": "https://cfc.org.br/wp-content/uploads/2016/02/BACHAREL_I_2011.pdf", "gabarito": "https://cfc.org.br/wp-content/uploads/2016/02/Gab_Suf_1_2011_ANULACOES.pdf", "gabarito_status": "definitivo"}
  ]
}
```

Quando `banca` ou `gabarito_status` faltar, leia do próprio PDF. O gabarito definitivo de 2026.3 deve sair até 27/01/2027: deixe um comando para atualizar e reprocessar as estatísticas.

---

## 4. Pipeline de importação (Python, em `/pipeline`)

1. **Descobrir:** visitar cada `pagina`, extrair os PDFs e identificar prova de bacharel e gabarito mais recente (definitivo ou retificado vence preliminar).
2. **Baixar:** com cache local, hash SHA-256, uma requisição a cada 2 segundos e checagem de que o arquivo é mesmo um PDF. Se a rede do seu ambiente bloquear esses sites, entregue o script pronto para eu rodar na minha máquina.
3. **Extrair:** PyMuPDF, respeitando colunas. Se a página for imagem, OCR com Tesseract em português.
4. **Separar questões.** Nas provas da FGV:
   - o número da questão fica isolado no início da linha, de 1 a 50;
   - as alternativas começam com `(A)` a `(D)` e podem ter várias linhas;
   - o cabeçalho repetido em cada página ("CONSELHO FEDERAL DE CONTABILIDADE… PÁGINA N") precisa sair antes, pois cai no meio de questões;
   - `( )`, `(V)`, `(F)` e itens I, II, III fazem parte do enunciado, não são alternativas;
   - não há título de disciplina: a classificação vem depois.
   Consulplan e FBC têm outro layout, então faça um parser por banca.
5. **Guardar um recorte:** além do texto, salve uma imagem do trecho original de cada questão. Balancetes e tabelas quebram na extração, e o recorte garante a leitura fiel (botão "Ver original").
6. **Reconstruir tabelas** em estrutura própria (linhas e colunas), não como texto com pontinhos.
7. **Cruzar com o gabarito do mesmo tipo de caderno.** Use só o Tipo 1. Os tipos 2 a 4 são as mesmas questões embaralhadas; não importe em duplicidade.
8. **Classificar** em disciplina, tema, dificuldade estimada e normas citadas, com nota de confiança. Abaixo de 0,8, vai para revisão.
9. **Validar:** 50 questões por prova, 4 alternativas cada, gabarito A a D ou anulada, sem enunciado vazio ou duplicado. O que falhar fica com status `revisar` e **não aparece** para o estudante.
10. **Relatório** em `pipeline/relatorio.md`: por edição, o que entrou, o que falhou e por quê.

**Teste obrigatório do parser:** a prova 2026.3 Tipo 1 precisa resultar exatamente neste gabarito preliminar (questões 1 a 50):

```
CABBDDCABA CCAABBADDA DADABAACAC DDDACAAACA CDDCCCCADB
```

### Questões que envelheceram

Provas antigas cobram normas que mudaram. Cada questão tem `vigencia`: `vigente`, `desatualizada` ou `revisar`, com o motivo. Marque como `revisar`, no mínimo:

- receita e instrumentos financeiros anteriores a 2018 (NBC TG 47 e 48);
- arrendamentos anteriores a 2019 (NBC TG 06 R3);
- ética anterior à NBC PG 01;
- estrutura conceitual anterior à versão atual;
- apresentação da DRE, por causa da NBC TG 51, aplicável a partir de 2027;
- tributos sobre consumo, por causa da reforma (LC 214/2025);
- setor público com edição antiga do MCASP.

Simulados aleatórios usam só questões vigentes por padrão. A prova antiga completa continua disponível, com aviso nas questões afetadas.

---

## 5. Conteúdo programático (13 disciplinas)

Extraia o Anexo II do edital completo para montar a árvore disciplina → tema → subtema. Resumo:

| Disciplina | Principais temas |
|---|---|
| Contabilidade Geral | Patrimônio, escrituração, plano de contas, mensuração, estoques, imobilizado, intangível, investimentos, provisões, BP, DRE, DRA, DMPL, DFC, DVA, notas, consolidação, NBC TG, Lei 6.404/76 |
| Contabilidade de Custos | Classificação de gastos, absorção, variável, ABC, RKW, acumulação, custo-padrão |
| Setor Público | NBC TSP, MCASP 11ª ed., PCASP, procedimentos orçamentários e patrimoniais, demonstrações, Lei 4.320/64, LC 101/2000 |
| Contabilidade Gerencial | Margem de contribuição, ponto de equilíbrio, preço, comprar ou fabricar, variações, índices, ciclos, capital de giro |
| Controladoria | Compliance, planejamento, orçamento, avaliação de desempenho, sistemas de informação |
| Direito e Legislação | Constitucional, administrativo, civil, trabalho, previdência, empresarial, tributário (CTN, LC 123/06, LC 214) |
| Matemática Financeira e Estatística | Juros, descontos, séries, Price, SAC, SACRE, VPL, TIR, payback, estatística, probabilidade, testes, regressão |
| Teoria da Contabilidade | Estrutura conceitual, reconhecimento, mensuração, capital |
| Legislação e Ética | NBC PG 01, 12, 100, 200, 300, NBC PA 400, Decreto-Lei 9.295/46, regulamento dos conselhos |
| Princípios e NBC | Estrutura das normas, normas do CFC, sustentabilidade (NBC TDS 01 e 02) |
| Auditoria | NBC TA, riscos, planejamento, evidência, opinião e modificações, auditoria interna (NBC TI 01), NBC TAS 5000 |
| Perícia | NBC PP 01, NBC TP 01, perito judicial, laudo, apuração de haveres (ITP 01), tipos de perícia |
| Língua Portuguesa | Interpretação, gramática, ortografia |

### O que mais caiu

Questões por prova, segundo a classificação do Caderno CFC (site independente):

| Disciplina | 25.1 | 25.2 | 26.1 | 26.2 | 26.3 | Média | Peso inicial |
|---|---|---|---|---|---|---|---|
| Contabilidade Geral | 17 | 21 | 21 | 13 | 19 | 18,2 | 18 |
| Custos | 4 | 5 | 7 | 3 | 4 | 4,6 | 5 |
| Teoria | 4 | 5 | 4 | 3 | 2 | 3,6 | 4 |
| Princípios e NBC | 4 | 2 | 0 | 7 | 4 | 3,4 | 4 |
| Setor Público | 3 | 3 | 3 | 4 | 3 | 3,2 | 3 |
| Direito | 3 | 3 | 3 | 3 | 3 | 3,0 | 3 |
| Legislação e Ética | 2 | 1 | 2 | 3 | 4 | 2,4 | 2 |
| Auditoria | 2 | 2 | 2 | 3 | 2 | 2,2 | 2 |
| Perícia | 2 | 2 | 2 | 2 | 2 | 2,0 | 2 |
| Matemática e Estatística | 2 | 2 | 2 | 2 | 2 | 2,0 | 2 |
| Português | 2 | 2 | 2 | 2 | 2 | 2,0 | 2 |
| Gerencial | 3 | 0 | 1 | 4 | 2 | 2,0 | 2 |
| Controladoria | 2 | 2 | 1 | 1 | 1 | 1,4 | 1 |

O peso inicial soma 50. Outras fontes classificam diferente, porque as fronteiras entre disciplinas são discutíveis. Depois de importar o banco, recalcule com a sua própria classificação e deixe os pesos editáveis no admin.

Temas mais recorrentes nas últimas 9 provas: estoques, imobilizado e depreciação, provisões, MCASP/PCASP, DFC, Lei 6.404/76, interpretação de texto e redução ao valor recuperável.

---

## 6. Provas e simulados

**Modos**

1. **Prova oficial:** qualquer edição completa, na ordem original.
2. **Simulado CFC:** 50 questões sorteadas pelos pesos da seção 5, em 4 horas.
3. **Personalizado:** disciplina, tema, banca, ano, dificuldade, quantidade, tempo, e filtros "nunca respondidas", "erradas", "favoritas", "chutadas".
4. **Rápido:** 5, 10 ou 20 questões, sem configuração.
5. **Meus erros:** só o que foi errado e ainda não recuperado.
6. **Adaptativo:** prioriza temas com menor domínio e maior peso na prova.

**Regras do sorteio**

- Sorteio estratificado e sem reposição, com semente salva: a mesma semente e os mesmos filtros geram a mesma prova, e isso permite compartilhar um simulado por link.
- Evitar questões vistas nos últimos 3 simulados, enquanto houver outras.
- Fora do sorteio: anuladas, `revisar` e desatualizadas.
- Se faltar questão numa disciplina, completar com outra de peso próximo e **avisar**. Nunca repetir nem reduzir em silêncio.
- Embaralhar alternativas remapeando o gabarito. Não embaralhar se alguma alternativa citar outra ("todas as anteriores", "alternativas A e B") ou se os valores estiverem em ordem crescente.

**Durante a prova**

- Cronômetro com pausa no modo treino e sem pausa no modo real; aviso aos 30 e aos 10 minutos.
- Mapa das 50 questões: respondida, em branco, marcada para revisar.
- Riscar alternativas, marcar texto, rascunho, calculadora simples e financeira.
- Marcar confiança: "certeza", "dúvida" ou "chute".
- Salvamento automático: fechar a aba ou perder a internet não perde nada.
- Atalhos de teclado (A a D, setas, R para revisar).
- Modo treino corrige na hora. Modo real só corrige no fim.

**Resultado**

- Nota de 0 a 50, aprovado a partir de 25, anuladas contadas como acerto na prova oficial.
- Desempenho por disciplina, tempo por questão, acertos por chute e comparação com tentativas anteriores.
- Correção comentada e botão que transforma os erros em flashcards e em um novo simulado.
- Exportar a prova em PDF para imprimir, com folha de respostas e gabarito em página separada.

---

## 7. Correção comentada

Cada questão deve ter: por que a correta está certa, por que cada errada está errada, cálculo passo a passo, norma e item aplicável, tema e link para a aula.

- Gere em lotes, começando pelas provas da FGV (2024 em diante) e voltando no tempo.
- Resolva a questão **sem ver o gabarito** e depois compare. Se divergir, marque `revisar_comentario` e não publique. O gabarito oficial nunca é alterado.
- Identifique o texto como "Comentário gerado por IA, não oficial" até uma pessoa revisar.
- Não copie comentários, aulas ou apostilas de cursinhos e outros sites.
- Questões novas criadas por IA só entram com `origem = 'autoral_ia'`, selo visível e filtro próprio. Nunca se misturam às oficiais por padrão.

---

## 8. Estudo do conteúdo

- **Trilhas** por disciplina: aula curta, exemplo resolvido, 3 a 5 questões oficiais do tema, flashcards. Tudo ligado ao tema da questão.
- **Edital verticalizado:** todos os tópicos com estado (não visto, estudando, revisado, dominado) e percentual.
- **Plano de estudos:** a pessoa informa a data da prova, dias e horas livres. O sistema monta o calendário semanal por peso × dificuldade pessoal, reserva a reta final para simulados e revisão, e se reajusta quando um dia é perdido.
- **Flashcards com revisão espaçada (FSRS, biblioteca `ts-fsrs`):** tipos conceito, fórmula, norma, lacuna e **lançamento contábil** (mostrar o fato, responder débito e crédito). Decks prontos por disciplina, decks próprios e importação/exportação CSV compatível com Anki.
- **Caderno de erros:** cada erro recebe um motivo (não sabia, interpretei mal, errei a conta, chutei) e volta em 1, 7 e 21 dias até ser acertado duas vezes seguidas.
- **Biblioteca:** formulário, glossário e normas com link para a fonte oficial.
- **Anotações, favoritos e busca** em tudo.

### Treino prático (o diferencial)

1. **Razonete:** lançar débitos e créditos em contas T e conferir saldos.
2. **Lançamentos:** dado um fato, escolher contas e valores; o sistema mostra o efeito no patrimônio.
3. **Balancete → BP e DRE:** arrastar contas para o grupo certo e fechar as demonstrações.
4. **Estoques:** PEPS e média móvel lado a lado, linha por linha.
5. **Custo-volume-lucro:** controles que movem preço, custos e volume e atualizam ponto de equilíbrio e margem.
6. **Amortização:** Price e SAC com tabela completa.

Todo cálculo monetário em centavos ou decimal exato, nunca em ponto flutuante, com testes automatizados.

### Tutor de IA (opcional, desligado por padrão)

Chat dentro da questão ou da aula: explicar de outro jeito, dar uma dica sem entregar a resposta, criar exemplo parecido. Responde com base na questão, no comentário e nas normas cadastradas, e diz quando não sabe. Chave de API só no servidor, com limite de uso por dia. O resto da plataforma funciona sem ele.

---

## 9. Acompanhamento

- **Início:** próxima ação recomendada, contagem para a prova, meta do dia, cartões a revisar, última nota.
- **Desempenho:** evolução das notas com a linha de 25, domínio por disciplina e tema, tempo médio, calendário de atividade.
- **Projeção de nota:** média do acerto por disciplina ponderada pelos pesos, sempre com faixa (exemplo: "26 a 31") e só depois de 100 questões respondidas. Texto fixo: "Estimativa, não garantia".
- **Metas e sequência de dias** discretas, sem punição por falhar um dia.
- **Do exame à carteirinha:** checklist depois da aprovação (documentos, pedido no CRC do estado, taxas), montado a partir do site oficial do CFC e dos CRCs, com link e data da consulta.
- **Lembretes** de revisão, inscrição e prova por notificação ou e-mail, com opção de desligar.

---

## 10. Administração

Área restrita para: fila de revisão de questões (texto ao lado do recorte original), editar classificação, vigência e comentários, anular ou trocar gabarito com histórico, editar pesos e datas, importar nova edição e responder aos erros reportados pelo botão "Reportar problema".

---

## 11. Técnica

**Stack padrão** (se a sua plataforma impuser outra, mantenha modelo de dados e regras):

- React, TypeScript e Vite; Tailwind; componentes acessíveis (Radix); TanStack Query; KaTeX para fórmulas.
- Supabase: Postgres, Auth, Storage e Edge Functions.
- PWA com IndexedDB: responder questões e revisar cartões sem internet, sincronizando depois.
- Python 3.12 no pipeline.
- Testes: Vitest, Playwright e pytest.
- Custo mensal próximo de zero em planos gratuitos. Avise antes de usar qualquer serviço pago.

**Modelo de dados mínimo**

```sql
edicoes_exame(id, ano, numero, banca, data_prova, inscricao_inicio, inscricao_fim, status_data, fonte_url)
provas(id, edicao_id, caderno_tipo, pdf_url, pdf_hash, gabarito_url, gabarito_status, importada_em)
disciplinas(id, slug, nome, ordem, peso_simulado)
temas(id, disciplina_id, tema_pai_id, nome, referencia_edital)
questoes(id, prova_id, numero, origem, enunciado_md, tabelas_json, recorte_url,
         disciplina_id, tema_id, dificuldade, vigencia, vigencia_motivo,
         anulada, gabarito, confianca_classificacao, status)
alternativas(id, questao_id, letra, texto_md)
comentarios_questao(id, questao_id, texto_md, por_alternativa_json, normas, autor, revisado)
simulados(id, usuario_id, modo, filtros_json, semente, tempo_limite, iniciado_em, finalizado_em, nota)
simulado_questoes(simulado_id, questao_id, posicao, ordem_alternativas)
respostas(id, usuario_id, simulado_id, questao_id, alternativa_id, correta, confianca, segundos, respondida_em)
erros(usuario_id, questao_id, motivo, proxima_revisao, acertos_seguidos)
aulas(id, tema_id, titulo, conteudo_md, fontes, revisado)
decks(id, usuario_id, disciplina_id, nome)
cartoes(id, deck_id, tipo, frente_md, verso_md, questao_id)
revisoes_cartao(usuario_id, cartao_id, estado_fsrs, proxima_em)
progresso_topico(usuario_id, tema_id, estado)
planos_estudo(id, usuario_id, data_prova, disponibilidade_json, cronograma_json)
anotacoes(id, usuario_id, alvo_tipo, alvo_id, texto_md)
favoritos(usuario_id, questao_id)
relatos_erro(id, usuario_id, questao_id, descricao, status)
```

- RLS em todas as tabelas de usuário: cada pessoa só acessa os próprios dados. Conteúdo é leitura pública e escrita só para admin.
- Login por e-mail e Google, e modo visitante com progresso local que migra ao criar conta.
- LGPD: coletar o mínimo, exportar e excluir conta com um clique.
- Nenhum segredo no código ou no navegador. Entregue `.env.example`.
- Tela inicial em até 2,5 s em 4G; troca de questão instantânea.
- Acessibilidade WCAG 2.1 AA, navegação completa por teclado, tema claro e escuro.
- Primeiro no celular (largura de 360 px), sem rolagem lateral. Tabelas largas rolam dentro do próprio bloco.
- Rodapé: "Site independente, sem vínculo com o CFC, os CRCs ou a FGV", com a fonte de cada prova.

---

## 12. Páginas

`/` · `/entrar` · `/inicio` · `/provas` · `/provas/:edicao` · `/simulados/novo` · `/simulado/:id` · `/simulado/:id/resultado` · `/questoes` · `/questao/:id` · `/estudar` · `/estudar/:disciplina/:tema` · `/cartoes` · `/cartoes/revisar` · `/erros` · `/treino/:ferramenta` · `/plano` · `/edital` · `/desempenho` · `/biblioteca` · `/carteirinha` · `/conta` · `/admin`

---

## 13. Fases e critérios de aceite

**Fase 0: banco de questões**
- [ ] Teste do gabarito 2026.3 passa.
- [ ] As 8 provas da FGV importadas e validadas; depois Consulplan e FBC.
- [ ] Relatório com total por edição e lista de falhas.

**Fase 1: resolver questões**
- [ ] Prova oficial, simulado CFC, personalizado e rápido funcionando no celular.
- [ ] Mesma semente gera a mesma prova; o simulado CFC tem 50 questões sem repetição e respeita os pesos (testado com 1.000 sorteios).
- [ ] Recarregar no meio da prova mantém respostas e tempo.
- [ ] Nota correta, inclusive com questão anulada.

**Fase 2: estudar**
- [ ] Flashcards, caderno de erros, trilhas, edital verticalizado, plano de estudos e desempenho.
- [ ] Um erro vira cartão e reaparece na data certa.

**Fase 3: praticar**
- [ ] As seis ferramentas de treino, com testes de cálculo.
- [ ] Comentários das provas da FGV publicados; tutor de IA, se eu aprovar o custo.

**Fase 4: completar**
- [ ] Uso offline, PDF, lembretes, área admin e guia da carteirinha.
- [ ] Opcional, só se eu pedir: turmas, ranking, fórum e videoaulas incorporadas.

**Entrega final:** repositório com `README.md` (como rodar, importar provas e publicar), migrations, dados iniciais, testes passando e link publicado.

Comece agora pelo plano curto e pela Fase 0.
