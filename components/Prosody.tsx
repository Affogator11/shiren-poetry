"use client";
import { useState, useMemo } from "react";
import {
  meter,
  books,
  starts,
  tonalTemplate,
  tuneSources,
  prosodySource,
} from "../lib/poetics";
import type { Draft } from "../lib/types";
export default function Prosody({
  d,
  set,
}: {
  d: Draft;
  set: (p: Partial<Draft>) => void;
}) {
  const [word, setWord] = useState("");
  const idx = d.rhymeSystem ?? (tuneSources[d.form] ? 1 : 0),
    book = books[idx],
    scan = useMemo(() => meter(d.body, d.form, idx), [d.body, d.form, idx]);
  const style = d.toneStyle || 0,
    tones = tonalTemplate(d.form, style),
    reads = d.readings || {},
    groups = Object.entries(book.groups).filter(
      ([, s]) => word && s.includes(word),
    );
  const isShi = /[律绝]诗|绝句/.test(d.form);
  const rhymePositions =
    d.form === "忆江南"
      ? [1, 3, 4]
      : d.form === "如梦令"
        ? [0, 1, 3, 4, 5, 6]
        : d.form === "长相思"
          ? [0, 1, 2, 3, 4, 5, 6, 7]
          : scan.pattern
              .map((_, i) => i)
              .filter((i) => i % 2 === 1 || (i === 0 && style % 2 === 1));
  const endingGroups = scan.phrases.flatMap((l, i) => {
    const j = l.chars.length - 1,
      c = l.chars[j];
    if (!rhymePositions.includes(i) || !c) return [];
    const chosen = reads[[idx, i, j, c.c].join("/")];
    return [chosen ? [chosen] : c.groups];
  });
  const common =
    endingGroups.length && endingGroups.every((g) => g.length)
      ? endingGroups[0].filter((g) =>
          endingGroups.every((list) => list.includes(g)),
        )
      : null;
  return (
    <>
      <h3>{d.form}</h3>
      <label>
        校对韵书
        <select
          value={idx}
          onChange={(e) => set({ rhymeSystem: +e.target.value })}
        >
          {books.map((b, i) => (
            <option key={b.name} value={i}>
              {b.name}
            </option>
          ))}
        </select>
      </label>
      {isShi && (
        <label>
          参考常格
          <select
            value={style}
            onChange={(e) => set({ toneStyle: +e.target.value })}
          >
            {starts.map((s, i) => (
              <option value={i} key={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
      )}
      {scan.pattern.length ? (
        <>
          <p className="hint">
            {tuneSources[d.form]
              ? "《御定词谱》" + tuneSources[d.form]
              : "近体诗常格"}{" "}
            · {scan.pattern.join(" / ")} 字<br />
            实际 {scan.phrases.length} 句，模板 {scan.pattern.length} 句。
          </p>
          {scan.phrases.map((line, i) => (
            <div className="meter" key={i}>
              <small>
                第 {i + 1} 句 · {line.length} 字
                {line.length !== line.expected
                  ? "（应为 " + (line.expected || 0) + " 字）"
                  : ""}
                {rhymePositions.includes(i) ? " · 韵脚" : ""}
              </small>
              <div>
                {line.chars.map(({ c, groups }, j) => {
                  const key = [idx, i, j, c].join("/"),
                    g = groups.length === 1 ? groups[0] : reads[key],
                    tone = g ? (g.includes("平") ? "平" : "仄") : "待考",
                    ref = isShi ? tones[i]?.[j] : null;
                  return (
                    <label
                      key={j}
                      title={
                        "第" +
                        (j + 1) +
                        "字 · " +
                        (g || groups.join("、") || "表外字")
                      }
                    >
                      <b>{c}</b>
                      {groups.length > 1 ? (
                        <select
                          aria-label={
                            "第" + (i + 1) + "句第" + (j + 1) + "字韵部"
                          }
                          value={g || ""}
                          onChange={(e) =>
                            set({
                              readings: { ...reads, [key]: e.target.value },
                            })
                          }
                        >
                          <option value="">择音</option>
                          {groups.map((s) => (
                            <option key={s}>{s}</option>
                          ))}
                        </select>
                      ) : (
                        <small>{tone}</small>
                      )}
                      {ref && tone !== ref && tone !== "待考" && (
                        <small>例{ref}</small>
                      )}
                    </label>
                  );
                })}
              </div>
              {isShi && <small>参照　{tones[i] || "超出常格"}</small>}
            </div>
          ))}
          {endingGroups.length > 1 && (
            <p className="hint">
              {common === null
                ? "韵脚含待考字。"
                : common.length
                  ? "共同韵部　" + common.join("、")
                  : "已录韵脚分属不同韵部，请结合选定谱体确认。"}
            </p>
          )}
          {isShi && (
            <small>
              “例”标出与选定基本句式不同的字位，可变格与拗救需结合全句判断。
            </small>
          )}
        </>
      ) : (
        <p>
          朗读时留意分节、长短行与停顿。正文有{" "}
          {d.body.split("\n").filter((s) => s.trim()).length} 个非空行。
        </p>
      )}
      <label>
        查询韵字
        <input
          maxLength={1}
          value={word}
          onChange={(e) => setWord(e.target.value)}
          placeholder="输入一个字，如「风」"
        />
      </label>
      {word &&
        (groups.length ? (
          groups.map(([g, s]) => (
            <details key={g} open>
              <summary>
                {g} · {s.length} 字
              </summary>
              <p className="rhyme-list">{s}</p>
            </details>
          ))
        ) : (
          <p>此字待考。</p>
        ))}
      <small>
        {prosodySource}{" "}
        <a href={book.url} target="_blank" rel="noreferrer">
          {book.name}数据底本
        </a>
      </small>
    </>
  );
}
