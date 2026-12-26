# Aulas, cartões, glossário e normas

Todo o texto daqui foi escrito com IA e ainda não passou por revisão humana. O site mostra esse aviso.

Cada arquivo de `aulas/` é uma disciplina. Cada `# tema` usa o mesmo nome de `dados/arvore.json`:

- `fontes:` normas em que a aula se apoia, com o nome usado em `normas.json`;
- texto comum: a aula, com parágrafos separados por linha em branco;
- `> `: exemplo resolvido;
- `= conta = resultado`: conferência do exemplo. Não aparece no site; `npm test` recalcula;
- `C`, `F`, `N`, `L` e `D`: cartões de conceito, fórmula, norma, lacuna e lançamento, no formato `frente | verso`. No lançamento, `fato | débitos | créditos`.

Mudar a frente de um cartão cria um cartão novo: quem já o estudava recomeça a contagem dele.
