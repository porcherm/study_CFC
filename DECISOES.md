# Decisões

Escolhas feitas durante a construção, com o motivo. As mais novas ficam no fim de cada seção.

## Projeto

- **Banco de questões em JSON, um arquivo por edição** (`dados/questoes/`), com os nomes de campo do modelo de dados. É a fonte que alimenta o Postgres na Fase 1. Assim a Fase 0 não depende de conta no Supabase, e cada mudança em questão ou gabarito aparece no histórico do Git.
- **PDFs e recortes ficam fora do Git** (`dados/cache/` e `dados/recortes/`). São recriados por comando, e o SHA-256 de cada PDF fica em `dados/manifesto.json`.

## Pipeline

- **`msvc-runtime` no ambiente virtual.** O PyMuPDF usa a `MSVCP140.dll`, que não existe nesta máquina porque o Visual C++ Redistributable não está instalado. O pacote coloca a DLL da Microsoft só dentro do `.venv`, sem alterar o Windows.
- **Só prova e gabarito são baixados.** As páginas oficiais também têm listas de aprovados, isenções e locais de prova com dados pessoais. O script ignora esses arquivos, mesmo quando o nome contém "prova".
- **Uma requisição a cada 2 segundos no total**, e não por site, com lista fechada de endereços permitidos.
