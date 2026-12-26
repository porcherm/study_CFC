/** Guarda o site inteiro no aparelho para funcionar sem internet. A lista de arquivos é escrita na publicação (vite.config.ts). */
const LISTA = __LISTA__;
const chave = (p) => `${p}?v=${LISTA[p]}`;
const abrir = () => caches.open("estudo");

self.addEventListener("install", (e) => e.waitUntil((async () => {
  const cache = await abrir(), tem = new Set((await cache.keys()).map((r) => r.url.slice(self.location.origin.length)));
  // Só baixa o que mudou. Se a rede cair no meio, a próxima tentativa continua de onde parou.
  const faltam = Object.keys(LISTA).filter((p) => !tem.has(chave(p)));
  await Promise.all(Array.from({ length: 6 }, async () => {
    for (let p; (p = faltam.pop());) {
      const r = await fetch(p, { cache: "no-cache" });
      if (!r.ok || r.redirected) throw new Error(`${p}: ${r.status}`);
      await cache.put(chave(p), r);
    }
  }));
})()));

// Só assume quando as abas da versão anterior fecham: uma tela aberta nunca mistura duas versões.
self.addEventListener("activate", (e) => e.waitUntil((async () => {
  const cache = await abrir(), atuais = new Set(Object.keys(LISTA).map(chave));
  for (const r of await cache.keys()) if (!atuais.has(r.url.slice(self.location.origin.length))) await cache.delete(r);
  await self.clients.claim();
})()));

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== self.location.origin) return;
  const p = url.pathname in LISTA ? url.pathname : e.request.mode === "navigate" ? "/" : null;
  if (p) e.respondWith(abrir().then((c) => c.match(chave(p))).then((r) => r ?? fetch(e.request)));
});
