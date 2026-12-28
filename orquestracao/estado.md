# Estado

**Objetivo:** site de estudo do Exame de Suficiência do CFC, publicado em <https://exame-suficiencia-estudo.web.app>.

## Feito em 27/12/2026
- 2025.1-49 e 2024.2-38 com comentário publicado; motivos em `DECISOES.md`.
- 269 citações de norma conferidas por IA no texto oficial: 1 corrigida (2025.2-47).
- Commit `01708b0`, com push e deploy.

## Próximo passo
- Gabarito definitivo de 2026.3: não tinha saído em 27/12/2026. O edital prevê até 45 dias após a prova (cerca de 27/01/2027). Rodar `importar.py gabarito --edicao 2026.3`, testar e publicar.

## Pendências
- Pessoa avaliar as normas citadas: 2025.2-09 (PG 100 não fala em clareza), 2026.2-09 (Res. 1.612 não trata de responsabilidade indelegável), 2026.1-09 (falta a PA 400).
- Selo "gerado por IA" só sai com revisão humana.
- App Check e cópia do banco: dependem do dono do projeto. A cópia automática exige plano pago.
- `npm run e2e:nuvem` passa, mas o log mostra `RPC_ERROR` do Firestore; causa não investigada.
