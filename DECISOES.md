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
