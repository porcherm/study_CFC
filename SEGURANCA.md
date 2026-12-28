# Segurança e privacidade

Política simplificada de segurança, registro do tratamento de dados e plano para incidentes. Consulta às normas em 27/12/2026. Este texto não substitui a revisão de um advogado.

## Quais normas valem aqui

| Norma | O que pede | Como o site atende |
| --- | --- | --- |
| LGPD, Lei 13.709/2018, arts. 7º, 9º e 18 | base legal, informação clara e direitos da pessoa | `/privacidade`; baixar, corrigir e excluir em "Seus dados" |
| LGPD, art. 46 | medidas de segurança desde a concepção | seção "Camadas de proteção" |
| LGPD, art. 48, e Resolução CD/ANPD 15/2024 | comunicar incidente com risco ou dano relevante | seção "Se houver um incidente" |
| Resolução CD/ANPD 2/2022 | regras mais simples para agente de pequeno porte, o que inclui pessoa natural: canal de contato em vez de encarregado (art. 11), registro e política simplificados (arts. 9º e 13) | e-mail de contato no aviso e este documento |
| Resolução CD/ANPD 19/2024, art. 17, § 2º | publicar em português as informações sobre envio de dados ao exterior | seção "Envio para outros países" do aviso |
| Marco Civil, Lei 12.965/2014, art. 7º | informação clara, termos de uso, exclusão ao fim da relação | `/termos`, `/privacidade`, "Excluir conta" |
| Marco Civil, art. 15 | guardar registros de acesso por 6 meses | só obriga pessoa jurídica com fins econômicos. **Rever se o site virar empresa ou passar a cobrar.** |
| ECA Digital, Lei 15.211/2025, art. 1º | proteção em serviço dirigido a menores ou de acesso provável por eles | pelo guia da ANPD (out/2026), o acesso provável exige três requisitos juntos: atratividade, facilidade e risco significativo. Um site de exame profissional, sem interação entre pessoas nem propaganda, não parece reuni-los. É avaliação nossa e não vincula a ANPD. **Rever antes de criar chat, ranking ou comentários.** |

A exceção da LGPD para pessoa natural com fins "exclusivamente particulares e não econômicos" (art. 4º, I) não foi usada: o site é aberto ao público.

## Registro do tratamento

| Dado | Finalidade | Base legal | Onde | Até quando |
| --- | --- | --- | --- | --- |
| E-mail e senha protegida | conta | execução do serviço | Firebase Authentication, EUA | exclusão da conta |
| Nome e foto, no login com Google | vêm com o login, sem uso | execução do serviço | Firebase Authentication, EUA | exclusão da conta |
| Progresso, anotações, plano e desafios | estudo e sincronização | execução do serviço | Firestore, São Paulo | exclusão da conta |
| Aceite dos termos | provar a concordância | execução do serviço | Firestore, São Paulo | exclusão da conta |
| IP e navegador | segurança | legítimo interesse | Google | semanas (contas) a meses (hospedagem) |

O Google é o operador. As cópias de segurança dele são apagadas em até 180 dias.

## Camadas de proteção

1. **Banco:** `firestore.rules` só libera cada documento ao dono, com formato, tamanho e hora conferidos. O resto fica fechado. Testado em `web/e2e/nuvem` com outra conta e sem conta.
2. **Login:** o servidor exige senha de 8 caracteres, sem obrigar símbolos, por escolha de quem mantém o site. O NIST SP 800-63B recomenda 15 quando não há segundo fator. O site recusa palavra comum com número, repetição, sequência e o próprio e-mail; essa recusa fica só na tela. A mensagem de erro não revela se um e-mail tem conta. Só os dois domínios do site podem usar o login.
3. **Conta:** excluir e trocar o e-mail pedem a senha de novo. Trocar a senha derruba os outros aparelhos em até uma hora. Sair apaga os dados do aparelho.
4. **Navegador:** os cabeçalhos em `firebase.json` só aceitam script do site e do login do Google, impedem que outra página exiba o site dentro dela e desligam câmera, microfone e localização. Os testes rodam com esses cabeçalhos.
5. **Código:** nenhum segredo no repositório. A chave do Firebase é pública por natureza. `npm audit` antes de publicar.
6. **Administração:** só no computador de quem cuida do site.

### Configuração que fica no servidor

Está no projeto do Firebase (Authentication, Settings), não no Git: senha de no mínimo 8 caracteres, em modo obrigatório, sem forçar troca de quem já tinha conta; proteção contra enumeração de e-mail ligada; domínios autorizados só `web.app` e `firebaseapp.com` deste projeto.

### O que ainda não há

- **App Check**, que barra programas que imitam o site. Usa o reCAPTCHA Enterprise, gratuito até 10 mil verificações por mês, com duas por hora de uso. Com muita gente, passa a custar. Ligar se houver abuso.
- **Consulta a senhas vazadas** e **segundo fator** para quem estuda. Quem quer segundo fator pode entrar com o Google.
- **Cópia de segurança do banco.** O agendamento do Google exige o plano pago. Cada aparelho guarda sua cópia.

## Quem administra

- Verificação em duas etapas na conta do Google e na do GitHub. Quem entra nelas alcança o banco e o site.
- Não abrir os dados de ninguém no console, salvo para corrigir falha, atender a um pedido da pessoa ou cumprir a lei.
- Pedido de uma pessoa sobre seus dados: responder em até 15 dias, depois de confirmar que vem do e-mail da conta.

## Se houver um incidente

1. **Conter.** Fechar o acesso: trocar a senha das contas de administração, publicar regra que negue tudo (`allow read, write: if false`) ou tirar o site do ar.
2. **Anotar** data e hora em que se soube, o que houve, dados e número de pessoas atingidas, medidas tomadas. O registro fica guardado por 5 anos, mesmo se não for comunicado (Resolução 15/2024, art. 10), fora deste repositório público.
3. **Avaliar.** Deve ser comunicado se puder afetar de forma significativa direitos das pessoas e envolver, por exemplo, dado de autenticação ou dados em larga escala (art. 5º). Vazamento de e-mail com senha entra aqui.
4. **Comunicar a ANPD e as pessoas atingidas** em 3 dias úteis desde que se soube. O prazo é em dobro para pequeno porte, salvo risco à integridade física ou moral. Trabalhe com 3. O formulário está no site da ANPD.
5. **Dizer às pessoas,** em linguagem simples e uma a uma: quais dados, riscos, o que foi feito, o que elas devem fazer, quando se soube e o contato.
6. **Corrigir a causa** e acrescentar um teste que a pegue.

## Fontes

- LGPD: <https://www2.camara.leg.br/legin/fed/lei/2018/lei-13709-14-agosto-2018-787077-publicacaooriginal-156212-pl.html> (texto original; confira alterações)
- Marco Civil: <https://www.tjba.jus.br/portal/wp-content/uploads/2020/09/Lei-12.965-2014-Marco-Civil-da-Internet.pdf>
- Resolução CD/ANPD 2/2022: <https://in.gov.br/en/web/dou/-/resolucao-cd/anpd-n-2-de-27-de-janeiro-de-2022-376562019>
- Resolução CD/ANPD 15/2024: <https://www.legisweb.com.br/legislacao/?id=458235>
- Resolução CD/ANPD 19/2024: <https://www.in.gov.br/en/web/dou/-/resolucao-cd/anpd-n-19-de-23-de-agosto-de-2024-580095396>
- Guia da ANPD sobre o ECA Digital: <https://www.gov.br/anpd/pt-br/centrais-de-conteudo/materiais-educativos-e-publicacoes/guia-fornecedores-de-produtos-ou-servicos-de-tecnologia-da-informacao.pdf>
- Firebase, privacidade: <https://firebase.google.com/support/privacy>; segurança: <https://firebase.google.com/support/guides/security-checklist>
- Google Cloud, tratamento de dados e cláusulas brasileiras: <https://cloud.google.com/terms/data-processing-addendum>
- NIST SP 800-63B: <https://pages.nist.gov/800-63-4/sp800-63b.html>
- OWASP, cabeçalhos: <https://cheatsheetseries.owasp.org/cheatsheets/HTTP_Headers_Cheat_Sheet.html>
