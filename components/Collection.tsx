"use client";
import { useState } from "react";
import type { Draft, Clip, Shelf } from "../lib/types";
import {
  Search,
  BookMarked,
  Feather,
  Trash2,
  Plus,
  Download,
  ArchiveRestore,
  Bookmark,
} from "lucide-react";
import { Dialog, date, download } from "./shared";
import type { Location } from "./Explore";
export default function Collection({
  kind,
  s,
  change,
  open,
  edit,
  create,
  notify,
}: {
  kind: string;
  s: Shelf;
  change: (f: (s: Shelf) => Shelf) => void;
  open: (l: Location) => void;
  edit: (id: string) => void;
  create: (clip?: Clip) => void;
  notify: (m: string) => void;
}) {
  const [review, setReview] = useState(false);
  const [query, setQuery] = useState(""),
    [group, setGroup] = useState(""),
    [trash, setTrash] = useState(false),
    [order, setOrder] = useState("最近修改"),
    [exporting, setExporting] = useState<Draft[] | null>(null),
    [format, setFormat] = useState("Markdown"),
    [withDate, setWithDate] = useState(true),
    [version, setVersion] = useState(false),
    [comments, setComments] = useState(false),
    [clip, setClip] = useState<Clip | null>(null);
  const clips = kind === "收藏摘句";
  const list = s.drafts
    .filter(
      (d) =>
        d.deleted === trash &&
        (!group || d.book === group) &&
        (d.title + d.body).includes(query),
    )
    .sort((a, b) =>
      order === "标题顺序"
        ? a.title.localeCompare(b.title, "zh")
        : b.updated.localeCompare(a.updated),
    );
  const notes = s.clips.filter(
    (c) =>
      (!group || c.list === group) &&
      (c.title + c.text + c.note + c.tags).includes(query),
  );
  function output() {
    if (!exporting) return;
    const md = format === "Markdown";
    const content = exporting
      .map((d) => {
        const rev = d.revisions.at(-1),
          same =
            rev && rev.body === d.body && rev.title === (d.title || "无题");
        return [
          (md ? "# " : "") + (d.title || "无题"),
          [
            d.author || "佚名",
            withDate ? date(d.created || d.updated) : "",
            version ? (same ? "定稿 " + d.revisions.length : "工作稿") : "",
          ]
            .filter(Boolean)
            .join(" · "),
          d.body,
          comments && same && rev.report
            ? rev.report.source +
              "\n" +
              rev.report.findings
                .map((f) => "「" + f.quote + "」 " + f.comment)
                .join("\n")
            : null,
        ]
          .filter(Boolean)
          .join("\n\n");
      })
      .join("\n\n────────\n\n");
    if (format === "打印 / PDF") {
      const w = window.open("", "_blank");
      if (!w) {
        notify("请允许打开打印窗口");
        return;
      }
      w.document.title = group || "我的文集";
      const sheet = w.document.createElement("style");
      sheet.textContent =
        "@page{size:A4;margin:24mm}body{font:17px/1.9 SimSun,serif;color:#273c32}article+article{break-before:page}h1{font-size:32px;letter-spacing:.1em}small{color:#576957}pre{white-space:pre-wrap;font:inherit}footer{margin:30px 0;border-top:1px solid #aaa;font-size:14px}";
      w.document.head.append(sheet);
      for (const d of exporting) {
        const article = w.document.createElement("article"),
          h = w.document.createElement("h1"),
          meta = w.document.createElement("small"),
          poem = w.document.createElement("pre");
        h.textContent = d.title || "无题";
        const rev = d.revisions.at(-1),
          same =
            rev && rev.body === d.body && rev.title === (d.title || "无题");
        meta.textContent = [
          d.author || "佚名",
          d.book,
          withDate ? date(d.created || d.updated) : "",
          version ? (same ? "定稿 " + d.revisions.length : "工作稿") : "",
        ]
          .filter(Boolean)
          .join(" · ");
        poem.textContent = d.body;
        article.append(h, meta, poem);
        if (comments && same && rev.report) {
          const notes = w.document.createElement("footer");
          notes.textContent =
            rev.report.source +
            "　" +
            rev.report.findings
              .map((f) => "「" + f.quote + "」" + f.comment)
              .join("　");
          article.append(notes);
        }
        w.document.body.append(article);
      }
      w.focus();
      w.print();
    } else
      download(
        ((exporting.length === 1 ? exporting[0].title : group) || "我的文集") +
          (md ? ".md" : ".txt"),
        content,
      );
    setExporting(null);
  }
  return (
    <>
      <div className="page-title">
        <div>
          <div className="kicker">
            {clips ? "BOOKMARKS" : "PERSONAL ANTHOLOGY"}
          </div>
          <h1>{kind}</h1>
        </div>
        {!clips && (
          <button className="ink" onClick={() => create()}>
            <Plus size={16} />
            新建诗稿
          </button>
        )}
      </div>
      <div className="collection-bar">
        <label className="search">
          <Search size={16} />
          <input
            aria-label="搜索个人内容"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={clips ? "搜索诗句、标签、批注…" : "搜索作品或正文…"}
          />
        </label>
        <select
          aria-label="选择文集或诗单"
          value={group}
          onChange={(e) => setGroup(e.target.value)}
        >
          <option value="">{clips ? "全部诗单" : "全部文集"}</option>
          {[
            ...new Set(
              clips ? s.clips.map((x) => x.list) : s.drafts.map((x) => x.book),
            ),
          ]
            .filter(Boolean)
            .map((x) => (
              <option key={x}>{x}</option>
            ))}
        </select>
        {!clips && (
          <>
            <select
              aria-label="排序"
              value={order}
              onChange={(e) => setOrder(e.target.value)}
            >
              <option>最近修改</option>
              <option>标题顺序</option>
            </select>
            <button onClick={() => setTrash(!trash)}>
              <Trash2 size={15} />
              {trash ? "返回文集" : "回收站"}
            </button>
            <button onClick={() => setReview(true)}>创作回顾</button>
            <button disabled={!list.length} onClick={() => setExporting(list)}>
              <Download size={15} />
              导出文集
            </button>
          </>
        )}
      </div>
      {clips ? (
        notes.length ? (
          <div className="poems">
            {notes.map((c) => (
              <article className="poem-card" key={c.id}>
                <span className="tag">{c.list}</span>
                <button
                  className="poem-link"
                  onClick={() =>
                    open({ id: c.poemId, edition: c.edition, lines: c.lines })
                  }
                >
                  <h3>{c.title}</h3>
                  <small>{c.author}</small>
                  <blockquote>{c.text}</blockquote>
                </button>
                <p>{c.note}</p>
                <small>{c.tags}</small>
                <div className="actions">
                  <button onClick={() => setClip({ ...c })}>编辑摘录</button>
                  <button onClick={() => create(c)}>带入写作</button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="empty">
            <Bookmark />
            这里还没有符合条件的摘录。阅读时可轻点诗行收藏。
          </div>
        )
      ) : list.length ? (
        <div className="poems">
          {list.map((d) => (
            <article className="poem-card" key={d.id}>
              <div className="card-top">
                <span className="tag">{d.form}</span>
                <small>
                  {d.revisions.length
                    ? "已存 " + d.revisions.length + " 稿"
                    : "草稿"}
                </small>
              </div>
              <button
                className="poem-link"
                disabled={trash}
                onClick={() => edit(d.id)}
              >
                <h3>{d.title || "无题"}</h3>
                <small>
                  {d.book} · {date(d.updated)}
                </small>
                <p>{d.body || "尚未落笔"}</p>
              </button>
              <div className="actions">
                {!trash && (
                  <button onClick={() => setExporting([d])}>导出</button>
                )}
                <button
                  onClick={() =>
                    change((s) => ({
                      ...s,
                      drafts: s.drafts.map((x) =>
                        x.id === d.id ? { ...x, deleted: !trash } : x,
                      ),
                    }))
                  }
                >
                  {trash ? "恢复作品" : "移入回收站"}
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="empty">
          <Feather />
          {trash ? "回收站为空" : "此处尚无作品"}
          {!trash && <button onClick={() => create()}>写第一首诗</button>}
        </div>
      )}
      {review && (
        <Dialog title="创作回顾" onClose={() => setReview(false)}>
          <p>
            {s.drafts.filter((d) => !d.deleted).length} 篇作品 ·{" "}
            {s.drafts
              .filter((d) => !d.deleted)
              .reduce((n, d) => n + d.revisions.length, 0)}{" "}
            次定稿
          </p>
          {Object.entries(
            Object.groupBy(
              s.drafts.filter((d) => !d.deleted),
              (d) => (d.created || d.updated).slice(0, 7),
            ),
          )
            .sort(([a], [b]) => b.localeCompare(a))
            .map(([month, items]) => (
              <section key={month}>
                <h3>{month}</h3>
                {items?.map((d) => (
                  <p key={d.id}>
                    <button className="text-btn" onClick={() => edit(d.id)}>
                      {d.title || "无题"} · {d.form} · {d.revisions.length} 稿
                    </button>
                  </p>
                ))}
              </section>
            ))}
        </Dialog>
      )}
      {clip && (
        <Dialog title="编辑摘录" onClose={() => setClip(null)}>
          <blockquote>{clip.text}</blockquote>
          {(["list", "tags", "note"] as const).map((k, i) => (
            <label key={k}>
              {["诗单", "标签", "批注"][i]}
              <input
                value={clip[k]}
                onChange={(e) => setClip({ ...clip, [k]: e.target.value })}
              />
            </label>
          ))}
          <div className="actions">
            <button
              className="ink"
              onClick={() => {
                change((s) => ({
                  ...s,
                  clips: s.clips.map((c) => (c.id === clip.id ? clip : c)),
                }));
                setClip(null);
              }}
            >
              保存
            </button>
            <button
              onClick={() => {
                change((s) => ({
                  ...s,
                  clips: s.clips.filter((c) => c.id !== clip.id),
                }));
                setClip(null);
              }}
            >
              移除收藏
            </button>
          </div>
        </Dialog>
      )}
      {exporting && (
        <Dialog title="导出作品" onClose={() => setExporting(null)}>
          <p>选中 {exporting.length} 篇作品</p>
          <label>
            格式
            <select value={format} onChange={(e) => setFormat(e.target.value)}>
              {["Markdown", "TXT", "打印 / PDF"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          {[
            [withDate, setWithDate, "附创作日期"],
            [version, setVersion, "附版本信息"],
            [comments, setComments, "附对应定稿评语"],
          ].map(([v, f, n]) => (
            <label key={String(n)} className="check">
              <input
                type="checkbox"
                checked={Boolean(v)}
                onChange={(e) => (f as (v: boolean) => void)(e.target.checked)}
              />
              {String(n)}
            </label>
          ))}
          <button className="ink" onClick={output}>
            确认导出
          </button>
        </Dialog>
      )}
    </>
  );
}
