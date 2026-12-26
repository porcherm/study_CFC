/**
 * Decisões de uma pessoa sobre as questões, em `dados/revisoes.json`: [{questao, campo, de, para, motivo, em}], da mais antiga à mais nova.
 * O arquivo da prova continua como a importação deixou. Se ela mudar o valor de partida, a decisão deixa de valer e é avisada.
 */
export const campoDe = (q, campo) => (campo === "gabarito" ? (q.anulada ? "ANULADA" : q.gabarito) : q[campo]);
export function mudarCampo(q, campo, valor, disciplinaDe) {
  if (campo === "gabarito") return { ...q, anulada: valor === "ANULADA", gabarito: valor === "ANULADA" ? null : valor };
  if (campo === "tema") return { ...q, tema: valor, disciplina: disciplinaDe[valor] };
  return { ...q, [campo]: valor };
}
export const disciplinasDosTemas = (arvore) =>
  Object.fromEntries(arvore.disciplinas.flatMap((d) => d.temas.flatMap((t) => (t.subtemas ?? [t]).map((f) => [f.slug, d.slug]))));

export function aplicarRevisoes(q, revisoes, disciplinaDe, ignoradas = []) {
  for (const r of revisoes) {
    if (r.questao !== q.id) continue;
    if (campoDe(q, r.campo) === r.de) q = mudarCampo(q, r.campo, r.para, disciplinaDe); else ignoradas.push(r);
  }
  return q;
}
