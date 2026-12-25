# Decisões

Escolhas feitas durante a construção, com o motivo. As mais novas ficam no fim de cada seção.

## Projeto

- **Banco de questões em JSON, um arquivo por edição** (`dados/questoes/`), com os nomes de campo do modelo de dados. É a fonte que alimenta o Postgres na Fase 1. Assim a Fase 0 não depende de conta no Supabase, e cada mudança em questão ou gabarito aparece no histórico do Git.
- **PDFs e recortes ficam fora do Git** (`dados/cache/` e `dados/recortes/`). São recriados por comando, e o SHA-256 de cada PDF fica em `dados/manifesto.json`.

## Pipeline

- **`msvc-runtime` no ambiente virtual.** O PyMuPDF usa a `MSVCP140.dll`, que não existe nesta máquina porque o Visual C++ Redistributable não está instalado. O pacote coloca a DLL da Microsoft só dentro do `.venv`, sem alterar o Windows.
- **Só prova e gabarito são baixados.** As páginas oficiais também têm listas de aprovados, isenções e locais de prova com dados pessoais. O script ignora esses arquivos, mesmo quando o nome contém "prova".
- **Uma requisição a cada 2 segundos no total**, e não por site, com lista fechada de endereços permitidos.
- **Quando o arquivo oficial sai do ar, vale a cópia do Internet Archive do mesmo endereço.** Aconteceu com os gabaritos de 2014.2 e 2013.2. A origem fica registrada como `arquivo` no manifesto. Os espelhos de cursinhos continuam como última opção e não foram necessários.
- **Páginas da Consulplan entraram em `fontes.json`** (`pagina_banca`). O CFC só publicou o gabarito preliminar de 2018.1, 2021.2, 2022.1, 2022.2, 2023.1 e 2023.2; o gabarito pós-recurso, que traz as anuladas, está no site da banca.
- **OCR com o Tesseract embutido no PyMuPDF.** Só o arquivo de dados do português é baixado, para `dados/cache/tessdata/`. Não é preciso instalar o programa Tesseract.
