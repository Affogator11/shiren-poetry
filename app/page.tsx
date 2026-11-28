"use client";
import { useEffect, useRef, useState } from "react";
import {
  Library,
  Compass,
  Bookmark,
  Feather,
  BookOpen,
  Settings2,
  UserRound,
  ChevronsUpDown,
  Menu,
  X,
  ChevronRight,
  PenLine,
  Leaf,
} from "lucide-react";
import Explore from "../components/Explore";
import type { Location } from "../components/Explore";
import Reader from "../components/Reader";
import Studio from "../components/Studio";
import Collection from "../components/Collection";
import { Dialog, download, newDraft } from "../components/shared";
import { forms } from "../lib/types";
import type { Clip, Poem } from "../lib/types";
import { useShelf, api } from "../lib/use-shelf";
const nav = [
  { name: "发现诗库", icon: Compass },
  { name: "收藏摘句", icon: Bookmark },
  { name: "私人创作室", icon: Feather },
  { name: "个人文集", icon: BookOpen },
];
export default function Home() {
  const shelf = useShelf(),
    { model, change } = shelf,
    s = model.shelf;
  const [today, setToday] = useState("");
  useEffect(() => {
    setToday(
      new Date().toLocaleDateString("zh-CN", {
        timeZone: "Asia/Shanghai",
        month: "long",
        day: "numeric",
        weekday: "long",
      }),
    );
  }, []);
  const [page, setPage] = useState("发现诗库"),
    [loc, setLoc] = useState<Location | null>(null),
    [readerReturn, setReaderReturn] = useState(false),
    [draft, setDraft] = useState(""),
    [query, setQuery] = useState(""),
    [menu, setMenu] = useState(false),
    [dialog, setDialog] = useState(""),
    [toast, setToast] = useState(""),
    [username, setUsername] = useState(""),
    [password, setPassword] = useState(""),
    [register, setRegister] = useState(false),
    [errorMessage, setErrorMessage] = useState(""),
    [working, setWorking] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  function notify(msg: string) {
    setToast(msg);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(""), 3300);
  }
  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production")
      navigator.serviceWorker
        .register("/sw.js")
        .then(() => navigator.serviceWorker.ready)
        .then((reg) =>
          reg.active?.postMessage({
            type: "assets",
            urls: performance.getEntriesByType("resource").map((r) => r.name),
          }),
        )
        .catch(() => {});
  }, []);
  function navigate(p: string) {
    setLoc(null);
    setQuery("");
    setPage(p);
    setMenu(false);
    window.scrollTo(0, 0);
  }
  function go(p: string) {
    if (p === "私人创作室") {
      const recent = s.drafts
        .filter((x) => !x.deleted)
        .sort((a, b) => b.updated.localeCompare(a.updated))[0];
      if (!recent) {
        create();
        return;
      }
      setDraft(recent.id);
    }
    navigate(p);
  }
  function open(l: Location) {
    setReaderReturn(false);
    setLoc(l);
    setPage("发现诗库");
    setMenu(false);
    window.scrollTo(0, 0);
  }
  function create(c?: Clip) {
    const d = newDraft(s.preferred, c ? [c] : []);
    change((s) => ({ ...s, drafts: [d, ...s.drafts] }));
    setDraft(d.id);
    navigate("私人创作室");
  }
  function save(c: Clip) {
    const exists = s.clips.some(
      (x) =>
        x.poemId === c.poemId &&
        x.edition === c.edition &&
        x.lines.join() === c.lines.join() &&
        x.list === c.list &&
        x.note === c.note &&
        x.tags === c.tags,
    );
    if (!exists) change((s) => ({ ...s, clips: [c, ...s.clips] }));
    notify(exists ? "这条摘录已在诗单中" : "已存入「" + c.list + "」");
  }
  function whole(p: Poem) {
    if (s.clips.some((x) => x.poemId === p.id && !x.lines.length)) {
      navigate("收藏摘句");
      return;
    }
    const v = p.versions[0];
    save({
      id: crypto.randomUUID(),
      poemId: p.id,
      edition: v.id,
      title: p.title,
      author: p.author,
      lines: [],
      text: v.text,
      list: "我的收藏",
      tags: "",
      note: "",
      created: new Date().toISOString(),
    });
  }
  async function account() {
    setWorking(true);
    setErrorMessage("");
    try {
      await shelf.login(username, password, register);
      setDialog("");
      setPassword("");
      notify("已登录，私人文集已合并");
    } catch (e) {
      setErrorMessage((e as Error).message);
    } finally {
      setWorking(false);
    }
  }
  const current = s.drafts.find((d) => d.id === draft && !d.deleted);
  return (
    <div className="app">
      <header className="mobile-head">
        <button className="brand-mini" onClick={() => go("发现诗库")}>
          诗人
        </button>
        <button aria-label="导航菜单" onClick={() => setMenu(!menu)}>
          <Menu size={21} />
        </button>
      </header>
      {menu && (
        <button
          aria-label="收起导航"
          className="scrim"
          onClick={() => setMenu(false)}
        />
      )}
      <aside className={"sidebar " + (menu ? "expanded" : "")}>
        <button className="brand" onClick={() => go("发现诗库")}>
          <span className="seal">詩</span>
          <span>
            诗 人<small>SHI REN</small>
          </span>
        </button>
        <div className="nav-caption">书　房</div>
        <nav>
          {nav.map(({ name, icon: I }) => (
            <button
              disabled={!shelf.loaded && name !== "发现诗库"}
              className={page === name ? "current" : ""}
              key={name}
              onClick={() => go(name)}
            >
              <I size={19} strokeWidth={1.65} />
              {name}
            </button>
          ))}
        </nav>
        <div className="side-bottom">
          <button
            className="settings-btn"
            onClick={() => {
              setDialog("设置");
              setErrorMessage("");
              setMenu(false);
            }}
          >
            <Settings2 size={17} />
            偏好设置
          </button>
          <button
            className="profile"
            onClick={() => {
              setDialog("账号");
              setErrorMessage("");
              setMenu(false);
            }}
          >
            <span className="avatar">
              <UserRound size={18} />
            </span>
            <span>
              {model.name || "访客书房"}
              <small>{model.id ? shelf.status : "登录以同步作品"}</small>
            </span>
            <ChevronsUpDown size={14} />
          </button>
        </div>
      </aside>
      <main>
        <div className="topline">
          <span>
            我的书房　/　<b>{loc ? "诗词阅读" : page}</b>
          </span>
          <span className="today">
            <Leaf size={14} /> {today}
          </span>
        </div>
        {loc ? (
          <Reader
            key={JSON.stringify(loc)}
            loc={loc}
            backLabel={readerReturn ? "返回创作室" : "返回诗库"}
            back={() =>
              readerReturn ? navigate("私人创作室") : navigate("发现诗库")
            }
            author={(name) => {
              navigate("发现诗库");
              setQuery(name);
            }}
            save={save}
            write={create}
            visit={(id) =>
              change((s) => ({
                ...s,
                history: [id, ...s.history.filter((x) => x !== id)].slice(
                  0,
                  120,
                ),
              }))
            }
          />
        ) : page === "发现诗库" ? (
          <Explore
            key={query}
            initial={query}
            open={open}
            bookmark={whole}
            saved={s.clips.filter((x) => !x.lines.length).map((x) => x.poemId)}
            recent={s.history}
          />
        ) : page === "私人创作室" && current ? (
          <Studio
            key={current.id}
            d={current}
            all={s.drafts}
            status={shelf.status}
            open={(location) => {
              open(location);
              setReaderReturn(true);
            }}
            notify={notify}
            update={(fn) =>
              change((s) => ({
                ...s,
                drafts: s.drafts.map((x) => (x.id === current.id ? fn(x) : x)),
              }))
            }
          />
        ) : (
          <Collection
            key={page}
            kind={page === "收藏摘句" ? page : "个人文集"}
            s={s}
            change={change}
            open={open}
            create={create}
            notify={notify}
            edit={(id) => {
              setDraft(id);
              navigate("私人创作室");
            }}
          />
        )}
      </main>
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
      {dialog && (
        <Dialog
          title={
            dialog === "设置"
              ? "书房偏好"
              : dialog === "删除"
                ? "删除账号与私人数据"
                : model.id
                  ? "账号与同步"
                  : register
                    ? "创建私人书房"
                    : "登录私人书房"
          }
          onClose={() => {
            setDialog("");
            setPassword("");
          }}
        >
          {dialog === "设置" ? (
            <>
              <label>
                新稿默认体裁
                <select
                  value={s.preferred}
                  onChange={(e) =>
                    change((s) => ({ ...s, preferred: e.target.value }))
                  }
                >
                  {forms.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
              <button
                onClick={() => {
                  change((s) => ({
                    ...s,
                    history: [],
                    drafts: s.drafts.map((x) => ({
                      ...x,
                      allow: [],
                      goal: "",
                      keep: "",
                    })),
                  }));
                  notify("已清除阅读记录与授权偏好");
                }}
              >
                清除阅读记录和创作偏好
              </button>
              <a className="admin-link" href="/admin">
                内容管理
              </a>
            </>
          ) : dialog === "删除" ? (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await api("delete-account", { confirm: username });
                  await shelf.logout(true);
                  setDialog("");
                  navigate("发现诗库");
                } catch (e) {
                  setErrorMessage((e as Error).message);
                }
              }}
            >
              <p>
                此操作会删除云端文集及此设备的账号副本。输入「{model.name}
                」确认。
              </p>
              <input
                aria-label="确认账号名"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
              <button>确认删除</button>
            </form>
          ) : model.id ? (
            <>
              <p>
                {model.name} · {shelf.status}
              </p>
              <button
                onClick={() =>
                  download(
                    "诗人-私人文集.json",
                    JSON.stringify(s, null, 2),
                    "application/json",
                  )
                }
              >
                导出全部私人数据
              </button>
              <button
                onClick={async () => {
                  try {
                    await shelf.logout();
                    setDialog("");
                    navigate("发现诗库");
                  } catch (e) {
                    setErrorMessage((e as Error).message);
                  }
                }}
              >
                退出账号
              </button>
              <button
                className="text-btn"
                onClick={() => {
                  setUsername("");
                  setDialog("删除");
                }}
              >
                删除账号
              </button>
            </>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void account();
              }}
            >
              <p className="hint">
                登录后可同步诗单、摘句和作品，当前访客草稿会并入你的书房。
              </p>
              <label>
                用户名
                <input
                  autoComplete="username"
                  required
                  minLength={2}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                />
              </label>
              <label>
                密码
                <input
                  type="password"
                  autoComplete={register ? "new-password" : "current-password"}
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </label>
              <div className="actions">
                <button className="ink" disabled={working}>
                  {working ? "请稍候…" : register ? "创建账号" : "登录"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRegister(!register);
                    setErrorMessage("");
                  }}
                >
                  {register ? "已有账号" : "注册账号"}
                </button>
              </div>
            </form>
          )}
          {errorMessage && (
            <p role="alert" className="error">
              {errorMessage}
            </p>
          )}
        </Dialog>
      )}
    </div>
  );
}
