/** Senha comprida, mas fácil de adivinhar: repetição, sequência ou o próprio e-mail. */
export function senhaFraca(senha: string, email: string): boolean {
  const s = senha.toLowerCase(), dono = email.toLowerCase().split("@")[0];
  if (new Set(s).size < 5 || /^(.{1,7})\1+.{0,7}$/.test(s)) return true;
  if (dono.length >= 4 && s.replaceAll(dono, "").length < 8) return true;
  return ["01234567890123456789", "abcdefghijklmnopqrstuvwxyz", "qwertyuiopasdfghjklzxcvbnm"].some((x) => x.includes(s) || [...x].reverse().join("").includes(s));
}
