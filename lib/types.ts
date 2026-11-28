export type Edition = {
  id: string;
  label: string;
  text: string;
  translator?: string;
  source: string;
  url: string;
  rights: string;
  notes?: string;
};
export type Poem = {
  id: string;
  title: string;
  author: string;
  era: string;
  region: string;
  language: string;
  genre: string;
  theme: string;
  versions: Edition[];
};
export type Clip = {
  id: string;
  poemId: string;
  edition: string;
  title: string;
  author: string;
  lines: number[];
  text: string;
  list: string;
  note: string;
  tags: string;
  created: string;
};
export type Finding = {
  line: number;
  quote: string;
  aspect: string;
  comment: string;
};
export type Report = {
  source: string;
  findings: Finding[];
  created: string;
  references?: {
    id: string;
    title: string;
    author: string;
    edition: string;
    source: string;
    url: string;
    quote: string;
  }[];
};
export type Revision = {
  id: string;
  date: string;
  title: string;
  body: string;
  form: string;
  report?: Report;
};
export type Draft = {
  id: string;
  title: string;
  body: string;
  form: string;
  book: string;
  author: string;
  created?: string;
  updated: string;
  deleted: boolean;
  refs: Clip[];
  exercise?: { id: string; category: string; title: string; prompt: string };
  revisions: Revision[];
  goal: string;
  keep: string;
  mode: string;
  allow: string[];
  rhymeSystem?: number;
  toneStyle?: number;
  readings?: Record<string, string>;
};
export type Shelf = {
  drafts: Draft[];
  clips: Clip[];
  history: string[];
  preferred: string;
};
export const emptyShelf = (): Shelf => ({
  drafts: [],
  clips: [],
  history: [],
  preferred: "现代诗",
});
export const modes = ["只问我问题", "指出可改处", "给备选写法"];
export const forms = [
  "现代诗",
  "自由写作",
  "五言绝句",
  "七言绝句",
  "五言律诗",
  "七言律诗",
  "如梦令",
  "忆江南",
  "长相思",
];
