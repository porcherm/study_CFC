import { fonteWeb } from "../nucleo/links.ts";
import { Link } from "react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useTitulo } from "../componentes/basicos.tsx";
import { consultaCarteirinha, dataBR } from "../dados/conteudo.ts";
import { carteirinha } from "../dados/estudo.ts";

export function Carteirinha() {
  useTitulo("Do exame à carteirinha");
  const { grupos, crcs, fontes, consultado_em } = useSuspenseQuery(consultaCarteirinha).data, { feitos, uf } = carteirinha.usar();
  const passos = grupos.flatMap((g) => g.passos), prontos = passos.filter((p) => feitos.includes(p.id)).length, crc = crcs.find(([s]) => s === uf);
  const marcar = (id: string) => carteirinha.mudar((c) => ({ ...c, feitos: c.feitos.includes(id) ? c.feitos.filter((x) => x !== id) : [...c.feitos, id] }));
  return (
    <>
      <p><Link to="/estudar">Estudar</Link></p>
      <h1>Do exame à carteirinha</h1>
      <p>O que fazer depois da aprovação para pedir o registro de contador. As informações são de {dataBR(consultado_em)}: confirme no site do seu CRC antes de pagar ou enviar.</p>
      <label className="campo">Seu estado
        <select value={uf} onChange={(e) => carteirinha.mudar((c) => ({ ...c, uf: e.target.value }))}><option value="">Escolha</option>{crcs.map(([s, nome]) => <option key={s} value={s}>{nome}</option>)}</select>
      </label>
      {crc && <p className="contador"><a href={fonteWeb(crc[2])}>Site do CRC-{crc[0]}</a></p>}
      <p role="status" className="contador apoio">{prontos} de {passos.length} passos feitos</p>
      {grupos.map((g) => (
        <fieldset key={g.nome} className="escolhas">
          <legend>{g.nome}</legend>
          {g.passos.map((p) => (
            <div key={p.id} className="passo">
              <label><input type="checkbox" checked={feitos.includes(p.id)} onChange={() => marcar(p.id)} /><span><b>{p.titulo}</b>{p.texto && <span className="apoio">{p.texto}</span>}</span></label>
              {p.url && <p className="apoio recuo"><a href={fonteWeb(p.url)}>{p.link}</a></p>}
            </div>
          ))}
        </fieldset>
      ))}
      <h2>Fontes</h2>
      <ul className="lista">{fontes.map((f) => <li key={f.url}><a href={fonteWeb(f.url)}>{f.nome}</a></li>)}</ul>
    </>
  );
}
