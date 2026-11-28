import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  localCoach,
  localReport,
  meter,
  validFindings,
} from "../lib/poetics.ts";
import { mergeShelf } from "../lib/merge.ts";
import { emptyShelf } from "../lib/types.ts";
import type { Draft, Poem } from "../lib/types.ts";
test("每个诗本可独立定位并具有使用依据", () => {
  const p: Poem[] = ["seed", "anthologies-v2"].flatMap(file =>
    JSON.parse(readFileSync("data/" + file + ".json", "utf8")),
  );
  assert.equal(new Set(p.map(w => w.id)).size, p.length);
  const sonnets = p.filter(w => w.author === "威廉·莎士比亚");
  assert.deepEqual(new Set(sonnets.map(w => w.title)),
    new Set(Array.from({length:154}, (_, i) => "Sonnet " + (i+1))));
  assert.equal(p.filter(w => w.genre === "诗经").length, 305);
  const ids = p.flatMap((w) => w.versions.map((v) => v.id));
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(
    p.every((w) => w.versions.every((v) => v.source && v.rights && v.url)),
  );
  assert.ok(p.some((w) => w.versions.filter((v) => v.translator).length >= 2));
});
test("保留末句，只提问", () => {
  const d = {
    body: "渡船靠岸\n我把伞收好",
    mode: "只问我问题",
    goal: "克制的告别",
    keep: "我把伞收好",
  };
  const a = localCoach(d, "渡船靠岸");
  assert.match(a.comment, /渡船靠岸/);
  assert.match(a.comment, /？$/);
  assert.equal(a.candidate, "");
  assert.ok(d.body.endsWith(d.keep));
  assert.equal(localCoach({ ...d, mode: "指出可改处" }, "").candidate, "");
  assert.ok(localCoach({ ...d, mode: "给备选写法" }, "").candidate);
});
test("逐行引句校验含空行", () => {
  const body = "灯在水里\n\n岸边空了";
  const r = localReport(body);
  assert.ok(validFindings(body, r.findings));
  assert.equal(r.findings[1].line, 3);
  assert.ok(!validFindings(body, [{ ...r.findings[0], line: 2 }]));
  assert.ok(!validFindings(body, [{ ...r.findings[0], quote: "水里的灯" }]));
});
test("词牌与多音待考", () => {
  const b = "江南好，风景旧曾谙。日出江花红胜火，春来江水绿如蓝。能不忆江南。";
  const m = meter(b, "忆江南");
  assert.deepEqual(
    m.phrases.map((p) => p.length),
    m.pattern,
  );
  assert.equal(meter("思", "五言绝句").phrases[0].chars[0].groups.length, 2);
  assert.deepEqual(meter(b, "现代诗").pattern, []);
});
test("两个设备改同一首保留两个版本；独立记录合并", () => {
  const d = { id: "id", body: "初稿", title: "月" } as Draft;
  const b = { ...emptyShelf(), drafts: [d] };
  const a = { ...b, drafts: [{ ...d, body: "甲稿" }] },
    c = { ...b, drafts: [{ ...d, body: "乙稿" }] };
  const merged = mergeShelf(b, a, c);
  assert.deepEqual(
    merged.drafts.map((x) => x.body).sort(),
    ["乙稿", "甲稿"].sort(),
  );
  assert.equal(new Set(merged.drafts.map((x) => x.id)).size, 2);
  assert.deepEqual(mergeShelf(b, a, b), a);
});
test("文学评审样例逐条校验原句", () => {
  const cases = JSON.parse(readFileSync("data/review-cases.json", "utf8"));
  assert.ok(cases.length >= 60);
  for (const c of cases) {
    assert.ok(validFindings(c.body, localReport(c.body).findings));
    assert.ok(c.body.includes(c.anchor));
  }
});
