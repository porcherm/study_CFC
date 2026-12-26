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
