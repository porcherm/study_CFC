# Aulas, cartões, glossário e normas

Todo o texto daqui foi escrito com IA e ainda não passou por revisão humana. O site mostra esse aviso.

Cada arquivo de `aulas/` é uma disciplina. Cada `# tema` usa o mesmo nome de `dados/arvore.json`:

- `fontes:` normas em que a aula se apoia, com o nome usado em `normas.json`;
- texto comum: a aula, com parágrafos separados por linha em branco;
- `> `: exemplo resolvido;
- `= conta = resultado`: conferência do exemplo. Não aparece no site; `npm test` recalcula;
- `C`, `F`, `N`, `L` e `D`: cartões de conceito, fórmula, norma, lacuna e lançamento, no formato `frente | verso`. No lançamento, `fato | débitos | créditos`.

Mudar a frente de um cartão cria um cartão novo: quem já o estudava recomeça a contagem dele.

## Comentários das questões

Cada arquivo de `comentarios/` é uma prova. Cada `## id` tem uma linha por campo: `Resposta`, `Certa`, uma para cada letra errada (`A`, `B`, `C` ou `D`, na ordem da prova oficial) e, se houver, `Conta` e `Norma`.

A primeira resposta de cada questão foi dada sem ver o gabarito. A que divergir pode ser reaberta com o gabarito à vista (ver DECISOES.md). Na preparação do site, `npm run conteudo` compara as duas: se forem iguais, o comentário é publicado; se não, a questão recebe `revisar_comentario` e o texto fica de fora. Questão anulada não tem comentário. Não escreva letras de alternativas no meio do texto, porque a ordem muda nos simulados.

`Revisado: AAAA-MM-DD` marca o comentário que uma pessoa conferiu; o selo do site muda. A administração escreve essa linha.

## Guia da carteirinha

`carteirinha.json` tem os passos, as fontes, a data da consulta e o site de cada CRC. Valores e links mudam todo ano: confira e atualize `consultado_em`.
