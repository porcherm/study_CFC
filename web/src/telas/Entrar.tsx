import { useRef, useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router";
import { useTitulo } from "../componentes/basicos.tsx";
import { MINIMO_DA_SENHA, nuvem, TEM_NUVEM, useConta } from "../dados/conta.ts";
import { aceitar } from "../dados/estudo.ts";
import { senhaFraca } from "../nucleo/senha.ts";

const MODOS = { entrar: ["Entrar", "Entrar"], criar: ["Criar conta", "Criar conta"], recuperar: ["Recuperar senha", "Enviar link"] } as const;

const Concordo = ({ campo }: { campo?: React.Ref<HTMLInputElement> }) => (
  <div className="marcas"><label><input ref={campo} type="checkbox" name="aceite" required /><span>Tenho 18 anos ou mais, aceito os <Link to="/termos" target="_blank">termos de uso</Link> e li o <Link to="/privacidade" target="_blank">aviso de privacidade</Link>.</span></label></div>
);

/** Para quem já tinha conta, entrou pela primeira vez com o Google ou volta depois de uma mudança nos textos. */
export function Aceite() {
  useTitulo("Termos e privacidade");
  const ir = useNavigate(), de = (useLocation().state as { de?: string } | null)?.de ?? "/inicio";
  return (
    <div className="entrada">
      <h1>Antes de continuar</h1>
      <p>Leia as regras do site e o que fazemos com seus dados. Se não concordar, você pode baixar ou excluir tudo em <Link to="/conta">Seus dados</Link>.</p>
      <form onSubmit={(e) => { e.preventDefault(); aceitar(); ir(de, { replace: true }); }}>
        <Concordo />
        <button className="botao principal">Continuar</button>
      </form>
    </div>
  );
}

export function Entrar() {
  // Depois de entrar, volta para a tela de onde a pessoa veio.
  const veio = useLocation().state as { de?: string; criar?: boolean } | null, destino = veio?.de ?? "/inicio";
  const [modo, setModo] = useState<keyof typeof MODOS>(veio?.criar ? "criar" : "entrar"), [aviso, setAviso] = useState(""), [erro, setErro] = useState(""), [ocupado, setOcupado] = useState(false), [ver, setVer] = useState(false), concordo = useRef<HTMLInputElement>(null);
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
    else if (modo === "criar" && senhaFraca(senha, email)) { setAviso(""); setErro("Essa senha é fácil de adivinhar. Junte três ou quatro palavras sem relação entre si."); }
    else void fazer((n) => (modo === "criar" ? n.criar(email, senha) : n.entrar(email, senha)), seguir);
  };
  const seguir = () => { if (modo === "criar") aceitar(); ir(destino, { replace: true }); };
  const mudar = (m: keyof typeof MODOS) => { setModo(m); setErro(""); setAviso(""); };
  if (!TEM_NUVEM || (dentro && !ocupado)) return <Navigate to={TEM_NUVEM ? destino : "/conta"} replace />;
  return (
    <div className="entrada">
      <h1>{titulo}</h1>
      <p>{modo === "recuperar" ? "Informe seu e-mail para receber um link de recuperação." : modo === "criar" ? "A conta é gratuita e guarda suas respostas, seus erros, seu plano e seus desafios. O que você já fez neste aparelho vai junto." : "Seu progresso aparece em todos os seus aparelhos. O que você já fez neste vai junto."}</p>
      {modo !== "recuperar" && <button className="botao contorno" disabled={ocupado} onClick={() => { if (modo !== "criar" || concordo.current!.reportValidity()) void fazer((n) => n.entrarComGoogle(), seguir); }}>Continuar com o Google</button>}
      <form onSubmit={enviar}>
        <label className="campo">E-mail<input name="email" type="email" autoComplete="email" required maxLength={200} /></label>
        {modo !== "recuperar" && <label className="campo">Senha<input name="senha" type={ver ? "text" : "password"} required minLength={modo === "criar" ? MINIMO_DA_SENHA : undefined} maxLength={200} autoComplete={modo === "criar" ? "new-password" : "current-password"} aria-describedby={modo === "criar" ? "regra" : undefined} /></label>}
        {modo === "criar" && <p className="apoio" id="regra">Pelo menos {MINIMO_DA_SENHA} caracteres. Uma frase protege mais e é fácil de lembrar.</p>}
        {modo !== "recuperar" && <button type="button" className="botao" aria-pressed={ver} onClick={() => setVer(!ver)}>{ver ? "Esconder senha" : "Mostrar senha"}</button>}
        {modo === "criar" && <Concordo campo={concordo} />}
        <p role="alert" className="vermelho">{erro}</p>
        <p role="status">{aviso}</p>
        <button className="botao principal" disabled={ocupado}>{ocupado ? "Aguarde…" : botao}</button>
      </form>
      <div className="acoes-linha">
        {modo !== "criar" && <button className="botao" onClick={() => mudar("criar")}>Criar conta</button>}
        {modo !== "entrar" && <button className="botao" onClick={() => mudar("entrar")}>Já tenho conta</button>}
        {modo === "entrar" && <button className="botao" onClick={() => mudar("recuperar")}>Esqueci a senha</button>}
      </div>
    </div>
  );
}
