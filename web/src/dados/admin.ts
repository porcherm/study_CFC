/** Conversa com scripts/admin.mjs, que só existe em `npm run dev`. */
export async function api<T>(rota: string, corpo?: object, aoReceber?: (trecho: string) => void): Promise<T> {
  const r = await fetch(`/admin/api/${rota}`, corpo && { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) });
  if (!r.headers.get("content-type")?.includes("json") && r.ok && aoReceber) {
    const leitor = r.body!.pipeThrough(new TextDecoderStream()).getReader();
    for (let p = await leitor.read(); !p.done; p = await leitor.read()) aoReceber(p.value);
    return undefined as T;
  }
  const v = await r.json();
  if (!r.ok) throw new Error(v.erro);
  return v;
}

/** Para onde vai o "Reportar problema": direto para a administração neste computador, por e-mail no site publicado. */
export const CONTATO: string = import.meta.env.VITE_CONTATO_EMAIL ?? "";
export const PODE_RELATAR = import.meta.env.DEV || !!CONTATO;
