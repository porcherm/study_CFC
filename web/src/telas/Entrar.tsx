import { useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router";
import { useTitulo } from "../componentes/basicos.tsx";
import { nuvem, TEM_NUVEM, useConta } from "../dados/conta.ts";

const MODOS = { entrar: ["Entrar", "Entrar"], criar: ["Criar conta", "Criar conta"], recuperar: ["Recuperar senha", "Enviar link"] } as const;

export function Entrar() {
  // Depois de entrar, volta para a tela de onde a pessoa veio.
  const veio = useLocation().state as { de?: string; criar?: boolean } | null, destino = veio?.de ?? "/inicio";
  const [modo, setModo] = useState<keyof typeof MODOS>(veio?.criar ? "criar" : "entrar"), [aviso, setAviso] = useState(""), [erro, setErro] = useState(""), [ocupado, setOcupado] = useState(false);
  const ir = useNavigate(), { email: dentro } = useConta(), [titulo, botao] = MODOS[modo];
  useTitulo(titulo);
  const fazer = async (acao: (n: Awaited<ReturnType<typeof nuvem>>) => Promise<unknown>, depois: () => void) => {
    setOcupado(true); setErro(""); setAviso("");
    try { const n = await nuvem(); try { await acao(n); depois(); } catch (e) { setErro(n.explicar(e)); } }
    catch { setErro("Não foi possível abrir o serviço de contas. Confira a internet."); }
    setOcupado(false);
  };
  const enviar = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget), email = String(f.get("email")).trim(), senha = String(f.get("senha") ?? "");
    if (modo === "recuperar") void fazer((n) => n.recuperar(email), () => setAviso("Se houver uma conta com esse e-mail, o link chega em alguns minutos. Olhe também o spam."));
    else void fazer((n) => (modo === "criar" ? n.criar(email, senha) : n.entrar(email, senha)), () => ir(destino, { replace: true }));
  };
  const mudar = (m: keyof typeof MODOS) => { setModo(m); setErro(""); setAviso(""); };
  if (!TEM_NUVEM || (dentro && !ocupado)) return <Navigate to={TEM_NUVEM ? destino : "/conta"} replace />;
  return (
    <div className="entrada">
      <h1>{titulo}</h1>
      <p>{modo === "recuperar" ? "Enviamos um link para você criar outra senha." : modo === "criar" ? "A conta é gratuita e guarda suas respostas, seus erros, seu plano e seus desafios. O que você já fez neste aparelho vai junto." : "Seu progresso aparece em todos os seus aparelhos. O que você já fez neste vai junto."}</p>
      {modo !== "recuperar" && <button className="botao contorno" disabled={ocupado} onClick={() => void fazer((n) => n.entrarComGoogle(), () => ir(destino, { replace: true }))}>Continuar com o Google</button>}
      <form onSubmit={enviar}>
        <label className="campo">E-mail<input name="email" type="email" autoComplete="email" required maxLength={200} /></label>
        {modo !== "recuperar" && <label className="campo">Senha<input name="senha" type="password" required minLength={modo === "criar" ? 8 : undefined} maxLength={200} autoComplete={modo === "criar" ? "new-password" : "current-password"} aria-describedby={modo === "criar" ? "regra" : undefined} /></label>}
        {modo === "criar" && <p className="apoio" id="regra">Pelo menos 8 caracteres.</p>}
        <p role="alert" className="vermelho">{erro}</p>
        <p role="status">{aviso}</p>
        <button className="botao principal" disabled={ocupado}>{ocupado ? "Aguarde…" : botao}</button>
      </form>
      <div className="acoes-linha">
        {modo !== "criar" && <button className="botao" onClick={() => mudar("criar")}>Criar conta</button>}
        {modo !== "entrar" && <button className="botao" onClick={() => mudar("entrar")}>Já tenho conta</button>}
        {modo === "entrar" && <button className="botao" onClick={() => mudar("recuperar")}>Esqueci a senha</button>}
      </div>
      <p className="apoio">Antes de criar a conta, veja <Link to="/privacidade">o que guardamos</Link>.</p>
    </div>
  );
}

const CONTATO = import.meta.env.VITE_CONTATO_EMAIL as string | undefined;
export function Privacidade() {
  useTitulo("Privacidade");
  return (
    <>
      <h1>Privacidade</h1>
      <p>Atualizado em 27 de dezembro de 2026.</p>
      <h2>Sem conta</h2>
      <p>Dá para responder a primeira questão e montar o plano sem conta. O que você faz antes de criar a sua fica só no seu navegador e não chega até nós. O site não tem anúncio nem ferramenta de rastreamento. A hospedagem, do Google, registra os acessos, como todo servidor.</p>
      <h2>Com conta</h2>
      <ul>
        <li><b>O que guardamos:</b> seu e-mail e uma cópia do seu progresso. Se você entrar com o Google, também o nome e a foto do perfil, que o Google envia e o site não usa. A senha fica com o serviço de contas do Google, e nós não a vemos.</li>
        <li><b>Para quê:</b> mostrar o mesmo progresso em todos os seus aparelhos. Não vendemos nem usamos para propaganda.</li>
        <li><b>Onde:</b> no Firebase, do Google. O progresso fica em São Paulo; os dados de acesso podem ficar em outros países.</li>
        <li><b>Quem vê:</b> as regras do banco só liberam seus dados para a sua conta. Quem administra o site tem acesso técnico ao banco e não o usa para ler anotações.</li>
        <li><b>Por quanto tempo:</b> até você excluir a conta. Em <Link to="/conta">Seus dados</Link> você baixa uma cópia ou exclui tudo na hora.</li>
      </ul>
      <h2>Reportar um problema</h2>
      <p>O botão abre o seu aplicativo de e-mail. Só recebemos o que você decidir enviar.</p>
      {CONTATO && <><h2>Contato</h2><p>Dúvidas e pedidos sobre seus dados: <a href={`mailto:${CONTATO}`}>{CONTATO}</a>.</p></>}
    </>
  );
}
