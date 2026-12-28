# juros
fontes: Edital 2026.3
- **Simples:** os juros incidem só sobre o capital inicial. \( M = C(1 + i\,n) \)
- **Compostos:** juros sobre juros. \( M = C(1+i)^n \)

Taxa e prazo precisam estar na mesma unidade. Para um período, os dois dão o mesmo valor; acima de um, o composto rende mais; abaixo de um, o simples.

> R$ 25.000,00 a 8% ao ano por 2 anos. Simples: 25.000 × 1,16 = R$ 29.000,00. Compostos: 25.000 × 1,1664 = R$ 29.160,00.
= 25000*(1+0.08*2) = 29000
= 25000*1.08**2 = 29160
F Montante a juros simples | \( M = C(1 + i\,n) \)
F Montante a juros compostos | \( M = C(1+i)^n \)

# taxas
fontes: Edital 2026.3
- **Proporcional** (juros simples): multiplica ou divide. 1% ao mês é proporcional a 12% ao ano.
- **Equivalente** (juros compostos): \( (1+i_a) = (1+i_m)^{12} \).
- **Nominal:** a capitalização é diferente do prazo da taxa, como "24% ao ano, com capitalização mensal". A **efetiva** sai de 2% ao mês composto por 12.
- **Real:** desconta a inflação. \( 1+r = \dfrac{1+i}{1+\pi} \)

> Rendimento de 12,2% com inflação de 2%. Taxa real: 1,122 ÷ 1,02 = 1,10, ou 10%. Não é 12,2 − 2.
= (1.122/1.02-1)*100 = 10
F Taxa real | \( 1+r = \dfrac{1+\text{taxa nominal}}{1+\text{inflação}} \)
C 24% ao ano com capitalização mensal: qual é a taxa por mês? | 2% ao mês, pela proporção.
F Taxa anual equivalente a uma taxa mensal | \( (1+i_m)^{12} - 1 \)

# amortizacao
fontes: Edital 2026.3
**Prestação = amortização + juros.** Os juros incidem sobre o saldo devedor anterior.

- **SAC:** amortização constante; juros e prestação caem.
- **Price:** prestação constante; os juros caem e a amortização sobe.

\( PMT = PV \times \dfrac{i(1+i)^n}{(1+i)^n - 1} \)

No total, o SAC paga menos juros, porque amortiza mais no começo.

> Empréstimo de R$ 12.000,00 em 12 meses a 1% ao mês, pelo SAC. Amortização: R$ 1.000,00. Primeira prestação: 1.000 + 120 = R$ 1.120,00. Segunda: 1.000 + 110 = R$ 1.110,00.
= 12000/12+12000*0.01 = 1120
= 1000+11000*0.01 = 1110
C No SAC, o que é constante? E na Price? | No SAC, a amortização. Na Price, a prestação.
F Juros de uma prestação | Saldo devedor anterior × taxa do período
C Qual sistema paga menos juros no total: SAC ou Price? | SAC, com a mesma taxa e o mesmo prazo.

# mat-investimentos
fontes: Edital 2026.3
- **VPL:** soma dos fluxos a valor presente menos o investimento. Aceite se for maior que zero.
- **TIR:** taxa que zera o VPL. Aceite se for maior que a taxa mínima de atratividade (TMA).
- **Payback simples:** tempo para recuperar o investimento, sem juros. O **descontado** traz os fluxos a valor presente.

> Investimento de R$ 10.000,00, com retornos de R$ 5.500,00 e R$ 7.260,00 e TMA de 10%. VPL: 5.000 + 6.000 − 10.000 = R$ 1.000,00. O projeto é viável.
= 5500/1.1+7260/1.1**2-10000 = 1000
C O que é a TIR? | A taxa de desconto que torna o VPL igual a zero.
C VPL positivo quer dizer o quê? | O projeto rende mais que a taxa mínima exigida.
C Qual é a limitação do payback simples? | Ignora o valor do dinheiro no tempo e os fluxos depois da recuperação.

# est-descritiva
fontes: Edital 2026.3
- **Média:** soma ÷ quantidade. É sensível a valores extremos.
- **Mediana:** o valor do meio, com os dados em ordem. Com quantidade par, a média dos dois centrais.
- **Moda:** o mais frequente.
- **Variância:** média dos quadrados dos desvios. Na amostra, divide por n − 1. **Desvio-padrão:** raiz da variância.
- **Coeficiente de variação:** desvio-padrão ÷ média. Compara dispersões de grandezas diferentes.

> Dados: 2, 4, 4, 6, 9. Média 5, mediana 4 e moda 4. Variância populacional: (9 + 1 + 1 + 1 + 16) ÷ 5 = 5,6.
= (2+4+4+6+9)/5 = 5
= ((2-5)**2+(4-5)**2+(4-5)**2+(6-5)**2+(9-5)**2)/5 = 5.6
C Qual medida é menos afetada por valores extremos: média ou mediana? | A mediana.
F Coeficiente de variação | Desvio-padrão ÷ média
C Na variância amostral, divide-se por quanto? | Por n − 1.

# est-probabilidade
fontes: Edital 2026.3
\( P = \dfrac{\text{casos favoráveis}}{\text{casos possíveis}} \)

- **Ou:** \( P(A \cup B) = P(A) + P(B) - P(A \cap B) \)
- **E, com eventos independentes:** \( P(A \cap B) = P(A) \times P(B) \)
- **Condicional:** \( P(A|B) = \dfrac{P(A \cap B)}{P(B)} \)
- **Binomial:** \( P(X=k) = \binom{n}{k} p^k (1-p)^{n-k} \)

"Pelo menos um" sai mais fácil pelo complemento: 1 − P(nenhum).

> Dez por cento das notas têm erro. Em 2 notas sorteadas de um lote grande, a chance de pelo menos uma ter erro é 1 − 0,9² = 19%.
= (1-0.9**2)*100 = 19
F Probabilidade de A ou B | \( P(A) + P(B) - P(A \cap B) \)
C Como calcular "pelo menos um"? | 1 − probabilidade de nenhum.
F Probabilidade condicional de A dado B | \( \dfrac{P(A \cap B)}{P(B)} \)

# descontos
fontes: Edital 2026.3
**Desconto** é o que se perde por receber antes do vencimento. \(N\) é o valor nominal (no vencimento), \(A\) é o valor atual (hoje).

- **Comercial (bancário, por fora):** calculado sobre o **valor nominal**. \( D = N \cdot i \cdot n \)
- **Racional (por dentro):** calculado sobre o **valor atual**. \( A = \dfrac{N}{1 + i \cdot n} \)
- **Racional composto:** \( A = \dfrac{N}{(1+i)^n} \)

O comercial é sempre **maior** que o racional na mesma taxa. Por isso, a **taxa efetiva** da operação é maior que a taxa de desconto.

> Título de R$ 10.000,00, com 3 meses de antecedência e taxa de 2% ao mês. Comercial: desconto de R$ 600,00 e valor de R$ 9.400,00. Racional simples: valor de R$ 9.433,96. A taxa efetiva do comercial é 600 ÷ 9.400 = 6,38% no período.
= 10000*0.02*3 = 600
= 10000/(1+0.02*3) = 9433.96
= 600/9400*100 = 6.38
F Desconto comercial simples | D = N · i · n
F Valor atual no desconto racional simples | A = N ÷ (1 + i · n)
C Na mesma taxa, qual desconto simples é maior? | O comercial, porque incide sobre o valor nominal.

# mat-inflacao
fontes: Edital 2026.3
**Taxa nominal** é a do contrato. **Taxa real** é o ganho depois da inflação. Não se subtrai: divide-se.

\( 1 + i_{real} = \dfrac{1 + i_{nominal}}{1 + \text{inflação}} \)

**Número-índice** mede a variação desde uma base. A inflação do período é o índice final dividido pelo inicial, menos 1. Para **corrigir** um valor, multiplique por essa divisão.

- Inflações de vários meses se **multiplicam**, não se somam.
- **Deflação** é queda geral de preços, com variação negativa.
- **Desinflação** é a inflação perder força. Os preços ainda sobem.

> Aplicação rende 10% com inflação de 4%: ganho real de 5,77%, e não 6%. Índice de 120 para 126: inflação de 5%. R$ 2.000,00 corrigidos viram R$ 2.100,00.
= (1.1/1.04-1)*100 = 5.77
= (126/120-1)*100 = 5
= 2000*126/120 = 2100
F Taxa real | (1 + taxa nominal) ÷ (1 + inflação) − 1
F Inflação pelo número-índice | Índice final ÷ índice inicial − 1
C Qual é a diferença entre deflação e desinflação? | Na deflação os preços caem; na desinflação, sobem mais devagar.

# est-inferencia
fontes: Edital 2026.3
**Inferência** é concluir sobre a população a partir da amostra. **Parâmetro** é da população; **estimativa**, da amostra.

**Amostragem probabilística:** simples (sorteio), sistemática (de tantos em tantos), estratificada (sorteio dentro de cada grupo) e por conglomerados (sorteio de grupos inteiros).

**Intervalo de confiança da média**, com desvio conhecido:

\( \bar{x} \pm z \cdot \dfrac{\sigma}{\sqrt{n}} \)

Para 95%, \(z = 1{,}96\). Mais confiança alarga o intervalo; amostra maior estreita.

**Teste de hipótese.** \(H_0\) é a hipótese inicial.

- **Erro tipo I:** rejeitar \(H_0\) verdadeira. A chance é o nível de significância.
- **Erro tipo II:** não rejeitar \(H_0\) falsa.
- **Valor-p menor** que a significância: rejeita-se \(H_0\).

> Média de R$ 500,00, desvio de 50 e amostra de 100. Margem: 1,96 × 50 ÷ 10 = 9,80. Intervalo: de R$ 490,20 a R$ 509,80.
= 1.96*50/10 = 9.8
= 500-9.8 = 490.2
F Margem de erro da média | z × desvio-padrão ÷ √n
C O que é erro tipo I? | Rejeitar a hipótese nula quando ela é verdadeira.
C Para cortar a margem pela metade, o que se faz com a amostra? | Multiplica-se por 4, porque a margem depende da raiz de n.

# est-regressao
fontes: Edital 2026.3
**Correlação (r)** mede força e direção da relação **linear**, de −1 a +1. Perto de zero, a relação linear é fraca. Correlação **não prova causa**.

**Regressão linear** desenha a reta que melhor se ajusta aos dados:

\( \hat{y} = a + b \cdot x \)

- \(b\): quanto **y** muda quando **x** sobe 1.
- \(a\): valor de **y** quando **x** é zero.
- **R²:** parte da variação de **y** explicada pela reta. Na regressão simples, é o quadrado de r.

Em custos, \(a\) estima o **custo fixo** e \(b\), o **variável unitário**. A reta passa sempre pelo ponto das médias. Cuidado com previsão muito fora dos dados observados.

> A reta do custo é 10.000 + 5x. Para 2.000 unidades, custo estimado de R$ 20.000,00. Se r = 0,9, a reta explica 81% da variação.
= 10000+5*2000 = 20000
= 0.9*0.9*100 = 81
C O que o b da regressão mostra? | Quanto y varia, em média, quando x aumenta uma unidade.
C Correlação alta prova que uma variável causa a outra? | Não. Mostra só que variam juntas.
F R² na regressão linear simples | Quadrado do coeficiente de correlação

# est-aplicada
fontes: NBC TA 530, NBC TG 25, Edital 2026.3
A prova pede estatística dentro de situações contábeis:

- **Auditoria:** testar uma amostra e **projetar** a distorção para a população.
- **Provisões:** com muitos itens parecidos, como garantias, usa-se o **valor esperado**, a soma de cada valor vezes sua probabilidade. Com uma obrigação só, o desfecho **mais provável** costuma ser a melhor estimativa.
- **Perda de crédito:** percentual histórico por faixa de atraso, ajustado pelo que se espera.
- **Orçamento:** média, tendência ou regressão para projetar vendas e custos.

> Garantia: 20% de chance de gastar R$ 100.000,00, 5% de gastar R$ 400.000,00 e 75% de não gastar nada. Provisão: R$ 40.000,00. Auditoria: erro de R$ 3.000,00 em R$ 60.000,00 testados. Projetado para R$ 900.000,00: R$ 45.000,00.
= 0.2*100000+0.05*400000 = 40000
= 3000/60000*900000 = 45000
F Valor esperado | Soma de cada valor × sua probabilidade
F Distorção projetada pela proporção | Distorção na amostra ÷ valor da amostra × valor da população
C Provisão de garantia para muitos clientes usa qual estimativa? | O valor esperado, que pondera os desfechos pelas probabilidades.
