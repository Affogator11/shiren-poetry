import type { Shelf, Draft, Clip } from "./types";
const same = (a: unknown, b: unknown) =>
  JSON.stringify(a) === JSON.stringify(b);
export function mergeShelf(base: Shelf, local: Shelf, remote: Shelf): Shelf {
  function merge<T extends Draft | Clip>(
    start: T[],
    ours: T[],
    theirs: T[],
  ): T[] {
    const result: T[] = [];
    const b = new Map(start.map((x) => [x.id, x])),
      l = new Map(ours.map((x) => [x.id, x])),
      r = new Map(theirs.map((x) => [x.id, x]));
    for (const id of new Set([...l.keys(), ...r.keys()])) {
      const before = b.get(id),
        a = l.get(id),
        c = r.get(id);
      if (same(a, c) || same(c, before)) {
        if (a) result.push(a);
      } else if (same(a, before)) {
        if (c) result.push(c);
      } else {
        if (c) result.push(c);
        if (a)
          result.push({
            ...a,
            id: crypto.randomUUID(),
            ...("body" in a ? { title: a.title + "（设备副本）" } : {}),
          });
      }
    }
    return result;
  }
  return {
    drafts: merge(base.drafts, local.drafts, remote.drafts),
    clips: merge(base.clips, local.clips, remote.clips),
    history: [...new Set([...local.history, ...remote.history])].slice(0, 120),
    preferred:
      local.preferred === base.preferred ? remote.preferred : local.preferred,
  };
}
