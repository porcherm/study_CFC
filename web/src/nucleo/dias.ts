/** Dias de calendário no fuso de quem estuda, no formato AAAA-MM-DD. */
export const chaveDia = (t: number | Date): string => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const partes = (dia: string) => dia.split("-").map(Number) as [number, number, number];
/** Meio-dia evita erro em mudança de horário de verão. */
export const comoData = (dia: string) => { const [a, m, d] = partes(dia); return new Date(a, m - 1, d, 12); };
export const somarDias = (dia: string, n: number): string => { const [a, m, d] = partes(dia); return chaveDia(new Date(a, m - 1, d + n, 12)); };
/** Segunda-feira da semana do dia. */
export const segundaDe = (dia: string) => somarDias(dia, -((comoData(dia).getDay() + 6) % 7));
export const diasEntre = (de: string, ate: string): number => {
  const u = (x: string) => { const [a, m, d] = partes(x); return Date.UTC(a, m - 1, d); };
  return Math.round((u(ate) - u(de)) / 86_400_000);
};
