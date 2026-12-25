# Prompt de design: plataforma de estudos para o Exame de Suficiência do CFC

Desenhe a interface completa de um site de estudos para quem vai prestar o **Exame de Suficiência do CFC**, a prova que libera o registro de contador no CRC. O público é estudante do fim da graduação ou recém-formado, que trabalha de dia e estuda à noite, quase sempre no celular.

A tarefa principal da tela é **ler um enunciado longo com números, pensar e responder**. Tudo o mais fica quieto em volta disso.

Trabalhe em duas etapas: primeiro mostre os tokens e as 3 telas-chave (questão, início e resultado) no celular; depois da minha aprovação, faça o restante.

---

## 1. Conceito

O visual nasce do **livro contábil**: papel pautado com faixas verdes claras, linhas finas, colunas de números alinhadas e o razonete (a conta em forma de T).

**Elemento marcante: o razonete.** Use a forma de T onde há dois lados de verdade para comparar:
- resultado do simulado: acertos à esquerda, erros à direita, saldo embaixo;
- domínio por disciplina: o que já domina × o que falta;
- flashcard de lançamento: débito × crédito.

Fora disso, não use o T como enfeite. Um único elemento forte, o resto disciplinado.

---

## 2. Cores

| Nome | Claro | Escuro | Uso |
|---|---|---|---|
| Folha | `#FFFFFF` | `#142033` | Fundo |
| Pauta | `#E4F0E9` | `#1C2C42` | Faixas alternadas, áreas de apoio |
| Tinta | `#14233B` | `#EAF1F7` | Texto |
| Chumbo | `#4F5D70` | `#A9B7C8` | Texto secundário |
| Carbono | `#2447A8` | `#8FB0FF` | Ação, seleção, links |
| Verde-livro | `#1B6B47` | `#7FD1A6` | Acerto, saldo positivo |
| Estorno | `#B3261E` | `#FF9C92` | Erro, saldo negativo |
| Marca-texto | `#FFE066` | `#FFE066` | Só trechos grifados por quem estuda; texto por cima sempre em `#14233B` |

Todos os textos acima passam em contraste AA sobre Folha e Pauta. Verde e vermelho têm significado contábil: nunca use como decoração, e acompanhe sempre com ícone ou palavra.

---

## 3. Tipografia

- **Archivo**, levemente condensada e em peso médio ou semibold, para títulos e notas grandes.
- **Public Sans** para texto, questões e tabelas.
- Números sempre com algarismos tabulares (`font-variant-numeric: tabular-nums`), alinhados à direita e no formato `R$ 1.234,56`. Negativo entre parênteses, como em demonstração contábil. Confirme que a fonte tem o recurso; se não tiver, troque a fonte.
- Enunciado: 17 px no celular, 18 px no desktop, altura de linha 1,6, até 70 caracteres por linha.
- Títulos em caixa normal, alinhados à esquerda.

---

## 4. Layout

- Celular primeiro (360 px). Barra inferior com 5 itens: Início, Provas, Estudar, Cartões, Desempenho.
- Desktop: navegação lateral estreita, conteúdo à esquerda e painel de apoio à direita.
- Separe blocos com linha, faixa e espaço. Use cartão com borda só quando o item for clicável ou arrastável.
- Cantos de 4 px em controles e 0 em tabelas e razonetes. Sem sombra, exceto em janelas sobrepostas.
- Área de toque mínima de 44 px.

**Questão no celular**

```
┌──────────────────────────────┐
│ 13 de 50          2:41:08    │
│ ━━━━━━━━━──────────────────  │
│ Contabilidade Geral, Estoques│
│                              │
│ Enunciado…                   │
│ ┌ tabela rolável ──────────┐ │
│ │ Data     Qtd.      Valor │ │
│ └──────────────────────────┘ │
│                              │
│ (A)  R$ 1.800,00             │
│ (B)  R$ 3.800,00   ◉         │
│ (C)  R$ 3.920,00             │
│ (D)  R$ 4.100,00             │
│                              │
│ Certeza   Dúvida   Chute     │
├──────────────────────────────┤
│ Voltar  Mapa  Marcar  Próxima│
└──────────────────────────────┘
```

No modo prova, a disciplina fica oculta, como na prova real.

**Resultado em razonete**

```
          Simulado de 24/12
   Acertos         │        Erros
───────────────────┼──────────────────
 Geral          12 │  6  Geral
 Custos          3 │  2  Custos
 Setor Público   1 │  2  Setor Público
 …                 │  …
───────────────────┼──────────────────
        31         │        19
   Aprovado: 6 pontos acima do mínimo
```

---

## 5. Telas

1. **Página inicial pública:** abre com uma questão respondível na hora, sem cadastro. Depois, o que o site oferece e quantas questões há de verdade no banco.
2. **Início:** uma ação principal do dia ("Continuar simulado", "Revisar 18 cartões"), dias até a prova, meta de hoje e última nota.
3. **Provas:** lista de edições por ano, com banca, melhor nota e estado (não feita, em andamento, feita).
4. **Montar simulado:** poucos controles visíveis, filtros avançados recolhidos, contador ao vivo de questões disponíveis.
5. **Questão:** modo treino (corrige na hora) e modo prova.
6. **Mapa das 50 questões:** folha de respostas com estados respondida, em branco e marcada.
7. **Resultado e correção comentada:** alternativa certa, a escolhida, motivo de cada errada, norma e botão "Criar cartão".
8. **Estudar:** trilhas, aula e edital verticalizado.
9. **Cartões:** revisão com 4 botões (Errei, Difícil, Bom, Fácil) mostrando o próximo intervalo.
10. **Caderno de erros:** agrupado por motivo.
11. **Treino prático:** razonete, lançamentos, balancete, estoques, custo-volume-lucro e amortização.
12. **Plano de estudos:** semana atual em destaque.
13. **Desempenho:** evolução com linha fixa em 25 pontos e domínio por disciplina.
14. **Do exame à carteirinha:** checklist.
15. **Conta** e **Admin** (revisão de questão com o recorte original ao lado).

Para cada tela, inclua: vazio, carregando, erro, sem internet e tema escuro.

---

## 6. Componentes

Botão, campo, filtro, alternativa (normal, selecionada, riscada, correta, errada), cronômetro, mapa de questões, tabela contábil, razonete, cartão de estudo, barra de domínio, gráfico de evolução, aviso de questão desatualizada, selo "Comentário gerado por IA", calculadora, toast e janela de confirmação.

---

## 7. Movimento

Só como resposta a uma ação: virar o cartão, lançar um valor no razonete, atualizar o saldo. Entre 120 e 200 ms. Sem animação de entrada ao rolar. Respeite `prefers-reduced-motion`.

---

## 8. Texto da interface

- Português do Brasil, frases curtas, verbo claro: "Começar prova", "Finalizar e corrigir", "Revisar erros".
- O botão e a confirmação usam a mesma palavra.
- Erro diz o que houve e o que fazer: "Sem internet. Suas respostas estão salvas neste aparelho e serão enviadas quando a conexão voltar."
- Tela vazia convida à ação: "Nenhum erro para revisar. Faça um simulado rápido de 10 questões."
- Sem euforia, sem culpa por dia perdido.

**Conteúdo de exemplo** (use este, não texto fictício genérico; é uma questão criada para o design, não oficial):

> Uma empresa sem estoque inicial comprou 200 unidades a R$ 10,00 e, depois, 300 unidades a R$ 12,00. Em seguida vendeu 350 unidades. Pelo método PEPS, o custo das mercadorias vendidas é:
> (A) R$ 1.800,00 · (B) R$ 3.800,00 · (C) R$ 3.920,00 · (D) R$ 4.100,00
>
> **Resposta: B.** 200 × 10 + 150 × 12 = 3.800. A letra A é o estoque final, a C é a média ponderada e a D é o UEPS.

---

## 9. Evite

- Gradiente roxo ou azul, brilho, vidro fosco, formas flutuantes.
- Fundo creme com serifa elegante e detalhe terracota.
- Fundo quase preto com um único neon.
- Grade de cartões iguais com sombra cinza.
- Etiqueta em maiúsculas espaçadas acima de títulos, emoji como ícone, uma palavra colorida no meio do título.
- Fotos de banco de imagem com gente de terno, calculadora ou moedas.
- Mascote e confete.
- Logotipo, brasão ou identidade do CFC, dos CRCs ou da FGV. O site é independente e deve parecer independente.

---

## 10. Entrega

1. Tokens (cor, tipo, espaço, raio) em variáveis CSS e configuração do Tailwind, claro e escuro.
2. Todas as telas em 360 px e 1280 px.
3. Componentes com todos os estados.
4. Notas curtas para quem vai programar: comportamento, pontos de quebra e ordem de foco do teclado.

Antes de entregar, confira: dá para responder uma questão com o polegar, sem ajustar a tela? Uma tabela com 5 colunas continua legível em 360 px? Se tirar o logotipo, ainda parece um site de contabilidade?
