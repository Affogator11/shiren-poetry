"use client";
import { useEffect, useRef, useState } from "react";
import {
  Bookmark,
  Feather,
  ArrowLeft,
  Type,
  Columns2,
  Moon,
  BookOpen,
} from "lucide-react";
import type { Poem, Clip, Report } from "../lib/types";
import type { Location } from "./Explore";
import { api } from "../lib/use-shelf";
export default function Reader({
  loc,
  back,
  save,
  write,
  visit,
  author,
  backLabel = "返回诗库",
}: {
  loc: Location;
  back: () => void;
  save: (c: Clip) => void;
  write: (c: Clip) => void;
  visit: (id: string) => void;
  author: (name: string) => void;
  backLabel?: string;
}) {
  const [poem, setPoem] = useState<Poem>(),
    [editionId, setEditionId] = useState(loc.edition || ""),
    [selected, setSelected] = useState<number[]>(loc.lines || []),
    [dual, setDual] = useState(false),
    [prefs, setPrefs] = useState(false),
    [size, setSize] = useState(22),
    [height, setHeight] = useState(2),
    [night, setNight] = useState(false),
    [note, setNote] = useState(""),
    [list, setList] = useState("我的摘录"),
    [tags, setTags] = useState(""),
    [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    api("poem?id=" + encodeURIComponent(loc.id))
      .then((x) => {
        if (live) {
          setPoem(x);
          visit(x.id);
        }
      })
      .catch((e) => setError(e.message));
    try {
      const v = JSON.parse(localStorage.getItem("read-prefs") || "null");
      if (v) {
        setSize(v.size);
        setHeight(v.height);
        setNight(v.night);
      }
    } catch {}
    return () => {
      live = false;
    };
  }, [loc.id]);
  function pref(s: number, h: number, n: boolean) {
    setSize(s);
    setHeight(h);
    setNight(n);
    localStorage.setItem(
      "read-prefs",
      JSON.stringify({ size: s, height: h, night: n }),
    );
  }
  const analysisId = useRef(0);
  const [readingReport, setReadingReport] = useState<Report | null>(null),
    [readingState, setReadingState] = useState("");
  const v = poem?.versions.find((v) => v.id === editionId) || poem?.versions[0];
  const lines = v?.text.split("\n") || [];
  function clip(): Clip {
    return {
      id: crypto.randomUUID(),
      poemId: poem!.id,
      edition: v!.id,
      title: poem!.title,
      author: poem!.author,
      lines: [...selected].sort((a, b) => a - b),
      text: selected.length
        ? [...selected]
            .sort((a, b) => a - b)
            .map((i) => lines[i])
            .join("\n")
        : v!.text,
      list,
      tags,
      note,
      created: new Date().toISOString(),
    };
  }
  return (
    <>
      <button className="back" onClick={back}>
        <ArrowLeft size={16} />
        {backLabel}
      </button>
      {poem && v ? (
        <>
          <div className="page-title">
            <div>
              <div className="kicker">READING ROOM</div>
              <h1>{poem.title}</h1>
              <button className="text-btn" onClick={() => author(poem.author)}>
                {poem.era} · {poem.author}
              </button>
            </div>
            <button onClick={() => setPrefs(!prefs)}>
              <Type size={16} />
              阅读设置
            </button>
          </div>
          {prefs && (
            <div className="filters">
              <label>
                字号
                <input
                  type="range"
                  min="16"
                  max="34"
                  value={size}
                  onChange={(e) => pref(+e.target.value, height, night)}
                />
              </label>
              <label>
                行距
                <input
                  type="range"
                  min="1.4"
                  max="3"
                  step=".1"
                  value={height}
                  onChange={(e) => pref(size, +e.target.value, night)}
                />
              </label>
              <button onClick={() => pref(size, height, !night)}>
                <Moon size={15} />
                切换明暗
              </button>
            </div>
          )}
          <div className="reader-layout">
            <article className={"reading " + (night ? "night" : "")}>
              <div className="actions">
                <select
                  aria-label="阅读版本"
                  value={v.id}
                  onChange={(e) => {
                    setEditionId(e.target.value);
                    setSelected([]);
                    analysisId.current++;
                    setReadingReport(null);
                    setReadingState("");
                  }}
                >
                  {poem.versions.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.label}
                      {v.translator ? " · " + v.translator : ""}
                    </option>
                  ))}
                </select>
                {poem.versions.length > 1 && (
                  <button onClick={() => setDual(!dual)}>
                    <Columns2 size={16} />
                    对读
                  </button>
                )}
              </div>
              <div className={dual ? "parallel" : ""}>
                <div>
                  {lines.map((s, i) =>
                    s ? (
                      <button
                        key={i}
                        className={
                          "verse " + (selected.includes(i) ? "chosen" : "")
                        }
                        style={{ fontSize: size, lineHeight: height }}
                        aria-pressed={selected.includes(i)}
                        onClick={() =>
                          setSelected(
                            selected.includes(i)
                              ? selected.filter((n) => n !== i)
                              : [...selected, i],
                          )
                        }
                      >
                        {s}
                      </button>
                    ) : (
                      <br key={i} />
                    ),
                  )}
                </div>
                {dual && (
                  <div>
                    {poem.versions
                      .filter((e) => e.id !== v.id)
                      .map((t) => (
                        <div key={t.id}>
                          <small>
                            {t.label} · {t.translator || poem.author}
                          </small>
                          <p
                            className="pre"
                            style={{ fontSize: size, lineHeight: height }}
                          >
                            {t.text}
                          </p>
                        </div>
                      ))}
                  </div>
                )}
              </div>
              <div className="source">
                <strong>版本与出处</strong>
                <p>
                  {v.label} · {v.translator || poem.author}　
                  <a href={v.url} target="_blank" rel="noreferrer">
                    {v.source}
                  </a>
                </p>
                <small>{v.rights}</small>
                {v.notes && <p>编者注　{v.notes}</p>}
              </div>
              {v.text && (
                <details>
                  <summary>AI 逐句解读</summary>
                  <button
                    disabled={readingState === "正在解读…"}
                    onClick={async () => {
                      const request = ++analysisId.current;
                      setReadingState("正在解读…");
                      try {
                        const r = await api("assist", {
                          kind: "report",
                          title: poem.title,
                          body: v.text,
                          form: poem.genre,
                          mode: "阅读鉴赏",
                          goal: "为读者解读这一版本的语言与诗意",
                          keep: "",
                          selection: "",
                          previous: [],
                          context: [v.source],
                        });
                        if (request === analysisId.current) {
                          setReadingReport(r);
                          setReadingState("");
                        }
                      } catch (e) {
                        if (request === analysisId.current)
                          setReadingState((e as Error).message);
                      }
                    }}
                  >
                    解读当前版本
                  </button>
                  <p role="status">{readingState}</p>
                  {readingReport && (
                    <section>
                      <small>
                        {readingReport.source} · {v.label}
                      </small>
                      {readingReport.findings.map((f, i) => (
                        <div className="finding" key={i}>
                          <b>{f.aspect}</b>
                          <button onClick={() => setSelected([f.line - 1])}>
                            {f.quote}
                          </button>
                          <p>{f.comment}</p>
                        </div>
                      ))}
                    </section>
                  )}
                </details>
              )}
            </article>
            <aside className="panel">
              <h2>
                <Bookmark size={20} />
                我的摘句
              </h2>
              <p className="hint">
                {selected.length
                  ? "已选 " + selected.length + " 行"
                  : "轻点诗行选取摘句，也可收藏全诗。"}
              </p>
              {selected.length > 0 && <blockquote>{clip().text}</blockquote>}
              <label>
                诗单
                <input value={list} onChange={(e) => setList(e.target.value)} />
              </label>
              <label>
                标签
                <input
                  placeholder="以空格分隔"
                  value={tags}
                  onChange={(e) => setTags(e.target.value)}
                />
              </label>
              <label>
                私人批注
                <textarea
                  rows={3}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="记下此刻的感受…"
                />
              </label>
              <button className="ink" onClick={() => save(clip())}>
                <Bookmark size={16} />
                {selected.length ? "收藏摘句" : "收藏全诗"}
              </button>
              <button onClick={() => write(clip())}>
                <Feather size={16} />
                带入创作室
              </button>
            </aside>
          </div>
        </>
      ) : (
        <p>{error || "正在翻开诗页…"}</p>
      )}
    </>
  );
}
