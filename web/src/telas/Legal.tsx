/** Textos legais. Mudou o sentido de algum? Atualize VERSAO em dados/estudo.ts. As fontes de cada item estão em SEGURANCA.md. */
import { Link } from "react-router";
import { useTitulo } from "../componentes/basicos.tsx";
import { dataBR } from "../dados/conteudo.ts";
import { VERSAO } from "../dados/estudo.ts";

const CONTATO = import.meta.env.VITE_CONTATO_EMAIL as string | undefined, RESPONSAVEL = import.meta.env.VITE_RESPONSAVEL as string | undefined;
const Email = () => (CONTATO ? <a href={`mailto:${CONTATO}`}>{CONTATO}</a> : <>o contato indicado em Reportar problema</>);

export function Privacidade() {
  useTitulo("Privacidade");
  return (
    <>
      <h1>Aviso de privacidade</h1>
      <p>Atualizado em {dataBR(VERSAO)}. Segue a Lei Geral de Proteção de Dados (LGPD, Lei 13.709/2018) e o Marco Civil da Internet (Lei 12.965/2014).</p>
      <h2>Resumo</h2>
      <ul>
        <li>Guardamos seu e-mail e o que você faz no site, para mostrar seu progresso em todos os seus aparelhos.</li>
        <li>Outras pessoas que usam o site não veem seus dados.</li>
        <li>Não vendemos, não fazemos propaganda e não rastreamos você em outros sites.</li>
        <li>Você baixa uma cópia ou exclui tudo na hora, em <Link to="/conta">Seus dados</Link>.</li>
      </ul>
      <h2>Quem responde pelos dados</h2>
      <p>{RESPONSAVEL ? `${RESPONSAVEL}, que mantém este site,` : "A pessoa que mantém este site"} é quem decide o que é guardado e para quê. Contato para qualquer pedido: <Email />.</p>
      <h2>O que guardamos e para quê</h2>
      <dl className="legal">
        <dt>E-mail e senha</dt><dd>Para abrir sua conta e recuperar o acesso. A senha fica protegida no serviço de contas do Google, e nós não a vemos. Se você entra com o Google, ele também envia o nome e a foto do perfil, que o site não usa.</dd>
        <dt>Progresso</dt><dd>Respostas, erros, cartões, grifos, anotações, plano, metas e desafios. Servem para o site funcionar e montar seus estudos. Não escreva nas anotações dados de saúde, documentos ou senhas.</dd>
        <dt>Registros de acesso</dt><dd>O Google registra o endereço IP e o tipo de navegador, para a segurança do serviço.</dd>
        <dt>Aceite dos termos</dt><dd>A versão e a data em que você concordou.</dd>
      </dl>
      <p>A base legal é a execução do serviço que você pediu ao criar a conta (LGPD, art. 7º, V). Para os registros de acesso, é o legítimo interesse em manter o site seguro (art. 7º, IX). E-mail e progresso são necessários para ter a conta: sem eles, ela não funciona.</p>
      <h2>Sem conta</h2>
      <p>Dá para responder a primeira questão e montar o plano. Isso fica só no seu navegador e não chega até nós.</p>
      <h2>No seu navegador</h2>
      <p>O site guarda nele seu progresso, a sessão da conta e os arquivos para funcionar sem internet. É só o necessário para funcionar. Não há cookie de propaganda nem de medição.</p>
      <h2>Com quem são compartilhados</h2>
      <p>Com o Google, que hospeda o site e o banco de dados pelo Firebase e trata os dados em nosso nome. Também podemos ter de entregar dados por ordem judicial. Com mais ninguém.</p>
      <h2>Envio para outros países</h2>
      <ul>
        <li><b>O que vai:</b> e-mail, senha protegida e registros de acesso são tratados nos Estados Unidos, onde funciona o serviço de contas. Os arquivos do site são entregues por servidores do Google em vários países. O progresso fica guardado em São Paulo.</li>
        <li><b>Para quê e por quanto tempo:</b> para abrir e proteger sua conta, enquanto ela existir.</li>
        <li><b>Proteção:</b> o contrato do Google Cloud traz as cláusulas-padrão aprovadas pela Agência Nacional de Proteção de Dados (ANPD). Você pode <a href="https://cloud.google.com/sccs/br-c2p?hl=pt-br">ler as cláusulas</a> e o <a href="https://firebase.google.com/support/privacy">resumo de privacidade do Firebase</a>, ou pedir o texto a nós.</li>
        <li><b>Quem faz o quê:</b> nós decidimos o uso e protegemos o acesso; o Google armazena, transmite com criptografia e mantém os servidores.</li>
      </ul>
      <h2>Por quanto tempo</h2>
      <p>Até você excluir a conta. Aí o progresso e o acesso são apagados na hora, e o Google pode levar até 180 dias para tirá-los das cópias de segurança. Segundo o Google, o endereço IP fica guardado por algumas semanas no serviço de contas e por alguns meses na hospedagem.</p>
      <h2>Como protegemos</h2>
      <ul>
        <li>As regras do banco só liberam cada dado para a conta que é dona dele, e testamos isso com outra conta e sem conta.</li>
        <li>Toda a comunicação usa criptografia (HTTPS).</li>
        <li>Quem administra o site tem acesso técnico ao banco. Só o usa para corrigir falhas, atender a um pedido seu ou cumprir a lei.</li>
        <li>Nenhum sistema é infalível. Se um incidente puder trazer risco ou dano relevante a você, avisaremos você e a ANPD no prazo da norma.</li>
      </ul>
      <h2>Seus direitos</h2>
      <p>A LGPD (art. 18) garante que você possa, sem custo:</p>
      <ul>
        <li>confirmar se tratamos seus dados, ver quais são e levá-los a outro serviço: use "Baixar cópia" em <Link to="/conta">Seus dados</Link>;</li>
        <li>corrigir: troque o e-mail em Seus dados, e o progresso nas próprias telas;</li>
        <li>eliminar: use "Excluir conta";</li>
        <li>pedir o bloqueio do que for desnecessário, saber com quem compartilhamos e se opor a um uso irregular: escreva para <Email />.</li>
      </ul>
      <p>Para o que o site não faz sozinho, respondemos em até 15 dias. Você também pode reclamar à <a href="https://www.gov.br/anpd/pt-br">ANPD</a> ou a um órgão de defesa do consumidor.</p>
      <h2>Menores de 18 anos</h2>
      <p>O site é para quem vai fazer o Exame de Suficiência em Ciências Contábeis, e a conta é só para maiores de 18. Se soubermos que uma conta é de menor de idade, ela será excluída.</p>
      <h2>Mudanças neste aviso</h2>
      <p>Se algo importante mudar, o site mostra o texto novo e pede sua leitura antes de continuar.</p>
    </>
  );
}

export function Termos() {
  useTitulo("Termos de uso");
  return (
    <>
      <h1>Termos de uso</h1>
      <p>Atualizados em {dataBR(VERSAO)}.</p>
      <h2>O que é o site</h2>
      <p>Uma ferramenta gratuita de estudo para o Exame de Suficiência. É independente: não tem vínculo com o CFC, os CRCs, a FGV ou outra banca.</p>
      <h2>O que você precisa saber sobre o conteúdo</h2>
      <ul>
        <li>As questões e os gabaritos vêm das provas oficiais, com a fonte indicada. Se houver diferença, vale o documento oficial.</li>
        <li>Aulas, cartões e comentários marcados como gerados por IA não são oficiais e podem ter erro. Confira a norma citada antes de usar em um caso real.</li>
        <li>O site ajuda a estudar, mas não promete aprovação. Datas e regras do exame devem ser conferidas no edital.</li>
        <li>Nada aqui é consultoria contábil ou jurídica.</li>
      </ul>
      <h2>Sua conta</h2>
      <ul>
        <li>É gratuita, individual e para maiores de 18 anos.</li>
        <li>Use um e-mail seu e uma senha que você não usa em outro lugar. Não empreste a conta.</li>
        <li>Se achar que alguém entrou nela, troque a senha em <Link to="/conta">Seus dados</Link> e nos avise: <Email />.</li>
        <li>Você pode sair ou excluir a conta quando quiser.</li>
      </ul>
      <h2>O que não é permitido</h2>
      <ul>
        <li>Tentar acessar a conta ou os dados de outra pessoa.</li>
        <li>Sobrecarregar o site, criar contas em massa ou burlar as proteções.</li>
        <li>Vender o acesso ou apresentar o site como oficial.</li>
      </ul>
      <p>Uma conta usada assim pode ser suspensa. Encontrou uma falha de segurança? Conte para <Email />, sem ver nem mudar dados de ninguém.</p>
      <h2>Funcionamento</h2>
      <p>O site pode ficar fora do ar, mudar ou ser encerrado. Se for encerrado, avisaremos antes, para você baixar sua cópia, sempre que possível. Estes termos não tiram nenhum direito que a lei brasileira garante a você.</p>
      <h2>Seus dados</h2>
      <p>O que guardamos, por que e por quanto tempo está no <Link to="/privacidade">aviso de privacidade</Link>.</p>
    </>
  );
}
