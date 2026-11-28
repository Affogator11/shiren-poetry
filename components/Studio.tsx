"use client";
import { useEffect, useRef, useState } from "react";
import {
  Feather,
  Check,
  BookOpen,
  Undo2,
  Sparkles,
  History,
  ChevronDown,
  Quote,
  Save,
} from "lucide-react";
import { forms, modes } from "../lib/types";
import type { Draft, Report, Revision } from "../lib/types";
import { api } from "../lib/use-shelf";
import { localCoach, localReport } from "../lib/poetics";
import { writingPrompts } from "../lib/writing-prompts";
import Prosody from "./Prosody";
import { date, Dialog } from "./shared";
import type { Location } from "./Explore";
type Props = {
  d: Draft;
  all: Draft[];
  status: string;
  update: (f: (d: Draft) => Draft) => void;
  notify: (s: string) => void;
  open: (x: Location) => void;
};
export default function Studio({
  d,
  all,
  status,
  update,
  notify,
  open,
}: Props) {
  const [panel, setPanel] = useState("写作辅导"),
    [selected, setSelected] = useState(""),
    [suggestion, setSuggestion] = useState<ReturnType<
      typeof localCoach
    > | null>(null),
    [undo, setUndo] = useState<{ before: string; after: string } | null>(null),
    [busy, setBusy] = useState(""),
    [revisionId, setRevisionId] = useState(""),
    [compare, setCompare] = useState(false),
    [left, setLeft] = useState(""),
    [msg, setMsg] = useState(""),
    [promptCategory, setPromptCategory] = useState("观察画面"),
    [choosingPrompt, setChoosingPrompt] = useState(!d.exercise);
  const [revisionReview, setRevisionReview] = useState<Report | null>(null),
    [comparisonState, setComparisonState] = useState("");
  const editor = useRef<HTMLTextAreaElement>(null),
    snapshot = useRef("");
  const set = (patch: Partial<Draft>) =>
    update((x) => ({ ...x, ...patch, updated: new Date().toISOString() }));
  const rev =
    d.revisions.find((x) => x.id === revisionId) || d.revisions.at(-1);
  function inputs(kind: string, body: string, form: string, title: string) {
    return {
      kind,
      title,
      body,
      form,
      selection: selected,
      goal: d.goal,
      mode: d.mode,
      keep: d.keep,
      previous: all
        .filter((x) => d.allow.includes(x.id) && !x.deleted)
        .slice(0, 3)
        .map((x) => x.body.slice(0, 1200)),
      context: d.refs.map((c) => c.text.slice(0, 300)).slice(0, 4),
    };
  }
  async function coach(ai: boolean) {
    setBusy("coach");
    setMsg("");
    const key = JSON.stringify([d.body, d.goal, d.mode, d.keep, selected]);
    try {
      const s = ai
        ? await api("assist", inputs("coach", d.body, d.form, d.title))
        : localCoach(d, selected);
      snapshot.current = key;
      setSuggestion(s);
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy("");
    }
  }
  async function analyze(v: Revision) {
    setBusy("report");
    setMsg("");
    try {
      const report = (await api(
        "assist",
        inputs("report", v.body, v.form, v.title),
      )) as Report;
      update((x) => ({
        ...x,
        revisions: x.revisions.map((r) =>
          r.id === v.id ? { ...r, report } : r,
        ),
      }));
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy("");
    }
  }
  function finish() {
    if (!d.body.trim()) return;
    const v: Revision = {
      id: crypto.randomUUID(),
      title: d.title || "无题",
      date: new Date().toISOString(),
      form: d.form,
      body: d.body,
      report: localReport(d.body),
    };
    update((x) => ({ ...x, revisions: [...x.revisions, v], updated: v.date }));
    setRevisionId(v.id);
    setPanel("定稿鉴赏");
    notify("定稿版本已保存");
    void analyze(v);
  }
  function addCandidate() {
    if (
      !suggestion?.candidate ||
      snapshot.current !==
        JSON.stringify([d.body, d.goal, d.mode, d.keep, selected])
    ) {
      notify("正文或偏好已改变，请重新获取建议");
      return;
    }
    const after = d.body + (d.body ? "\n" : "") + suggestion.candidate;
    if (d.keep && d.body.includes(d.keep) && !after.includes(d.keep)) return;
    setUndo({ before: d.body, after });
    set({ body: after });
    setSuggestion(null);
  }

  return (
    <>
      <div className="page-title">
        <div>
          <div className="kicker">WRITING STUDIO</div>
          <h1>私人创作室</h1>
        </div>
        <span className="status">
          <Check size={14} />
          {status}
        </span>
      </div>
      <div className="studio-grid">
        <div className="paper">
          <div className="editor-tools">
            <select
              aria-label="写作体裁"
              value={d.form}
              onChange={(e) => set({ form: e.target.value })}
            >
              {forms.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
            <span>{d.body.replace(/\s/g, "").length} 字</span>
          </div>
          <input
            aria-label="作品标题"
            className="title-input"
            value={d.title}
            onChange={(e) => set({ title: e.target.value })}
            placeholder="无题"
          />
          <textarea
            ref={editor}
            aria-label="诗歌正文"
            className="editor"
            placeholder="从一行诗开始…"
            value={d.body}
            onSelect={(e) => {
              const t = e.currentTarget;
              setSelected(t.value.slice(t.selectionStart, t.selectionEnd));
            }}
            onChange={(e) => set({ body: e.target.value })}
          />
          <div className="actions editor-bottom">
            <button
              className="ink"
              disabled={!d.body.trim() || !!busy}
              onClick={finish}
            >
              <Feather size={16} />
              定稿并鉴赏
            </button>
            {undo && (
              <button
                disabled={d.body !== undo.after}
                onClick={() => {
                  set({ body: undo.before });
                  setUndo(null);
                }}
              >
                <Undo2 size={15} />
                撤销采纳
              </button>
            )}
            <span className="muted">{d.revisions.length} 个定稿版本</span>
          </div>
          <details>
            <summary>署名与归档</summary>
            <div className="form-row">
              <label>
                署名
                <input
                  value={d.author}
                  onChange={(e) => set({ author: e.target.value })}
                />
              </label>
              <label>
                文集
                <input
                  value={d.book}
                  onChange={(e) => set({ book: e.target.value })}
                />
              </label>
            </div>
          </details>
          {d.refs.length > 0 && (
            <section className="references">
              <h3>参考摘句</h3>
              {d.refs.map((c) => (
                <blockquote key={c.id}>
                  {c.text}
                  <button
                    className="text-btn"
                    onClick={() =>
                      open({ id: c.poemId, edition: c.edition, lines: c.lines })
                    }
                  >
                    {c.author}《{c.title}》
                  </button>
                </blockquote>
              ))}
              <div className="exercise-path">
                <div className="exercise-heading">
                  <div>
                    <span className="kicker">从阅读到写作</span>
                    <h3>选择一条创作路径</h3>
                  </div>
                  {d.exercise && (
                    <button
                      onClick={() => setChoosingPrompt(!choosingPrompt)}
                      aria-expanded={choosingPrompt}
                    >
                      {choosingPrompt ? "收起练习" : "更换练习"}
                    </button>
                  )}
                </div>
                {d.exercise && (
                  <div className="exercise-current">
                    <small>{d.exercise.category} · 当前练习</small>
                    <strong>{d.exercise.title}</strong>
                    <p>{d.exercise.prompt}</p>
                  </div>
                )}
                {choosingPrompt && (
                  <>
                    <p className="hint">
                      选择一个方向，从这段摘句出发写自己的诗。练习不会改动正文。
                    </p>
                    <div className="exercise-categories" aria-label="练习方向">
                      {[...new Set(writingPrompts.map((p) => p.category))].map(
                        (category) => (
                          <button
                            key={category}
                            type="button"
                            className={promptCategory === category ? "on" : ""}
                            aria-pressed={promptCategory === category}
                            onClick={() => setPromptCategory(category)}
                          >
                            {category}
                          </button>
                        ),
                      )}
                    </div>
                    <div className="exercise-list">
                      {writingPrompts
                        .filter((p) => p.category === promptCategory)
                        .map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            className="exercise-card"
                            onClick={() => {
                              set({ exercise: { ...p } });
                              setChoosingPrompt(false);
                              notify("已选择练习，随时可以更换");
                            }}
                          >
                            <strong>{p.title}</strong>
                            <span>{p.prompt}</span>
                            <small>
                              {d.exercise?.id === p.id
                                ? "已选择"
                                : "选择这个练习 →"}
                            </small>
                          </button>
                        ))}
                    </div>
                  </>
                )}
              </div>
            </section>
          )}
        </div>
        <aside className="panel assist">
          <div className="small-tabs">
            {["写作辅导", "格律工具", "定稿鉴赏"].map((x) => (
              <button
                className={panel === x ? "on" : ""}
                key={x}
                onClick={() => {
                  setPanel(x);
                  setMsg("");
                }}
              >
                {x}
              </button>
            ))}
          </div>
          {panel === "写作辅导" ? (
            <>
              <label>
                这次想写什么？
                <textarea
                  rows={2}
                  value={d.goal}
                  onChange={(e) => set({ goal: e.target.value })}
                  placeholder="例如，写一次克制的告别"
                />
              </label>
              <label>
                辅导方式
                <select
                  value={d.mode}
                  onChange={(e) => {
                    set({ mode: e.target.value });
                    setSuggestion(null);
                  }}
                >
                  {modes.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
              <label>
                希望保留的字句
                <input
                  value={d.keep}
                  onChange={(e) => set({ keep: e.target.value })}
                  placeholder="填写原句"
                />
              </label>
              <details>
                <summary>允许参考的旧作</summary>
                {all
                  .filter((x) => x.id !== d.id && !x.deleted)
                  .map((x) => (
                    <label className="check" key={x.id}>
                      <input
                        type="checkbox"
                        checked={d.allow.includes(x.id)}
                        onChange={(e) =>
                          set({
                            allow: e.target.checked
                              ? [...d.allow, x.id]
                              : d.allow.filter((i) => i !== x.id),
                          })
                        }
                      />
                      {x.title || "无题"}
                    </label>
                  ))}
                {!all.some((x) => x.id !== d.id && !x.deleted) && (
                  <p className="hint">写下更多作品后，可逐篇授权。</p>
                )}
              </details>
              {selected && <blockquote>选中　{selected}</blockquote>}
              <button
                className="ink"
                disabled={!!busy}
                onClick={() => coach(true)}
              >
                <Sparkles size={16} />
                {busy === "coach" ? "正在推敲…" : "请 AI 辅导"}
              </button>
              <button disabled={!!busy} onClick={() => coach(false)}>
                本地写作练习
              </button>
              {suggestion && (
                <div className="advice">
                  <small>{suggestion.source}</small>
                  <p>{suggestion.comment}</p>
                  {suggestion.candidate && (
                    <>
                      <blockquote>{suggestion.candidate}</blockquote>
                      <button onClick={addCandidate}>采纳为新行</button>
                    </>
                  )}
                  <button
                    className="text-btn"
                    onClick={() => setSuggestion(null)}
                  >
                    忽略
                  </button>
                </div>
              )}
            </>
          ) : panel === "格律工具" ? (
            <Prosody d={d} set={set} />
          ) : (
            <>
              {rev ? (
                <>
                  <label>
                    定稿版本
                    <select
                      value={rev.id}
                      onChange={(e) => setRevisionId(e.target.value)}
                    >
                      {d.revisions.map((r, i) => (
                        <option value={r.id} key={r.id}>
                          第 {i + 1} 稿 · {date(r.date)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <details>
                    <summary>展开此稿原文</summary>
                    <p className="pre">{rev.body}</p>
                  </details>
                  <small>{rev.report?.source}</small>
                  {rev.report?.findings.map((f, i) => (
                    <section className="finding" key={i}>
                      <b>{f.aspect}</b>
                      <button
                        className="quote-link"
                        onClick={() => {
                          const e = document.getElementById(
                            "original-line-" + f.line,
                          );
                          if (e) {
                            (e.closest("details") as HTMLDetailsElement).open =
                              true;
                            e.scrollIntoView({ block: "center" });
                            e.focus();
                          }
                        }}
                      >
                        第 {f.line} 行　{f.quote}
                      </button>
                      <p>{f.comment}</p>
                    </section>
                  ))}
                  {rev.report?.references?.map((r, i) => (
                    <details key={i}>
                      <summary>相似诗句 · {r.title}</summary>
                      <blockquote>{r.quote}</blockquote>
                      <a href={r.url} target="_blank" rel="noreferrer">
                        {r.author} · {r.source}
                      </a>
                      <small>　仅供对读，出处待考。</small>
                    </details>
                  ))}
                  <details>
                    <summary>逐行定位</summary>
                    {rev.body.split("\n").map((s, i) => (
                      <p tabIndex={-1} id={"original-line-" + (i + 1)} key={i}>
                        {s}
                      </p>
                    ))}
                  </details>
                  <button disabled={!!busy} onClick={() => analyze(rev)}>
                    {busy === "report" ? "正在鉴赏…" : "生成 AI 细读"}
                  </button>
                  <button
                    onClick={() => {
                      setLeft(rev.id);
                      setRevisionReview(null);
                      setComparisonState("");
                      setCompare(true);
                    }}
                  >
                    <History size={15} />
                    对照修订稿
                  </button>
                </>
              ) : (
                <p>定稿后，这里会保留每一稿的原句与鉴赏。</p>
              )}
            </>
          )}
          {msg && (
            <p className="error" role="status">
              {msg}
            </p>
          )}
        </aside>
      </div>
      {compare && (
        <Dialog wide title="两稿对读" onClose={() => setCompare(false)}>
          <label>
            对照底稿
            <select
              value={left}
              onChange={(e) => {
                setLeft(e.target.value);
                setRevisionReview(null);
                setComparisonState("");
              }}
            >
              {d.revisions.map((r, i) => (
                <option key={r.id} value={r.id}>
                  第 {i + 1} 稿
                </option>
              ))}
            </select>
          </label>
          <div className="parallel compare">
            {[d.revisions.find((r) => r.id === left)?.body || "", d.body].map(
              (body, i) => (
                <div key={i}>
                  <h3>{i ? "当前修订稿" : "定稿原文"}</h3>
                  {body.split("\n").map((s, n) => (
                    <p
                      className={
                        (i
                          ? d.revisions.find((r) => r.id === left)?.body
                          : d.body
                        )
                          ?.split("\n")
                          .includes(s)
                          ? ""
                          : "changed"
                      }
                      key={n}
                    >
                      {s || "　"}
                    </p>
                  ))}
                </div>
              ),
            )}
          </div>
          <h3>逐项复核</h3>
          {d.revisions
            .find((v) => v.id === left)
            ?.report?.findings.map((f, i) => (
              <p className="hint" key={i}>
                {f.aspect} · 「{f.quote}」
                {d.body.includes(f.quote) ? "仍保留" : "已改动"}。{f.comment}
              </p>
            ))}
          <button
            disabled={comparisonState === "正在对读…"}
            onClick={async () => {
              const old = d.revisions.find((v) => v.id === left);
              if (!old) return;
              setComparisonState("正在对读…");
              try {
                const result = await api("assist", {
                  ...inputs("report", d.body, d.form, d.title),
                  goal:
                    "比较底稿与修订稿，逐项说明已改善的问题、原意改变和改动代价；引句必须取自当前修订稿。作者原目标：" +
                    d.goal,
                  context: [
                    old.body.slice(0, 6000),
                    ...(old.report?.findings || []).map((f) => f.comment),
                  ],
                });
                setRevisionReview(result);
                setComparisonState("");
              } catch (e) {
                setComparisonState((e as Error).message);
              }
            }}
          >
            AI 对读两稿
          </button>
          <p role="status">{comparisonState}</p>
          {revisionReview?.findings.map((f, i) => (
            <div className="finding" key={i}>
              <b>{f.aspect}</b>
              <blockquote>{f.quote}</blockquote>
              <p>{f.comment}</p>
            </div>
          ))}
          <button
            className="ink"
            onClick={() => {
              setCompare(false);
              editor.current?.focus();
            }}
          >
            继续修订
          </button>
        </Dialog>
      )}
    </>
  );
}
