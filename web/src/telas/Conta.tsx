import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { Icone, Janela, Opcoes, useTitulo } from "../componentes/basicos.tsx";
import { Lembretes } from "../componentes/Lembretes.tsx";
import { trocarTema } from "../componentes/Moldura.tsx";
import { baixar } from "../dados/baralhos.ts";
import { ESTADO, nuvem, TEM_NUVEM, useConta } from "../dados/conta.ts";
import { meta } from "../dados/estudo.ts";
import { apagarTudo, copiaDeSeguranca, restaurar } from "../dados/guardado.ts";
import { chaveDia } from "../nucleo/dias.ts";

export function Conta() {
  useTitulo("Seus dados");
  const { questoes } = meta.usar(), { email, estado } = useConta(), arquivo = useRef<HTMLInputElement>(null);
  const [apagar, setApagar] = useState(false), [copia, setCopia] = useState<string | null>(null), [erro, setErro] = useState("");
  const guardar = () => baixar(`estudo-cfc-${chaveDia(Date.now())}.json`, copiaDeSeguranca(), "application/json");
  return (
    <>
      <h1>Seus dados</h1>
      <SuaConta />
      <h2>Meta do dia</h2>
      <Opcoes titulo="Questões por dia" nome="meta" valor={questoes} aoMudar={(n) => meta.mudar(() => ({ questoes: n }))} opcoes={[[5, "5"], [10, "10"], [20, "20"], [30, "30"], [50, "50"]]} />
      <Lembretes />
      <h2>Usar sem internet</h2>
      <Guardado />
      <h2>Aparência</h2>
      <button className="botao contorno" onClick={trocarTema}><Icone nome="tema" />Trocar tema</button>
      <h2>Cópia de segurança</h2>
      <p className="apoio">Um arquivo com respostas, cartões, anotações e plano. Serve também para levar tudo a outro aparelho.</p>
      <div className="acoes-linha">
        <button className="botao contorno" onClick={guardar}>Baixar cópia</button>
        <button className="botao contorno" onClick={() => arquivo.current!.click()}>Restaurar cópia</button>
      </div>
      <input ref={arquivo} className="so-leitor" type="file" tabIndex={-1} aria-label="Arquivo da cópia" accept=".json,application/json" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ""; setErro(""); if (f) setCopia(await f.text()); }} />
      <p role="alert" className="vermelho">{erro}</p>
      <h2>Apagar tudo</h2>
      <p className="apoio">Remove deste aparelho as respostas, os cartões, as anotações e o plano.{email && " Como você está na conta, some também da nuvem e dos outros aparelhos."}</p>
      <div className="acoes-linha"><button className="botao contorno" onClick={() => setApagar(true)}>Apagar meus dados</button></div>
      <Janela titulo="Apagar tudo?" descricao="Não dá para desfazer. Se quiser guardar algo, baixe a cópia antes." aberta={apagar} aoFechar={() => setApagar(false)}>
        <div className="acoes-linha">
          <button className="botao principal" onClick={() => { 
            apagarTudo();
            // Fora da conta, o aparelho fica livre para outra pessoa entrar. Dentro dela, a marca leva a exclusão até a nuvem.
            if (estado === "fora") localStorage.removeItem(ESTADO);
            location.assign("/inicio");
          }}>Apagar tudo</button>
          <button className="botao contorno" onClick={guardar}>Baixar cópia</button>
        </div>
      </Janela>
      <Janela titulo="Trocar pelos dados da cópia?" descricao="O que está neste aparelho agora será substituído pelo que há no arquivo." aberta={copia !== null} aoFechar={() => setCopia(null)}>
        <div className="acoes-linha">
          <button className="botao principal" onClick={() => {
            try { restaurar(copia!); location.assign("/inicio"); }
            catch { setErro("Esse arquivo não é uma cópia deste site ou está incompleto. Nada foi mudado."); setCopia(null); }
          }}>Restaurar</button>
          <button className="botao contorno" onClick={() => setCopia(null)}>Cancelar</button>
        </div>
      </Janela>
    </>
  );
}

const hora = (em: number) => new Date(em).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
function SuaConta() {
  const c = useConta(), [erro, setErro] = useState(""), [excluir, setExcluir] = useState(false), [ocupado, setOcupado] = useState(false), [trocar, setTrocar] = useState(false), [recado, setRecado] = useState("");
  const fazer = async (acao: (n: Awaited<ReturnType<typeof nuvem>>) => Promise<unknown>, depois?: () => void) => {
    setErro(""); setRecado(""); setOcupado(true);
    try { const n = await nuvem(); try { await acao(n); depois?.(); } catch (e) { setErro(n.explicar(e)); } } catch { setErro("Confira a internet e tente de novo."); }
    setOcupado(false);
  };
  if (c.estado === "abrindo") return <p role="status">Abrindo sua conta…</p>;
  if (!c.email) return (
    <>
      <p>Tudo o que você faz fica neste aparelho e neste navegador. Se você limpar os dados do navegador, perde o histórico.</p>
      {c.motivo && <p role="alert" className="vermelho">{c.motivo}</p>}
      {TEM_NUVEM && <><p>Para estudar, entre na sua conta ou crie uma gratuita. O que já está aqui vai junto.</p><div className="acoes-linha"><Link className="botao principal" to="/entrar" state={{ de: "/conta" }}>Entrar ou criar conta</Link></div></>}
    </>
  );
  return (
    <>
      <p>Você está na conta <b>{c.email}</b>.</p>
      <p role="status">{c.estado === "enviando" ? "Sincronizando…" : c.estado === "erro" ? c.motivo : c.em ? `Progresso sincronizado às ${hora(c.em)}.` : ""}</p>
      {c.confirmado === false && <p className="faixa"><span>Seu e-mail ainda não foi confirmado. Sem isso, um endereço digitado errado impede recuperar a senha. <button className="botao" disabled={ocupado} onClick={() => void fazer((n) => n.confirmarEmail(), () => setRecado("Enviamos o link. Olhe também o spam. Depois de abrir, recarregue esta página."))}>Enviar link de confirmação</button></span></p>}
      <div className="acoes-linha">
        <button className="botao contorno" disabled={ocupado || c.estado === "enviando"} onClick={() => void fazer((n) => n.sincronizar())}>Sincronizar agora</button>
        <button className="botao contorno" disabled={ocupado} onClick={() => void fazer((n) => n.sair(), () => location.assign("/"))}>Sair</button>
        {c.comSenha && <button className="botao" disabled={ocupado} onClick={() => void fazer((n) => n.recuperar(c.email!), () => setRecado("Enviamos ao seu e-mail o link para criar outra senha. Ao trocar, os outros aparelhos pedem para entrar de novo."))}>Trocar senha</button>}
        {c.comSenha && <button className="botao" onClick={() => { setErro(""); setTrocar(true); }}>Trocar e-mail</button>}
        <button className="botao" onClick={() => { setErro(""); setExcluir(true); }}>Excluir conta</button>
      </div>
      <p className="apoio">Ao sair, seus dados são tirados deste aparelho e continuam na conta.</p>
      <p role="status">{recado}</p>
      <Janela titulo="Trocar o e-mail" descricao="Enviamos um link ao novo endereço. A troca só vale depois que você o abrir, e o site pede para entrar de novo." aberta={trocar} aoFechar={() => setTrocar(false)}>
        <form onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); void fazer((n) => n.trocarEmail(String(f.get("novo")).trim(), String(f.get("senha"))), () => { setTrocar(false); setRecado("Enviamos o link ao novo endereço. Olhe também o spam."); }); }}>
          <label className="campo">Novo e-mail<input name="novo" type="email" autoComplete="email" required maxLength={200} /></label>
          <label className="campo">Sua senha, para confirmar<input name="senha" type="password" autoComplete="current-password" required /></label>
          <p role="alert" className="vermelho">{erro}</p>
          <div className="acoes-linha"><button className="botao principal" disabled={ocupado}>Enviar link</button><button type="button" className="botao contorno" onClick={() => setTrocar(false)}>Cancelar</button></div>
        </form>
      </Janela>
      {!excluir && !trocar && <p role="alert" className="vermelho">{erro}</p>}
      <Janela titulo="Excluir a conta?" descricao="Apaga a conta e o progresso guardado na nuvem. Não dá para desfazer. O que está neste aparelho continua aqui." aberta={excluir} aoFechar={() => setExcluir(false)}>
        <form onSubmit={(e) => { e.preventDefault(); const senha = String(new FormData(e.currentTarget).get("senha") ?? ""); void fazer((n) => n.excluirConta(senha), () => setExcluir(false)); }}>
          {c.comSenha ? <label className="campo">Sua senha, para confirmar<input name="senha" type="password" autoComplete="current-password" required /></label> : <p>O Google vai pedir que você confirme a conta.</p>}
          <p role="alert" className="vermelho">{erro}</p>
          <div className="acoes-linha"><button className="botao principal" disabled={ocupado}>Excluir conta</button><button type="button" className="botao contorno" onClick={() => setExcluir(false)}>Cancelar</button></div>
        </form>
      </Janela>
    </>
  );
}

function Guardado() {
  const [pronto, setPronto] = useState(false);
  useEffect(() => { let vivo = true; void navigator.serviceWorker?.ready.then(() => vivo && setPronto(true)); return () => { vivo = false; }; }, []);
  return (
    <>
      <p role="status">{pronto ? "Pronto: o site já está guardado neste aparelho." : "O site ainda não está guardado. Deixe esta página aberta, com internet, por alguns instantes."}</p>
      <p className="apoio">Provas, simulados, aulas e cartões funcionam sem conexão. Só a imagem de "Ver original" e os links externos precisam de internet.</p>
    </>
  );
}
