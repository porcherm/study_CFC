# Revisão defensiva de segurança

Base do relatório inicial: `7fe4563`. As linhas abaixo correspondem a essa revisão. O relatório foi apresentado antes das alterações. Os status descrevem os controles examinados no código e não certificam o ambiente publicado. A revisão não incluiu testes ofensivos, varredura integral do conteúdo histórico nem acesso aos painéis externos.

## Relatório inicial

| Item | Status | Evidência e escopo |
|---|---|---|
| 1. Administração | PARCIAL | `web/src/main.tsx:74–77`, `web/vite.config.ts:29–32`, `web/scripts/admin.mjs:114–119,154`. Restrição local de desenvolvimento, sem credencial individual do operador. |
| 2. Acesso por ID | SEGURO | `firestore.rules:5–10` verifica o UID para leitura, exclusão, criação e atualização. `web/src/dados/nuvem.ts:25,43,58` usa a identidade autenticada. O painel editorial local é tratado no item 1. |
| 3. Chaves no navegador | PARCIAL | `web/src/dados/nuvem.ts:15` e `web/.env.example:9`. Configuração web pública. Restrições da chave e serviços habilitados [NÃO VERIFICADO NO REPO]. |
| 4. Preços | NÃO APLICÁVEL | `web/src/telas/Legal.tsx:79,89`. Serviço gratuito. |
| 5. Quantidades de compra | NÃO APLICÁVEL | `web/src/telas/Legal.tsx:89`. Sem pedidos comerciais identificados. |
| 6. Webhooks de pagamento | NÃO APLICÁVEL | `firebase.json:6` e `web/src/telas/Legal.tsx:89`. Site estático sem fluxo de cobrança identificado. |
| 7. Cupons | NÃO APLICÁVEL | `web/src/telas/Legal.tsx:89`. Sem descontos comerciais identificados. |
| 8. Premium | NÃO APLICÁVEL | `web/src/telas/Legal.tsx:79,89`. Gratuito. O plano organiza estudos. |
| 9. Perfil e cadastro | SEGURO | `web/src/dados/nuvem.ts:109–124`. E-mail e senha no cadastro. Reautenticação para trocar o e-mail. Dados pessoais de estudo não concedem papéis administrativos. |
| 10. Recuperação de conta | PARCIAL | `web/src/dados/nuvem.ts:124`, `SEGURANCA.md:41–43`. Recuperação delegada ao Firebase. Expiração, cotas e invalidação do provedor [NÃO VERIFICADO NO REPO]. |
| 11. IA | NÃO APLICÁVEL | `web/src/telas/Legal.tsx:83`, `README.md:88`. Material pré-gerado. Nenhum agente de IA em execução identificado no fluxo de estudo. |
| 12. HTML e links | PARCIAL | `web/src/componentes/EditorCaderno.tsx:41–104`, `web/src/componentes/QuestaoTexto.tsx:11–17`, `firebase.json:14`. DOMPurify, KaTeX e CSP. Faltava uniformizar a validação das referências externas, por exemplo em `web/src/telas/Biblioteca.tsx:38`. |
| 13. Segredos | PARCIAL | `.gitignore:1–6`. Na pesquisa por nomes de arquivos de ambiente, PEM, KEY e serviceAccount em referências Git locais, apareceu apenas o exemplo de ambiente. Conteúdo integral de versões passadas, forks, logs e secrets do GitHub [NÃO VERIFICADO NO REPO]. |
| 14. Banco | SEGURO | `firestore.rules:5–10`. Escopo por UID e formato limitado. Não foram identificadas migrações SQL. Regras efetivamente implantadas [NÃO VERIFICADO NO REPO]. |

## Alterações e testes de aceitação

- [x] Administração local. `web/scripts/admin.mjs` e `web/vite.config.ts` exigem a única identidade autorizada, o operador local, antes de entregar o painel e sua API. Sem configuração válida, o acesso fica desativado. A proteção de origem e endereço foi mantida. A credencial é exclusiva do desenvolvimento local, sem prefixo público. O painel não é um serviço multiusuário. Nunca encaminhe a porta do Vite pela rede. A autenticação HTTP Basic pressupõe uso exclusivo em loopback.
- [x] Cobertura administrativa. `web/src/dados/admin.test.ts` verifica ausência de configuração, ausência de credencial, identidade não autorizada e operador válido. `web/playwright.config.ts` e `web/e2e/fase4.spec.ts` usam credencial efêmera e uma cópia dos dados. Verificar cadastro de relatos, edição, calendário e ausência de API na prévia publicada.
- [x] Links. `web/src/nucleo/links.ts` centraliza referências HTTP e HTTPS sem credenciais. Aplicado em `web/src/componentes/estudo.tsx` e em `web/src/telas/{Biblioteca,Carteirinha,Inicio,Plano,Provas}.tsx`. Verificar URLs válidas e rejeição de caminhos, protocolos fora da lista e credenciais com `web/src/nucleo/links.test.ts`. Conferir a prévia de notas em `web/e2e/caderno.spec.ts`. A lista de protocolos não certifica a reputação de um domínio.
- [x] Prevenção de commits acidentais. `.gitignore` cobre formatos adicionais de credenciais. `web/.env.example` contém o nome da variável sem valor e `README.md` explica a configuração. Verificar com `git check-ignore web/.env.local sandbox/service-account-dev.json demo.p12`. Ignorar nomes não remove arquivos já rastreados.

## Verificação das configurações externas em 28/12/2026

- [x] **Administração local.** Credencial aleatória de 32 bytes gerada em `web/.env.local`, ignorada pelo Git. O usuário é `admin`. Reiniciar o Vite se ele já estava aberto antes da configuração. O segredo não consta dos 100 arquivos JS, HTML, mapas, CSS e JSON verificados no build. A pasta do projeto está sob OneDrive. O Git não controla a sincronização do OneDrive.
- [x] **Firestore.** O projeto ativo é `exame-suficiencia-estudo`. A versão publicada de `cloud.firestore` tem um único arquivo e coincide com `firestore.rules` após normalizar quebras de linha e espaços nas extremidades. Nenhuma regra precisou ser publicada.
- [x] **IAM.** A política direta do projeto mostrou um proprietário humano, cinco vínculos de contas de serviço e nenhuma concessão pública. A leitura não certifica permissões herdadas nem os fatores de autenticação da conta pessoal.
- [x] **Authentication.** Proteção contra enumeração habilitada, senha mínima de oito caracteres obrigatória e somente os dois domínios Firebase do projeto autorizados. Segundo fator dos alunos desabilitado. O estado do segundo fator dos alunos é independente do segundo fator do proprietário.
- [x] **Chave web.** A chave associada ao aplicativo foi limitada no Google Cloud de 27 para 13 APIs, mantendo todas as que estavam habilitadas no projeto. A nova configuração foi relida após a alteração. Se um produto novo for usado, revisar a lista antes de publicá-lo. A chave continua sem filtro de referenciador HTTP. Domínios autorizados de login não equivalem a esse filtro.
- [x] **GitHub.** Varredura de segredos e bloqueio de envios já ativos, nenhum alerta aberto de segredo e nenhuma execução do GitHub Actions retornada na consulta. Alertas de dependências ativados e confirmados. A verificação adicional de padrões sem provedor permaneceu desativada após solicitação à API. Não houve rotação porque nenhuma credencial privada exposta foi confirmada. Essa consulta não equivale a uma varredura independente de todos os commits.
- [x] **Recuperação.** `web/src/dados/nuvem.ts` e `web/src/telas/Entrar.tsx` usam mensagem genérica de recuperação, sem indicar existência de cadastro, e limitam reenvios imediatos de confirmação e recuperação por um minuto na mesma aba. O limite local evita cliques repetidos. A aplicação não emite nem valida códigos próprios. As cotas consultadas do Identity Toolkit são gerais e não demonstram um limite individual de tentativas para recuperação.

## Pendências que dependem do provedor ou do titular

- [ ] Confirmar o segundo fator pessoal na [conta Google](https://myaccount.google.com/security) e no [GitHub](https://github.com/settings/security). As permissões consultadas não comprovam esse estado. Não compartilhar códigos ou chaves de recuperação.
- [ ] Se houver exigência de expiração entre 5 e 15 minutos e invalidação por excesso de erros, obter confirmação do provedor. Não foi possível comprovar esses parâmetros na configuração consultada. Não foi criado um fluxo próprio de redefinição nem um limite obrigatório no servidor por conta.
- [ ] Conferir a disponibilidade de padrões de segredo sem provedor nas [configurações do repositório](https://github.com/porcherm/study_CFC/settings/security_analysis). Se uma credencial privada exposta for identificada, revogar e rotacionar imediatamente.

Referências oficiais sobre [chaves web](https://firebase.google.com/docs/projects/api-keys), [cotas de autenticação](https://firebase.google.com/docs/auth/limits) e [regras do Firestore](https://firebase.google.com/docs/firestore/security/rules-conditions).

## Resultado da validação local

- Build de produção e TypeScript aprovados.
- 84 testes unitários aprovados.
- Na etapa anterior ao ajuste do reenvio de e-mails, 28 testes de navegador aprovados em `fase4.spec.ts` e `caderno.spec.ts`, em celular e computador.
- 28 testes de conta e sincronização nos emuladores de Auth e Firestore. Passaram 27 na primeira execução. O teste de sincronização entre dois aparelhos excedeu 30 segundos e passou em 20,9 segundos na repetição isolada com limite de 60 segundos. O teste de recuperação em `web/e2e/nuvem/conta.spec.ts:289` passou no celular e no computador.
- `git diff --check` aprovado. Os três exemplos de nomes sensíveis foram ignorados pelo Git.

As alterações externas foram limitadas à lista de APIs da chave web e aos alertas de dependências do GitHub. Os testes de navegador e Firebase foram selecionados pelo escopo das alterações.
