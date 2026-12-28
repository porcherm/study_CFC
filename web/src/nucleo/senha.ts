// shortcut: só os padrões mais óbvios, não as senhas já vazadas. Trocar por uma lista grande se houver invasão de contas.
const COMUM = /^(senha|mudar|teste|brasil|admin|contabil|contabilidade|password|passw0rd|qwerty|qwer|abcd?|flamengo|corinthians|palmeiras)[\W_]?\d*[\W_]?$|^1q2w3e4r/;
/** Tem o tamanho pedido, mas é fácil de adivinhar: palavra comum com número, repetição, sequência ou o próprio e-mail. */
export function senhaFraca(senha: string, email: string): boolean {
  const s = senha.toLowerCase(), dono = email.toLowerCase().split("@")[0];
  const repete = /^(.{1,7})\1+/.exec(s)?.[0].length ?? 0;
  if (new Set(s).size < 5 || repete * 2 >= s.length || COMUM.test(s)) return true;
  if (dono.length >= 4 && s.replaceAll(dono, "").length < 8) return true;
  return ["01234567890123456789", "abcdefghijklmnopqrstuvwxyz", "qwertyuiopasdfghjklzxcvbnm"].some((x) => x.includes(s) || [...x].reverse().join("").includes(s));
}
