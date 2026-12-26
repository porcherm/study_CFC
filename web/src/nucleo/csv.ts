/** CSV do Anki: separador ponto e vírgula, aspas dobradas e cabeçalho com "#". */
export interface LinhaCsv { frente: string; verso: string; baralho: string }

const campo = (t: string) => (/[;"\n\r]/.test(t) || t.startsWith("#") ? `"${t.replaceAll('"', '""')}"` : t);
export const paraCsv = (linhas: readonly LinhaCsv[]) =>
  ["#separator:Semicolon", "#html:false", "#deck column:3", ...linhas.map((l) => [l.frente, l.verso, l.baralho].map(campo).join(";"))].join("\n") + "\n";

const NOMES: Record<string, string> = { semicolon: ";", comma: ",", tab: "\t", pipe: "|" };

/** Aceita o arquivo do Anki e CSV comum. Sem indicação, adivinha o separador pela primeira linha. */
export function lerCsv(texto: string): LinhaCsv[] {
  let t = texto.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n"), separador = "", colBaralho = 2;
  while (t.startsWith("#")) {
    const fim = t.indexOf("\n"), linha = fim < 0 ? t : t.slice(0, fim);
    const sep = /^#separator:(.+)$/i.exec(linha)?.[1].trim(), col = /^#deck column:(\d+)$/i.exec(linha)?.[1];
    if (sep) separador = NOMES[sep.toLowerCase()] ?? sep[0];
    if (col) colBaralho = Number(col) - 1;
    t = fim < 0 ? "" : t.slice(fim + 1);
  }
  separador ||= ["\t", ";", ","].find((s) => t.split("\n", 1)[0].includes(s)) ?? ";";
  const linhas: string[][] = [];
  let atual: string[] = [], c = "", aspas = false;
  const fecha = () => { atual.push(c); c = ""; };
  const fechaLinha = () => { fecha(); if (atual.some((x) => x.trim())) linhas.push(atual); atual = []; };
  for (let i = 0; i < t.length; i++) {
    const x = t[i];
    if (aspas) { if (x !== '"') c += x; else if (t[i + 1] === '"') { c += x; i++; } else aspas = false; }
    else if (x === '"' && !c) aspas = true;
    else if (x === separador) fecha();
    else if (x === "\n") fechaLinha();
    else c += x;
  }
  fechaLinha();
  return linhas.filter((l) => l[0]?.trim() && l[1]?.trim())
    .map((l) => ({ frente: l[0].trim(), verso: l[1].trim(), baralho: l[colBaralho]?.trim() || "Importados" }));
}
