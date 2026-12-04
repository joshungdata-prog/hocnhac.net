// Trình duyệt dùng DOMParser có sẵn; test Node dùng @xmldom/xmldom.
// Chỉ dùng childNodes/tagName/getAttribute để chạy được trên cả hai.

export type El = Element;

export function children(el: El | null | undefined, tag?: string): El[] {
  if (!el) return [];
  const out: El[] = [];
  const nodes = el.childNodes;
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i] as Node;
    if (n.nodeType === 1 && (!tag || (n as El).tagName === tag)) out.push(n as El);
  }
  return out;
}

export function child(el: El | null | undefined, tag: string): El | null {
  return children(el, tag)[0] ?? null;
}

/** Đi theo đường dẫn tag con, ví dụ path(note, "pitch", "step"). */
export function path(el: El | null | undefined, ...tags: string[]): El | null {
  let cur: El | null | undefined = el;
  for (const t of tags) {
    cur = child(cur, t);
    if (!cur) return null;
  }
  return cur ?? null;
}

export function text(el: El | null | undefined): string {
  return (el?.textContent ?? "").trim();
}

export function num(el: El | null | undefined, fallback = 0): number {
  const v = Number(text(el));
  return Number.isFinite(v) && text(el) !== "" ? v : fallback;
}

export function descendants(el: El | null | undefined, tag: string): El[] {
  if (!el) return [];
  return Array.from(el.getElementsByTagName(tag)) as El[];
}
