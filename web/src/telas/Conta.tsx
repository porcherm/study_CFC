import { useEffect, useRef, useState } from "react";
import { Icone, Janela, Opcoes, useTitulo } from "../componentes/basicos.tsx";
import { Lembretes } from "../componentes/Lembretes.tsx";
import { trocarTema } from "../componentes/Moldura.tsx";
import { baixar } from "../dados/baralhos.ts";
import { meta } from "../dados/estudo.ts";
import { apagarTudo, copiaDeSeguranca, restaurar } from "../dados/guardado.ts";
import { chaveDia } from "../nucleo/dias.ts";

export function Conta() {
  useTitulo("Seus dados");
  const { questoes } = meta.usar(), arquivo = useRef<HTMLInputElement>(null);
  const [apagar, setApagar] = useState(false), [copia, setCopia] = useState<string | null>(null), [erro, setErro] = useState("");
  const guardar = () => baixar(`estudo-cfc-${chaveDia(Date.now())}.json`, copiaDeSeguranca(), "application/json");
  return (
    <>
      <h1>Seus dados</h1>
      <p>Tudo o que você faz fica só neste aparelho e neste navegador. Não há cadastro. Se você limpar os dados do navegador, perde o histórico: guarde uma cópia de vez em quando.</p>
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
      <p className="apoio">Remove deste aparelho as respostas, os cartões, as anotações e o plano.</p>
      <div className="acoes-linha"><button className="botao contorno" onClick={() => setApagar(true)}>Apagar meus dados</button></div>
      <Janela titulo="Apagar tudo?" descricao="Não dá para desfazer. Se quiser guardar algo, baixe a cópia antes." aberta={apagar} aoFechar={() => setApagar(false)}>
        <div className="acoes-linha">
          <button className="botao principal" onClick={() => { apagarTudo(); location.assign("/inicio"); }}>Apagar tudo</button>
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

function Guardado() {
  const [pronto, setPronto] = useState(false);
  useEffect(() => { let vivo = true; void navigator.serviceWorker?.ready.then(() => vivo && setPronto(true)); return () => { vivo = false; }; }, []);
  return (
    <>
      <p role="status">{pronto ? "Pronto: o site já está guardado neste aparelho." : "O site ainda não está guardado. Deixe esta página aberta, com internet, por alguns instantes."}</p>
      <p className="apoio">Provas, simulados, aulas e cartões funcionam sem conexão. Só a imagem de "Ver original" e os links externos precisam de internet. Para abrir como aplicativo, escolha "Instalar" ou "Adicionar à tela inicial" no menu do navegador.</p>
    </>
  );
}
