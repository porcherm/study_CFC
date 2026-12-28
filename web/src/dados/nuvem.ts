/** Conta e progresso na nuvem. O aparelho manda: tudo funciona sem isto, e a nuvem junta o que cada aparelho fez. */
import { initializeApp } from "firebase/app";
import {
  browserLocalPersistence, browserPopupRedirectResolver, connectAuthEmulator, createUserWithEmailAndPassword, deleteUser, EmailAuthProvider, GoogleAuthProvider,
  indexedDBLocalPersistence, initializeAuth, onAuthStateChanged, reauthenticateWithCredential, reauthenticateWithPopup, sendEmailVerification,
  sendPasswordResetEmail, signInWithEmailAndPassword, signInWithPopup, signOut, verifyBeforeUpdateEmail, type User,
} from "firebase/auth";
import {
  collection, connectFirestoreEmulator, deleteDoc, doc, getDocs, getFirestore, orderBy, query, runTransaction, serverTimestamp, startAfter, Timestamp,
} from "firebase/firestore/lite";
import { marca, unir } from "../nucleo/unir.ts";
import { definir, ESTADO, MINIMO_DA_SENHA } from "./conta.ts";
import { apagarTudo, lerGuardado } from "./guardado.ts";

const app = initializeApp(JSON.parse(import.meta.env.VITE_FIREBASE_CONFIG));
const auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] }), banco = getFirestore(app);
auth.languageCode = "pt-BR";
if (import.meta.env.VITE_NUVEM_LOCAL) {
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  connectFirestoreEmulator(banco, "127.0.0.1", 8088);
}

interface Estado { uid: string; cursor: [number, number] | null; base: Record<string, string> }
const NOSSA = /^(sessao|estudo):[A-Za-z0-9-]{1,60}$/, LIMITE = 900_000;
const pasta = (uid: string) => collection(banco, "usuarios", uid, "dados");

function escrever(k: string, v: string | null) {
  if (localStorage.getItem(k) === v) return;
  if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v);
  // As telas já ouvem mudanças vindas de outra aba.
  window.dispatchEvent(new StorageEvent("storage", { key: k }));
}

async function trocar(u: User) {
  const e = lerGuardado<Estado>(ESTADO) ?? { uid: u.uid, cursor: null, base: {} };
  if (e.uid !== u.uid) throw new Error("outra-conta");
  const guardar = (k: string, v: string | null) => { const m = marca(k, v); if (m === null) delete e.base[k]; else e.base[k] = m; };
  const salvarEstado = () => localStorage.setItem(ESTADO, JSON.stringify(e));
  const base = (k: string) => e.base[k] ?? null;
  salvarEstado();

  // Só lê o que mudou desde a última vez: a cota gratuita conta cada documento lido.
  const novos = await getDocs(query(pasta(u.uid), orderBy("em"), ...(e.cursor ? [startAfter(new Timestamp(...e.cursor))] : [])));
  for (const d of novos.docs) {
    const { valor, em } = d.data() as { valor: string | null; em: Timestamp };
    if (NOSSA.test(d.id)) { escrever(d.id, unir(d.id, base(d.id), localStorage.getItem(d.id), valor)); guardar(d.id, valor); }
    e.cursor = [em.seconds, em.nanoseconds];
  }
  salvarEstado();

  const chaves = new Set([...Object.keys(localStorage), ...Object.keys(e.base)].filter((k) => NOSSA.test(k)));
  const mudaram = [...chaves].filter((k) => marca(k, localStorage.getItem(k)) !== base(k));
  // shortcut: um dado acima de 900 mil caracteres não cabe em um documento e fica só no aparelho. Dividir em partes se alguém chegar lá.
  const cabem = mudaram.filter((k) => (localStorage.getItem(k)?.length ?? 0) <= LIMITE);
  for (let i = 0; i < cabem.length; i += 40) {
    const parte = cabem.slice(i, i + 40).map((k) => [k, localStorage.getItem(k)] as const);
    const unidos = await runTransaction(banco, async (t) => {
      const la = await Promise.all(parte.map(([k]) => t.get(doc(pasta(u.uid), k))));
      const saida = parte.map(([k, v], n) => [k, v, la[n].exists() ? unir(k, base(k), v, la[n].data()!.valor) : v] as const);
      for (const [k, , v] of saida) t.set(doc(pasta(u.uid), k), { valor: v, em: serverTimestamp() });
      return saida;
    });
    // A pessoa pode ter respondido algo durante o envio: o que veio depois continua valendo e vai na próxima.
    for (const [k, foto, unido] of unidos) { escrever(k, unir(k, marca(k, foto), localStorage.getItem(k), unido)); guardar(k, unido); }
    salvarEstado();
  }
  return mudaram.length === cabem.length;
}

let espera: ReturnType<typeof setTimeout> | undefined;
const agendar = (ms: number) => { clearTimeout(espera); espera = setTimeout(() => void sincronizar(), ms); };

/** Uma aba por vez. Devolve se deu certo. */
export async function sincronizar(): Promise<boolean> {
  clearTimeout(espera); espera = undefined;
  const u = auth.currentUser;
  if (!u) return false;
  if (!navigator.onLine) { definir({ estado: "erro", motivo: "Sem internet. O envio continua quando a conexão voltar." }); return false; }
  definir({ estado: "enviando" });
  try {
    const tudo = await navigator.locks.request("nuvem", () => trocar(u));
    definir(tudo ? { estado: "em_dia", em: Date.now(), motivo: undefined } : { estado: "erro", motivo: "Uma parte passou do tamanho aceito e ficou só neste aparelho. Baixe uma cópia de segurança." });
    return tudo;
  } catch (erro) {
    console.error("sincronização:", erro);
    definir({ estado: "erro", motivo: (erro as Error).message === "outra-conta" ? OUTRA : "Não foi possível sincronizar agora. Tudo continua salvo neste aparelho." });
    return false;
  }
}
const OUTRA = "Este aparelho guarda dados de outra conta. Entre com ela, ou baixe uma cópia e apague os dados daqui antes de trocar.";

onAuthStateChanged(auth, (u) => {
  // Antes de sincronizar: quem recarrega a página logo depois de entrar continua dentro.
  if (u && !lerGuardado<Estado>(ESTADO)) localStorage.setItem(ESTADO, JSON.stringify({ uid: u.uid, cursor: null, base: {} } satisfies Estado));
  definir(u ? { email: u.email, confirmado: u.emailVerified, comSenha: u.providerData.some((p) => p.providerId === "password") } : { email: null, estado: "fora", motivo: undefined });
  if (u) void sincronizar();
});
let ultima = Date.now();
window.addEventListener("gravou", () => { if (auth.currentUser && !espera) agendar(30_000); });
window.addEventListener("online", () => void sincronizar());
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden" ? espera : Date.now() - ultima > 300_000) { ultima = Date.now(); void sincronizar(); }
});

async function entrou(u: User) {
  const antes = lerGuardado<Estado>(ESTADO);
  if (antes && antes.uid !== u.uid) { await signOut(auth); throw new Error(OUTRA); }
}
export const entrar = async (email: string, senha: string) => entrou((await signInWithEmailAndPassword(auth, email, senha)).user);
export const entrarComGoogle = async () => entrou((await signInWithPopup(auth, new GoogleAuthProvider(), browserPopupRedirectResolver)).user);
export async function criar(email: string, senha: string) {
  if (lerGuardado<Estado>(ESTADO)) throw new Error(OUTRA);
  const { user } = await createUserWithEmailAndPassword(auth, email, senha);
  await entrou(user);
  void confirmarEmail().catch(() => console.warn("Não foi possível enviar a confirmação."));
}
// Evita duplicar pedidos na mesma aba sem guardar endereços em disco.
// Cotas e validação dos links continuam sob responsabilidade do Firebase.
const envios = new Map<string, number>();
async function enviarUmaVez(chave: string, enviar: () => Promise<void>) {
  const agora = Date.now();
  for (const [k, vence] of envios) if (vence <= agora) envios.delete(k);
  if (envios.has(chave)) throw new Error("Aguarde um minuto antes de solicitar outro link. Confira também o spam.");
  envios.set(chave, agora + 60_000);
  try { await enviar(); }
  catch (erro) {
    if ((erro as { code?: string }).code !== "auth/too-many-requests") envios.delete(chave);
    throw erro;
  }
}
export const confirmarEmail = () => {
  const usuario = auth.currentUser!;
  return enviarUmaVez("confirmar:" + usuario.uid, () => sendEmailVerification(usuario));
};
/** O e-mail só muda depois que a pessoa abre o link enviado ao novo endereço. */
export async function trocarEmail(novo: string, senha: string) {
  const u = auth.currentUser!;
  await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email!, senha));
  await verifyBeforeUpdateEmail(u, novo);
}
export const recuperar = (email: string) => enviarUmaVez("recuperar:" + email.trim().toLowerCase(), async () => {
  try { await sendPasswordResetEmail(auth, email.trim()); }
  catch (erro) {
    if ((erro as { code?: string }).code !== "auth/user-not-found") throw erro;
  }
});

/** Só tira os dados do aparelho depois de confirmar que estão na nuvem: outra pessoa pode usar o mesmo navegador. */
export async function sair() {
  if (!(await sincronizar())) throw new Error("Não deu para enviar tudo, então você continua na conta. Confira a internet e tente de novo.");
  apagarTudo(); localStorage.removeItem(ESTADO);
  await signOut(auth);
}
/** Confirma quem é, apaga o progresso da nuvem e depois a conta. O que está no aparelho fica. */
export async function excluirConta(senha: string) {
  const u = auth.currentUser!;
  if (senha) await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email!, senha));
  else await reauthenticateWithPopup(u, new GoogleAuthProvider(), browserPopupRedirectResolver);
  await navigator.locks.request("nuvem", async () => {
    clearTimeout(espera);
    await Promise.all((await getDocs(pasta(u.uid))).docs.map((d) => deleteDoc(d.ref)));
    await deleteUser(u);
    localStorage.removeItem(ESTADO);
  });
}

const SENHA_CURTA = `Use uma senha com pelo menos ${MINIMO_DA_SENHA} caracteres.`;
const ERROS: Record<string, string> = {
  "auth/invalid-credential": "E-mail ou senha não conferem.", "auth/wrong-password": "E-mail ou senha não conferem.", "auth/user-not-found": "E-mail ou senha não conferem.",
  "auth/email-already-in-use": "Não foi possível criar a conta. Confira os dados ou use a recuperação de senha.",
  "auth/invalid-email": "Confira o e-mail digitado.", "auth/weak-password": SENHA_CURTA, "auth/password-does-not-meet-requirements": SENHA_CURTA,
  "auth/too-many-requests": "Muitas tentativas. Espere alguns minutos.", "auth/network-request-failed": "Sem conexão com o serviço de contas. Tente de novo.",
  "auth/popup-blocked": "O navegador bloqueou a janela do Google. Libere as janelas deste site e tente de novo.",
  "auth/popup-closed-by-user": "", "auth/cancelled-popup-request": "",
};
export const explicar = (e: unknown) => { const { code, message } = e as { code?: string; message: string }; return code ? ERROS[code] ?? "Não foi possível concluir. Tente de novo." : message; };
