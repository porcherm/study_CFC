/** Fontes externas do material didático. Links internos usam o roteador. */
export function fonteWeb(valor: string): string | undefined {
  try {
    const url = new URL(valor);
    if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) return undefined;
    return url.href;
  } catch {
    return undefined;
  }
}
