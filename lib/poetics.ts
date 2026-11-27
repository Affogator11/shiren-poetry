import type { Draft, Finding, Report } from "./types";
import rhymeData from "../data/rhymes.json" with { type: "json" };
export const books = rhymeData.books as unknown as {
  name: string;
  source: string;
  url: string;
  groups: Record<string, string>;
}[];
const index = books.map((book) => {
  const entries = new Map<string, string[]>();
  for (const [group, chars] of Object.entries(book.groups))
    for (const c of chars) {
      const g = entries.get(c) || [];
      g.push(group);
      entries.set(c, g);
    }
  return entries;
});
export const prosodySource = "依所选古韵书判断。多韵字按句意择音，未收字待考。";
export const tuneSources: Record<string, string> = {
  忆江南: "白居易《江南好》体",
  如梦令: "后唐庄宗《曾宴桃源深洞》体",
  长相思: "白居易《汴水流》体",
};
export const starts = [
  "仄起首句不入韵",
  "仄起首句入韵",
  "平起首句不入韵",
  "平起首句入韵",
];
export function tonalTemplate(form: string, style: number) {
  const phrases = ["仄仄平平仄", "平平仄仄平", "平平平仄仄", "仄仄仄平平"];
  const seven = form.startsWith("七");
  const pick = seven ? (style + 2) % 4 : style;
  const lineOrders = [
    [0, 1, 2, 3],
    [3, 1, 2, 3],
    [2, 3, 0, 1],
    [1, 3, 0, 1],
  ];
  const order = lineOrders[pick];
  const tail = pick < 2 ? lineOrders[0] : lineOrders[2];
  return [...order, ...(form.endsWith("律诗") ? tail : [])].map(
    (i) =>
      (seven ? (phrases[i].startsWith("平") ? "仄仄" : "平平") : "") +
      phrases[i],
  );
}
export const templates: Record<string, number[]> = {
  忆江南: [3, 5, 7, 7, 5],
  如梦令: [6, 6, 5, 6, 2, 2, 6],
  长相思: [3, 3, 7, 5, 3, 3, 7, 5],
};
export function meter(body: string, form: string, book = 0) {
  const phrases = body
    .split(/[，。！？；、,;!?\n]+/u)
    .map((x) => x.match(/\p{Script=Han}/gu)?.join("") || "")
    .filter(Boolean);
  const width = form.startsWith("五") ? 5 : form.startsWith("七") ? 7 : 0;
  const pattern =
    templates[form] ||
    (width
      ? (Array(form.endsWith("律诗") ? 8 : 4).fill(width) as number[])
      : []);
  return {
    pattern,
    phrases: phrases.map((s, i) => ({
      text: s,
      length: [...s].length,
      expected: pattern[i],
      chars: [...s].map((c) => ({ c, groups: index[book]?.get(c) || [] })),
    })),
  };
}
export function validFindings(
  body: string,
  items: unknown,
): items is Finding[] {
  const lines = body.split("\n");
  return (
    Array.isArray(items) &&
    items.length > 0 &&
    items.length <= 12 &&
    items.every(
      (f) =>
        f &&
        Number.isInteger(f.line) &&
        f.line > 0 &&
        typeof f.quote === "string" &&
        !!f.quote.trim() &&
        lines[f.line - 1]?.includes(f.quote) &&
        typeof f.comment === "string" &&
        f.comment.trim() &&
        typeof f.aspect === "string",
    )
  );
}
export function localReport(body: string): Report {
  const lines = body
    .split("\n")
    .map((quote, i) => ({ line: i + 1, quote }))
    .filter((x) => x.quote.trim());
  const first = lines[0],
    last = lines.at(-1)!;
  const findings: Finding[] = [
    {
      ...first,
      aspect: "起笔与节奏",
      comment:
        "首行共 " +
        [...first.quote.replace(/[\s\p{P}]/gu, "")].length +
        " 个字。读到第一次停顿时，留意最先进入视野的事物，这可以作为修订时保留的起点。",
    },
  ];
  if (first !== last)
    findings.push({
      ...last,
      aspect: "收束与留白",
      comment:
        "试读一遍省去末行的版本，再读完整稿。比较两次停顿带来的余味，决定要保留末句的交代，还是让前一行承担收束。",
    });
  return {
    source: "本地形式观察",
    findings,
    created: new Date().toISOString(),
  };
}
export function localCoach(
  d: Pick<Draft, "body" | "mode" | "goal" | "keep">,
  selection: string,
) {
  const line = selection || d.body.split("\n").find((s) => s.trim()) || "";
  const focus = line ? "「" + line + "」" : "开头";
  const goal = d.goal ? "围绕“" + d.goal + "”，" : "";
  const prompts = [
    goal + focus + "里，你最想让读者先听到哪一种声音？",
    goal +
      "试着把" +
      focus +
      "里最抽象的感受换成一个可看见的动作，读一遍再决定是否保留。",
    goal + "可以另起一行，让一个细小的动作承接" + focus + "。",
  ];
  return {
    comment:
      prompts[d.mode === "只问我问题" ? 0 : d.mode === "指出可改处" ? 1 : 2],
    candidate: d.mode === "给备选写法" ? "风停下来，窗纸还轻轻地响。" : "",
    source: "本地写作练习",
  };
}
