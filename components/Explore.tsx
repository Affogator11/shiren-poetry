"use client";
import { useState, useEffect, useRef } from "react";
import {
  Search,
  SlidersHorizontal,
  ArrowUpRight,
  Bookmark,
  BookOpen,
  ChevronRight,
  ChevronLeft,
  Flower2,
  Feather,
  Check,
  X,
} from "lucide-react";
import type { Poem } from "../lib/types";
import { api } from "../lib/use-shelf";
type Match = {
  edition: string;
  line: number;
  text: string;
  start: number;
  length: number;
};
type Card = Poem & { match?: Match };
export type Location = { id: string; edition?: string; lines?: number[] };
type Facets = {
  featured: Poem;
  total: number;
  full: number;
  translations: number;
  [k: string]: any;
};
export default function Explore({
  open,
  bookmark,
  saved,
  initial = "",
  recent = [],
}: {
  open: (x: Location) => void;
  bookmark: (p: Poem) => void;
  saved: string[];
  initial?: string;
  recent?: string[];
}) {
  const [facets, setFacets] = useState<Facets>(),
    [rows, setRows] = useState<Card[]>([]),
    [total, setTotal] = useState(0),
    [query, setQuery] = useState(""),
    [cat, setCat] = useState("全部"),
    [filters, setFilters] = useState<Record<string, string>>(
      initial ? { author: initial } : {},
    ),
    [show, setShow] = useState(false),
    [page, setPage] = useState(0),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(true),
    [retry, setRetry] = useState(0);
  const results = useRef<HTMLElement>(null);
  useEffect(() => {
    api("facets")
      .then(setFacets)
      .catch((e) => setError(e.message));
  }, [retry]);
  useEffect(() => {
    let live = true;
    setBusy(true);
    const timer = setTimeout(() => {
      const params = new URLSearchParams({
        q: query,
        category: cat,
        page: String(page),
        ...filters,
      });
      api("catalog?" + params)
        .then((x) => {
          if (live) {
            setRows(x.items);
            setTotal(x.total);
            setError("");
          }
        })
        .catch((e) => {
          if (live) setError(e.message);
        })
        .finally(() => {
          if (live) setBusy(false);
        });
    }, 150);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [query, cat, filters, page, retry]);
  function choose(
    query: string,
    category = "全部",
    nextFilters: Record<string, string> = {},
  ) {
    setQuery(query);
    setCat(category);
    setFilters(nextFilters);
    setPage(0);
    results.current?.scrollIntoView({ behavior: "smooth" });
  }
  const [imagery, setImagery] = useState(false);
  const feature = facets?.featured,
    preview = feature?.versions[0]?.text.split("\n").filter(Boolean) || [];
  return (
    <>
      <div className="page-title">
        <div>
          <div className="kicker">
            {initial ? "POET INDEX" : "POETRY LIBRARY"}
          </div>
          <h1>{initial || "发现诗库"}</h1>
          {initial && <small>馆藏作者 · 共 {total} 首作品</small>}
        </div>
        <label className="search">
          <Search size={18} />
          <input
            aria-label="搜索诗词"
            placeholder="搜索诗名、作者或一句诗…"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(0);
            }}
          />
          {query && (
            <button aria-label="清除搜索" onClick={() => choose("")}>
              <X size={15} />
            </button>
          )}
        </label>
      </div>
      {!initial && (
        <>
          <section className="hero">
            <div className="hero-inner">
              <div className="hero-label">
                <span />
                今日选读
              </div>
              <h2>{feature?.title || "山居秋暝"}</h2>
              <p className="hero-by">
                {feature ? feature.era + " · " + feature.author : "唐 · 王维"}
              </p>
              <p className="hero-quote">
                {preview.length > 1
                  ? feature?.id === "shan-ju-qiu-ming"
                    ? preview.slice(2, 4).join("")
                    : preview[0]
                  : "明月松间照，清泉石上流。"}
              </p>
              <button
                className="ink"
                disabled={!feature}
                onClick={() => feature && open({ id: feature.id })}
              >
                <BookOpen size={16} />
                阅读全诗
                <ChevronRight size={15} />
              </button>
            </div>
          </section>
          <section>
            <div className="section-head">
              <h2>
                <i />
                主题诗选
              </h2>
            </div>
            <div className="topics">
              {[
                ["山水田园", "山光与水色", "mountain", "山"],
                ["月夜怀人", "月色与乡思", "moon", "月"],
                ["海外诗选", "远方的诗行", "overseas", ""],
              ].map(([name, sub, img, term]) => (
                <button
                  key={name}
                  className={"topic " + img}
                  style={{ backgroundImage: "url(/art/" + img + ".webp)" }}
                  onClick={() =>
                    choose(
                      "",
                      img === "overseas" ? "海外诗选" : "全部",
                      img === "overseas" ? {} : { selection: img },
                    )
                  }
                >
                  <div>
                    <strong>{name}</strong>
                    <small>{sub}</small>
                  </div>
                  <span>
                    <ArrowUpRight size={15} />
                  </span>
                </button>
              ))}
            </div>
          </section>
        </>
      )}
      <section ref={results} className="result-section">
        <div className="section-head">
          <h2>
            <i />
            馆藏诗作
          </h2>
          <button
            className={"filter " + (show ? "active" : "")}
            onClick={() => setShow(!show)}
          >
            <SlidersHorizontal size={15} />
            筛选{Object.values(filters).some(Boolean) ? " · 已选" : ""}
          </button>
        </div>
        <div className="catalog-tools">
          <div className="tabs">
            {["全部", "古典诗词", "现代诗", "海外诗选"].map((c) => (
              <button
                className={c === cat ? "selected" : ""}
                key={c}
                onClick={() => {
                  setCat(c);
                  setPage(0);
                }}
              >
                {c}
              </button>
            ))}
          </div>
          <button className="text-btn" onClick={() => setImagery(!imagery)}>
            意象检索
          </button>
          <span className="muted count">
            {busy ? "检索中…" : total + " 首作品"}
          </span>
        </div>
        {imagery && (
          <div className="filters">
            {["月", "雨", "舟", "雁", "落花", "黄昏", "风", "灯"].map(
              (word) => (
                <button key={word} onClick={() => choose(word)}>
                  {word}
                </button>
              ),
            )}
          </div>
        )}
        {show && (
          <div className="filters">
            {Object.entries({
              theme: "题材",
              genre: "体裁",
              era: "时代",
              region: "地区",
              language: "语言",
              author: "作者",
            }).map(([k, n]) => (
              <label key={k}>
                {n}
                <select
                  value={filters[k] || ""}
                  onChange={(e) => {
                    setFilters({ ...filters, [k]: e.target.value });
                    setPage(0);
                  }}
                >
                  <option value="">全部</option>
                  {facets?.[k]?.map((s: string) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
            ))}
            <button
              onClick={() => {
                setFilters({});
                setPage(0);
              }}
            >
              清空筛选
            </button>
          </div>
        )}
        {error ? (
          <div className="empty">
            {error}
            <button onClick={() => setRetry(retry + 1)}>重试</button>
          </div>
        ) : !busy && !rows.length ? (
          <div className="empty">
            <Search />
            未找到符合条件的作品
            <button onClick={() => choose("")}>查看全部诗作</button>
          </div>
        ) : (
          <div className="poems">
            {rows.map((p, i) => {
              const v = p.versions[0],
                m = p.match;
              return (
                <article key={p.id} className="poem-card">
                  <div className="card-top">
                    <span className="tag">{p.genre}</span>
                    <button
                      aria-label={
                        (saved.includes(p.id) ? "查看已收藏的" : "收藏") +
                        p.title
                      }
                      className={
                        "save-icon " + (saved.includes(p.id) ? "saved" : "")
                      }
                      onClick={() => bookmark(p)}
                    >
                      <Bookmark
                        size={17}
                        fill={saved.includes(p.id) ? "currentColor" : "none"}
                      />
                    </button>
                  </div>
                  <button
                    className="poem-link"
                    onClick={() =>
                      open({
                        id: p.id,
                        edition: m?.edition,
                        lines: m ? [m.line] : [],
                      })
                    }
                  >
                    <h3>{p.title}</h3>
                    <small>
                      {p.era} · {p.author}
                    </small>
                    <p>
                      {m ? (
                        <>
                          {m.text.slice(0, m.start)}
                          <mark>
                            {m.text.slice(m.start, m.start + m.length)}
                          </mark>
                          {m.text.slice(m.start + m.length)}
                        </>
                      ) : (
                        v?.text
                          .split("\n")
                          .filter(Boolean)
                          .slice(0, 2)
                          .join(" ") || "查看书目与阅读入口"
                      )}
                    </p>
                  </button>
                  <div className="card-foot">
                    <span>{p.theme}</span>
                    <span>{p.region}</span>
                  </div>
                </article>
              );
            })}
          </div>
        )}
        {total > 12 && (
          <div className="pager">
            <button
              disabled={!page}
              onClick={() => setPage(page - 1)}
              aria-label="上一页"
            >
              <ChevronLeft size={17} />
            </button>
            第 {page + 1} / {Math.ceil(total / 12)} 页
            <button
              disabled={(page + 1) * 12 >= total}
              onClick={() => setPage(page + 1)}
              aria-label="下一页"
            >
              <ChevronRight size={17} />
            </button>
          </div>
        )}
      </section>
      {recent.length > 0 && (
        <section>
          <div className="section-head">
            <h2>
              <i />
              最近读过
            </h2>
          </div>
          <History ids={recent.slice(0, 4)} open={open} choose={choose} />
        </section>
      )}
      {facets && (
        <footer>
          馆藏 {facets.total} 首　·　全文 {facets.full} 首　·　译本{" "}
          {facets.translations} 份　·　书目 {facets.total - facets.full} 条
        </footer>
      )}
    </>
  );
}
function History({
  ids,
  open,
  choose,
}: {
  ids: string[];
  open: (x: Location) => void;
  choose: (q: string) => void;
}) {
  const [items, setItems] = useState<Poem[]>([]),
    key = ids.join("|");
  useEffect(() => {
    let live = true;
    Promise.all(
      ids.map((id) =>
        api("poem?id=" + encodeURIComponent(id)).catch(() => null),
      ),
    ).then((p) => live && setItems(p.filter(Boolean)));
    return () => {
      live = false;
    };
  }, [key]);
  return (
    <div className="actions">
      {items.map((p) => (
        <button key={p.id} onClick={() => open({ id: p.id })}>
          {p.title}
        </button>
      ))}
      {items[0] && (
        <button onClick={() => choose(items[0].theme)}>
          再读「{items[0].theme}」
        </button>
      )}
    </div>
  );
}
